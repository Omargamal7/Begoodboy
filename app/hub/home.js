// One document per grade. The index contains question IDs only. Lesson text,
// explanations and answers stay in the original packs.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const grade = document.documentElement.dataset.site;
  const packKey = 'begoodboy:explained:';
  const nameKey = 'begoodboy_hub_nickname_' + grade;
  const read = key => {
    try { return localStorage.getItem(key); }
    catch { $('storage-note').classList.remove('hidden'); return null; }
  };
  const progress = url => {
    try { return JSON.parse(read(packKey + url)) || {}; } catch { return {}; }
  };
  const library = document.querySelector('.library');
  library.prepend($('search-area'));

  // This nickname is local text, never a URL, a network request or markup.
  const edit = document.createElement('dialog');
  edit.setAttribute('aria-labelledby', 'hub-title');
  edit.innerHTML = '<form method="dialog"><h2 id="hub-title">My hub</h2>' +
    '<label for="nickname">What should we call you?</label>' +
    '<input id="nickname" dir="auto" maxlength="18" autocomplete="off" placeholder="Nickname (optional)">' +
    '<p>Only people using this browser will see it. Leave it blank to use your grade.</p>' +
    '<div><button value="cancel">Cancel</button><button value="save">Save</button></div></form>';
  document.body.append(edit);
  function greet(name) {
    $('profile-title').textContent = name ? 'Hello, ' + name : 'Today’s practice';
  }
  greet(read(nameKey));
  $('personalize').onclick = () => {
    $('nickname').value = read(nameKey) || '';
    edit.returnValue = '';
    edit.showModal();
    $('nickname').focus();
  };
  edit.onclose = () => {
    if (edit.returnValue !== 'save') return;
    const value = $('nickname').value.trim();
    greet(value);
    try { localStorage.setItem(nameKey, value); }
    catch { $('storage-note').classList.remove('hidden'); }
  };

  const schedule = document.querySelector('.schedule');
  const list = schedule.querySelector('.exam-grid');
  const examTiles = Array.from(schedule.querySelectorAll('.exam-tile'));
  const day = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Cairo' }).format(new Date());
  const exams = examTiles.map(tile => ({
    tile, date: tile.dataset.search.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0],
    title: tile.querySelector('.exam-title').textContent,
    url: tile.querySelector('a.first')?.getAttribute('href'),
    when: tile.querySelector('.exam-tag span:last-child').textContent.split(' · ')[0]
  }));
  const narrow = matchMedia('(max-width:820px)');
  if (list && exams.length) {
    const h = schedule.querySelector('h2');
    const btn = document.createElement('button');
    btn.type = 'button';
    list.id = 'exam-list';
    btn.setAttribute('aria-controls', list.id);
    btn.append(...h.childNodes);
    h.append(btn);
    function expand(show) {
      list.hidden = !show;
      btn.setAttribute('aria-expanded', String(show));
      btn.disabled = !narrow.matches;
    }
    btn.onclick = () => expand(list.hidden);
    narrow.onchange = () => expand(!narrow.matches);
    // Keep imminent exam routes visible on phone/tablet without hiding resume.
    const today = day();
    const tomorrow = new Date(today+"T12:00:00Z");
    tomorrow.setUTCDate(tomorrow.getUTCDate()+1);
    const imminent = exams.filter(e => e.date >= today && e.date <= tomorrow.toISOString().slice(0,10));
    expand(!narrow.matches || imminent.length > 0);
    for (const exam of imminent) {
      const topics = exam.tile.querySelector(".exam-more");
      if (topics) topics.open = true;
    }
  }

  const packs = [];
  const catalog = JSON.parse($('practice-data').textContent);
  for (const [url, parts] of Object.entries(catalog)) {
    const subj = url.split('/')[1];
    const name = document.querySelector('.subject-jump[data-subject="' + subj + '"] strong')?.textContent;
    const add = (title, topics) => {
      // Alternate topics so a short set samples more than the first section.
      const ids = [];
      const columns = topics.map(key => parts[key]).filter(Boolean);
      const length = Math.max(0, ...columns.map(c => c.length));
      for (let i = 0; i < length; i++) for (const c of columns) if (c[i]) ids.push(c[i]);
      if (ids.length) packs.push({ title, ids, url });
    };
    if (url.endsWith('/english/packs/mid-year-explained.html')) {
      if (grade === 'grade-5') {
        add('English A Level Paper 2', ['fiction', 'vocabulary', 'writing']);
        add('English A Level Paper 1', ['nonfiction', 'poetry', 'tenses', 'speech', 'sentences', 'revsheet']);
      } else {
        add('English A Level Paper 1', ['nonfiction', 'grammar-tenses', 'grammar-sentences', 'essay']);
        add('English A Level Paper 2', ['fiction', 'vocabulary', 'poetry']);
      }
      add('English A Level · All parts', Object.keys(parts));
    } else add(subj === 'english' ? 'English O Level' : name || subj, Object.keys(parts));
  }
  if (!packs.length) return;
  const focus = document.createElement('div');
  focus.className = 'quick';
  focus.innerHTML = '<p id="quick-due"></p><h2 id="quick-title"></h2>' +
    '<div class="quick-meter" aria-hidden="true"><i></i></div>' +
    '<p id="quick-stats" aria-live="polite"></p>' +
    '<div class="quick-actions"><a id="quick-go"></a>' +
    '<label>Change <span aria-hidden="true">⌄</span><select id="quick-pick" aria-label="Change practice subject"></select></label></div>';
  $('profile-strip').append(focus);
  // Move the imminent paper checklist into the prominent quick-practice area.
  // An exam can have more than one notice; they keep their order.
  const noticed = exams.find(e => e.date >= day() && e.tile.querySelector('.exam-checklist-link'));
  for (const link of noticed?.tile.querySelectorAll('.exam-checklist-link') || []) {
    link.classList.add('quick-checklist');
    focus.before(link);
  }
  const pick = $('quick-pick');
  packs.forEach((p, i) => pick.add(new Option(p.title, String(i))));

  function assess(pack) {
    const { first = {}, hubRound, hubLatest = {} } = progress(pack.url);
    const missed = [], fresh = [], done = [];
    for (const id of pack.ids) {
      if (typeof first?.[id]?.ok !== 'boolean') fresh.push(id);
      else if (hubLatest?.[id] ?? first[id].ok) done.push(id);
      else missed.push(id);
    }
    const resume = Array.isArray(hubRound?.ids) && hubRound.ids.length > 0 && hubRound.ids.length <= 5 &&
      hubRound.ids.every(id => pack.ids.includes(id)) && hubRound.at >= 0 && hubRound.at < hubRound.ids.length;
    const ids = resume ? hubRound.ids : [...missed, ...fresh].slice(0, 5);
    if (!ids.length) {
      const offset = (hubRound?.turn || 0) * 5 % done.length;
      ids.push(...done.slice(offset).concat(done.slice(0, offset)).slice(0, 5));
    }
    const exam = exams.find(e => e.date && e.date >= day() && e.url === pack.url &&
      (!pack.url.endsWith('/mid-year-explained.html') || e.title === pack.title));
    return { ...pack, exam, resume, at: hubRound?.at, ids, missed: missed.length, count: pack.ids.length,
      answered: pack.ids.length - fresh.length };
  }
  let selected = null;
  function show() {
    const options = packs.map(assess);
    // Same-date papers are ordered by the canonical timetable, not by
    // alphabetical subject/pack order (A-Level is before ICT on January 4).
    const nextExam = options.filter(p => p.exam).sort((a,b) =>
      a.exam.date.localeCompare(b.exam.date) || exams.indexOf(a.exam) - exams.indexOf(b.exam))[0];
    const p = options[selected] || options.find(o => o.resume) || nextExam ||
      options.find(o => o.missed) || options.find(o => o.answered < o.count) || options[0];
    pick.value = String(options.indexOf(p));
    $('quick-due').textContent = p.exam ? 'Exam · ' + p.exam.when : p.resume ? 'Continue practice' : 'Quick practice';
    $('quick-title').textContent = p.title.replace('A Level', 'A\u00a0Level').replace('Paper ', 'Paper\u00a0');
    $('quick-stats').textContent = p.answered + ' of ' + p.count + ' answered' +
      (p.missed ? ' · ' + p.missed + ' to revisit' : '');
    focus.querySelector('i').style.width = (p.answered / p.count * 100) + '%';
    const go = $('quick-go');
    go.textContent = p.resume ? 'Resume · ' + (p.at + 1) + ' of ' + p.ids.length :
      (p.missed ? 'Retry first · ' : 'Start ') + p.ids.length + (p.ids.length === 1 ? ' question' : ' questions');
    go.href = p.url + '?quick=' + p.ids.join(',') + (p.exam?.date==='2026-12-30' ? '&theme=dark' : '');
    go.setAttribute('aria-label', go.textContent + ' · ' + p.title);
  }
  pick.onchange = () => { selected = Number(pick.value); show(); };
  window.addEventListener('pageshow', show);
  window.addEventListener('storage', show);
  show();
})();
