// Optional, compact view of a pack. Use only IDs found in this document.
// buildPractice continues to handle every choice, score and explanation.
window.openStudyRound = function(data, store, save, buildPractice) {
  'use strict';
  const byId = new Map();
  for (const part of data.tabs) {
    for (const q of part.quiz) {
      if (['mcq', 'tf'].includes(q.type) && Number.isInteger(q.answer) && q.options[q.answer] && part.cards[q.card])
        byId.set(q.id, { q, part });
    }
  }
  const ids = new URLSearchParams(location.search).get('quick').split(',');
  if (!ids.length || ids.length > 5 || new Set(ids).size !== ids.length || ids.some(id => !byId.has(id))) return;
  const items = ids.map(id => byId.get(id));
  const prevRound = store.hubRound;
  const resume = Array.isArray(prevRound?.ids) && prevRound.ids.join(',') === ids.join(',') &&
    Number.isInteger(prevRound.at) && prevRound.at >= 0 && prevRound.at < ids.length;
  const session = store.hubRound = resume ? prevRound : { ids, at:0, turn:prevRound?.turn || 0, results:{} };
  const key = 'hub-round';
  store.pos[key] = session.at;
  // The pack links a missed question to card-<part>-<number>. Assign a local
  // card target for the mixed set without changing the original question.
  const quiz = items.map(({q}, i) => ({ ...q, card:i }));
  const box = buildPractice({ id:key, title:'Quick practice', quiz });
  const main = document.querySelector('main');
  const home = document.querySelector('.pack-home');
  const full = document.createElement('a');
  full.href = location.pathname;
  full.className = 'pack-home';
  full.textContent = 'Full lesson';
  home.after(full);
  const title = document.querySelector('header h1');
  document.querySelector('header .exam')?.remove();
  document.querySelector('.part-nav').remove();
  const cards = items.map(({part,q}) => document.getElementById('card-' + part.id + '-' + q.card));
  const related = document.createElement('div');
  main.replaceChildren(box, related);
  const style = document.createElement('style');
  style.textContent = '@font-face{font-family:Nunito;src:url("../../../app/hub/nunito-latin.woff2") format("woff2");font-weight:200 1000;font-display:swap}' +
    'body{font-family:Nunito,system-ui,sans-serif;font-weight:650}header{border-top:5px solid var(--accent)}' +
    '.pack-home{margin-inline-end:.6rem}main{max-width:760px}.practice{margin:.25rem 0 1rem}' +
    'header{padding-block:.75rem}header h1{font-size:1.15rem}.pack-mark{display:none}' +
    '.qnav button:disabled{display:none}.practice .qnav{margin-top:.7rem}.practice .qnav button{flex:1 1 auto}' +
    '.practice .qtext{overflow-wrap:anywhere} .practice .opts button{overflow-wrap:anywhere}' +
    '.practice .feedback{scroll-margin-top:1rem}.practice .card{margin-top:1rem}.practice .opts button:disabled{opacity:1}' +
    '.practice .question-position{appearance:none;overflow:hidden;border-radius:6px;height:8px}' +
    '.question-position::-webkit-progress-bar{background:var(--line)}.question-position::-webkit-progress-value{background:var(--accent)}' +
    '.practice .qnav button:nth-child(3){background:var(--accent);color:var(--accent-ink)}' +
    'main .pack-home{min-height:46px;margin-top:1rem}#round-end{font-size:1.3rem}' +
    '@media(max-width:500px){.tools button{font-size:.78rem;padding:6px} header h1{font-size:1.05rem}}';
  document.head.append(style);
  const heading = box.querySelector('h3');
  const feedback = box.querySelector('.feedback');
  const check = box.querySelector('button.primary');
  const [back,retry,next] = box.querySelectorAll('.qnav button');
  const returnButton = document.createElement('button');
  returnButton.type = 'button';
  returnButton.textContent = 'Back to the question';
  returnButton.onclick = () => { heading.focus(); heading.scrollIntoView({block:'start'}); };
  function prepare() {
    const index = store.pos[key];
    session.at = index;
    save();
    heading.textContent = items[index].part.title;
    related.replaceChildren();
    next.disabled = true;
    back.hidden = true;
    back.style.display = 'none';
    next.textContent = index + 1 === ids.length ? 'Finish practice' : 'Next question';
  }
  check.addEventListener('click', () => {
    const id = ids[session.at];
    const ok = feedback.classList.contains('ok');
    if (!ok && !feedback.classList.contains('no')) return;
    // Only the practice queue changes on a retry. The pack's first score stays.
    store.hubLatest ||= {};
    store.hubLatest[id] = ok;
    session.results[id] = ok;
    save();
    next.disabled = false;
    if (!ok) {
      const wrap = document.createElement('div');
      wrap.id = 'card-' + key + '-' + session.at;
      wrap.append(cards[session.at], returnButton);
      related.replaceChildren(wrap);
    }
    feedback.scrollIntoView({block:'nearest'});
  });
  retry.addEventListener('click', prepare);
  next.addEventListener('click', () => {
    if (store.pos[key] < ids.length) { prepare(); heading.focus(); heading.scrollIntoView({block:'start'}); return; }
    const remaining = ids.filter(id => !session.results[id]);
    session.at = ids.length;
    session.turn++;
    save();
    const result = document.createElement('section');
    result.className = 'card';
    result.innerHTML = '<h2 id="round-end" tabindex="-1"></h2><p></p>';
    const h = result.querySelector('h2');
    h.textContent = 'Practice complete';
    result.querySelector('p').textContent = (ids.length - remaining.length) + ' of ' + ids.length +
      ' correct after practice. Your first answers are kept separately.';
    if (remaining.length) {
      const retryLink = document.createElement('a');
      retryLink.className = 'pack-home';
      retryLink.textContent = 'Try the ' + remaining.length + ' missed ' + (remaining.length === 1 ? 'question' : 'questions');
      retryLink.href = '?quick=' + remaining.join(',');
      result.append(retryLink);
    }
    result.append(home.cloneNode(true), full.cloneNode(true));
    main.replaceChildren(result);
    h.focus();
    window.scrollTo(0, 0);
  });
  prepare();
  title.textContent = title.textContent.replace(/\s*\(Primary [56]\)$/, '');
  window.scrollTo(0,0);
};
