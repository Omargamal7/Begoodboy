// Enhance the generated homepage in place. School links, dates and titles belong
// to the index builder. Keep all of them usable when opened directly from disk.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const hide = (el, value) => el.classList.toggle('hidden', Boolean(value));
  const label = grade => grade === 'all' ? 'Parent view' : 'Grade ' + grade.slice(-1);
  // The offline folder retains its switcher. Each published child document
  // has its own routes and can never restore a sibling from browser history.
  const site = document.documentElement.dataset.site;
  const single = site && site !== 'all' ? site : '';
  const grades = single ? [single] : ['grade-5', 'grade-6'];
  const valid = grade => grades.includes(grade) || (!single && grade === 'all');
  const allowed = grade => active === grade || active === 'all';
  const hub = $('hub');
  const search = $('hub-search');
  const archive = hub.querySelector('.archive-shelf');
  const revision = hub.querySelector('.revision-card');
  const schedule = hub.querySelector('.schedule');
  const controls = document.querySelector('.seg');
  const legacy = () => /^#grade[56](?:-|$)/.test(location.hash) &&
    (!single || location.hash.startsWith('#grade' + single.slice(-1) + '-'));
  const node = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  };
  const icon = name => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'glyph');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(svg.namespaceURI, 'use');
    use.setAttribute('href', '#i-' + name);
    svg.append(use);
    return svg;
  };
  const art = subject => {
    const el = node('span', 'subject-mark');
    el.dataset.subject = subject;
    el.setAttribute('aria-hidden', 'true');
    return el;
  };
  const hrefOf = a => a.getAttribute('href');
  const titleOf = a => (a.querySelector('[dir]') || a).textContent.trim();
  const count = (n, noun) => n + ' ' + noun + (n === 1 ? '' : 's');

  const prefix = 'begoodboy_hub_';
  function read(key) {
    try { return localStorage.getItem(prefix + key); }
    catch { hide($('storage-note'), false); return null; }
  }
  function write(key, value) {
    try { localStorage.setItem(prefix + key, value); }
    catch { hide($('storage-note'), false); }
  }
  function readJSON(key) {
    try { return JSON.parse(read(key)); } catch { return null; }
  }
  function theme(dark) {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const btn = $('theme-toggle');
    btn.setAttribute('aria-pressed', String(dark));
    btn.title = dark ? 'Use light mode' : 'Use dark mode';
    btn.replaceChildren(icon(dark ? 'sun' : 'moon'));
  }
  theme(document.documentElement.dataset.theme === 'dark');
  $('theme-toggle').onclick = () => {
    theme(document.documentElement.dataset.theme !== 'dark');
    write(single ? 'theme_' + single : 'theme', document.documentElement.dataset.theme);
  };

  // Only current, grade-specific routes can be restored from device storage.
  const known = new Map();
  for (const a of all('a[href]', hub)) {
    const href = hrefOf(a);
    if (/^grade-[56]\/[^/]+\/(?:packs|assessments)\/[^?]+\.html(?:#[^?]+)?$/.test(href))
      known.set(href, a);
  }
  const recent = {};
  const saved = new Set();
  // On GitHub both pages still share one origin. Preserve sibling data even
  // when the two documents were left open in different tabs.
  function saveList() {
    const stored = readJSON('bookmarks_v1');
    const other = single && Array.isArray(stored)
      ? stored.filter(v => typeof v === 'string' && !v.startsWith(single + '/')) : [];
    write('bookmarks_v1', JSON.stringify([...other, ...saved]));
  }
  function saveRecent() {
    const next = { ...readJSON('recent_v1') };
    for (const grade of grades.filter(allowed)) {
      if (recent[grade]) next[grade] = recent[grade];
      else delete next[grade];
    }
    write('recent_v1', JSON.stringify(next));
  }
  function loadLists() {
    const last = readJSON('recent_v1');
    for (const grade of grades) {
      const href = last?.[grade];
      if (known.has(href) && href.startsWith(grade + '/')) recent[grade] = href;
      else delete recent[grade];
    }
    saved.clear();
    const bookmarks = readJSON('bookmarks_v1');
    if (Array.isArray(bookmarks)) {
      for (const href of bookmarks) if (known.has(href)) saved.add(href);
    }
  }
  loadLists();
  const stored = read('grade');
  const parent = new URLSearchParams(location.search).has('parent');
  let active = single || (legacy() || (site && parent) ? 'all' : !site && valid(stored) ? stored : '');
  let view = 'subjects';
  let selected = '';
  const subjects = [];
  const shelves = all('.grade-shelf');
  const exams = all('.exam-tile');
  const fold = text => text.normalize('NFD').replace(/[\u0300-\u036f\u0640\u064b-\u065f\u0670]/g, '')
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .toLowerCase().replace(/[-–—_]/g, ' ').replace(/\bmaths\b/g, 'math');

  function saveButton(href) {
    const btn = node('button', 'bookmark');
    btn.type = 'button';
    btn.dataset.save = href;
    btn.append(icon('save'));
    btn.setAttribute('aria-label', 'Bookmark ' + titleOf(known.get(href)));
    return btn;
  }
  function makeRow(link) {
    const row = node('div', 'page-row');
    link.replaceWith(row);
    row.append(link, saveButton(hrefOf(link)));
    return row;
  }
  function syncButtons() {
    for (const btn of all('.bookmark', hub)) {
      const on = saved.has(btn.dataset.save);
      btn.setAttribute('aria-pressed', String(on));
      btn.title = on ? 'Remove bookmark' : 'Save for later';
    }
  }
  // Each generated article doubles as its own search results list. Keep one
  // copy of every original anchor and unfold the old "More pages" drawer.
  for (const shelf of shelves) {
    const grade = shelf.dataset.gradeSection;
    const group = node('div', 'subject-jump-group');
    group.dataset.grade = grade;
    const grid = node('div', 'subject-jump-grid');
    group.append(grid);
    shelf.querySelector('.grade-banner').replaceWith(node('h2', 'grade-banner', label(grade)), group);
    for (const card of all('.subj-card', shelf)) {
      const links = all('a[href]', card);
      if (!links.length) continue;
      const subject = hrefOf(links[0]).split('/')[1];
      const heading = card.querySelector('h3');
      const name = heading.firstChild.textContent.trim();
      const subtitle = heading.querySelector('.ar-sub');
      if (subtitle && /[\u0600-\u06ff]/.test(subtitle.textContent)) {
        subtitle.lang = 'ar';
        subtitle.dir = 'rtl';
      }
      const terms = fold(card.dataset.search || '');
      const start = terms.indexOf(fold(titleOf(links[0])));
      const keywords = [grade, subject, heading.textContent, start > 0 ? terms.slice(0, start) : ''].join(' ');
      const pages = links.map(a => {
        const text = fold([keywords, a.textContent, hrefOf(a).split('/').pop().replace('.html','')].join(' '));
        if (a.classList.contains('chip-link')) card.querySelector('.link-list').append(a);
        return { row: makeRow(a), text };
      });
      card.querySelector('details')?.remove();
      heading.tabIndex = -1;
      heading.prepend(art(subject));
      const jump = node('button', 'subject-jump');
      jump.type = 'button';
      jump.dataset.grade = grade;
      jump.dataset.subject = subject;
      jump.append(node('span', 'sr', label(grade)));
      const caption = node('span', 'subject-caption');
      caption.append(node('strong', '', name), node('small', '', count(links.length, 'page')));
      jump.append(art(subject), caption, icon('next'));
      grid.append(jump);
      const key = grade + '/' + subject;
      subjects.push({ key, grade, card, heading, pages, jump });
      jump.onclick = () => openSubject(key);
    }
    const badge = document.querySelector('.grade-choose[data-grade="' + grade + '"] .choose-count');
    if (badge) badge.textContent = count(grid.childElementCount, 'subject');
  }
  for (const row of all('.rev-row', revision)) {
    const links = all('.rev-link', row);
    if (links.length) row.querySelector('.rev-subj').prepend(art(hrefOf(links[0]).split('/')[1]));
    links.forEach(makeRow);
  }

  // Keep the primary pack one tap away. The full verified scope, all alternate
  // packs and any missing-page notice remain in the exam's disclosure.
  schedule.querySelector('h2')?.prepend(icon('calendar'));
  const source = schedule.querySelector('.meta');
  if (source) {
    const [detail, date] = source.textContent.split(' · updated ');
    if (date) {
      source.title = detail;
      source.replaceChildren(node('span', 'source-name', detail + ' · '), 'Updated ' + date);
    }
  }
  for (const tile of exams) {
    const first = tile.querySelector('.exam-link.first');
    const tag = tile.querySelector('.exam-tag');
    const [grade, date, ...time] = tag.textContent.split(' · ');
    const badge = node('span', 'grade-label', grade);
    tag.replaceChildren(badge, node('span', '', [date, ...time].filter(Boolean).join(' · ')));
    const more = node('details', 'exam-more');
    const summary = node('summary');
    const moreLinks = all('.exam-link:not(.first)', tile);
    summary.append(document.createTextNode(moreLinks.length ? 'Topics & practice' : 'Exam topics'), icon('next'));
    more.append(summary, ...all('.exam-sub', tile));
    if (first) {
      const title = titleOf(first);
      first.title = title;
      const action = first.querySelector('span');
      action.replaceChildren('Start', node('span', 'long-action', ' revision'));
      const fullTitle = node('span', 'pack-name', title);
      fullTitle.dir = 'auto';
      const questions = first.querySelector('small')?.textContent;
      first.append(node('span', 'sr', title));
      if (questions) fullTitle.append(' · ' + questions);
      more.append(fullTitle);
      first.append(icon('arrow'));
    }
    if (moreLinks.length) more.append(...moreLinks);
    if (!first) more.open = true;
    tile.append(more);
  }

  function renderRecent() {
    const list = $('recent-list');
    list.replaceChildren();
    for (const grade of grades.filter(allowed)) {
      const href = recent[grade];
      if (!href) continue;
      const link = node('a', 'recent-link');
      link.dataset.grade = grade;
      link.href = href;
      const title = node('span', '', titleOf(known.get(href)));
      title.dir = 'auto';
      link.append(art(href.split('/')[1]), node('b', '', label(grade)), title, icon('arrow'));
      list.append(link);
    }
    hide($('recent-card'), !list.childElementCount || search.value.trim() || view !== 'subjects');
  }
  function renderSaved() {
    const list = $('saved-list');
    list.replaceChildren();
    for (const grade of grades.filter(allowed)) {
      const links = [...saved].reverse().filter(href => href.startsWith(grade + '/'));
      if (!links.length) continue;
      const section = node('section', 'saved-group');
      section.append(node('h2', '', label(grade)));
      for (const href of links) {
        const link = node('a', 'saved-link');
        link.href = href;
        const title = node('span', '', titleOf(known.get(href)));
        title.dir = 'auto';
        link.append(art(href.split('/')[1]), title);
        section.append(link);
        makeRow(link);
      }
      list.append(section);
    }
    hide($('saved-empty'), list.childElementCount);
  }
  hub.addEventListener('click', event => {
    const bookmark = event.target.closest('.bookmark');
    if (bookmark) {
      const href = bookmark.dataset.save;
      const wasSaved = saved.has(href);
      if (wasSaved) saved.delete(href);
      else saved.add(href);
      saveList();
      $('feedback').textContent = wasSaved ? 'Bookmark removed' : 'Page saved';
      if (view === 'saved' && !search.value.trim()) {
        const index = all('#saved-list .bookmark').indexOf(bookmark);
        renderSaved();
        const buttons = all('#saved-list .bookmark');
        (buttons[index] || buttons.at(-1) || $('browse')).focus();
      }
      syncButtons();
      return;
    }
    const link = event.target.closest('a[href]');
    if (!link) return;
    const href = hrefOf(link);
    const grade = href.split('/')[0];
    if (!allowed(grade) || !known.has(href)) return;
    recent[grade] = href;
    saveRecent();
  });
  $('recent-clear').onclick = () => {
    for (const grade of grades.filter(allowed)) delete recent[grade];
    saveRecent();
    renderRecent();
    search.focus();
  };

  function render() {
    const words = fold(search.value).trim().split(/\s+/).filter(Boolean);
    const searching = words.length > 0;
    const showSubjects = view === 'subjects' || searching;
    hub.dataset.grade = active;
    hub.classList.toggle('searching', searching);
    if (!single) hide($('welcome'), active);
    hide($('profile-strip'), !active);
    if (!single) hide($('first-visit'), active);
    hide($('dashboard'), !active);
    hide($('year'), active);
    const slot = active ? $('grade-slot') : $('first-visit');
    if (controls && controls.parentElement !== slot) slot.append(controls);
    if (!single) $('profile-title').textContent = active ? label(active) : '';
    for (const btn of all('.seg-btn')) btn.setAttribute('aria-pressed', String(btn.dataset.grade === active));
    for (const btn of all('.views button')) btn.setAttribute('aria-pressed', String(btn.dataset.view === view));
    hide(hub.querySelector('.views'), searching);
    hide($('clear-search'), !search.value);
    hide($('back-subjects'), !selected);
    hide($('subject-picker'), !showSubjects);
    hide($('saved-pages'), searching || view !== 'saved');
    hide(revision, searching || view !== 'revision');
    for (const block of all('.rev-grade')) hide(block, !allowed(block.dataset.gradeSection));
    for (const tile of exams) hide(tile, !allowed(tile.dataset.gradeItem));
    for (const entry of all('.nile-city-entry')) hide(entry, !allowed(entry.dataset.gradeItem));
    const hasExams = exams.some(tile => allowed(tile.dataset.gradeItem));
    hide(schedule, !hasExams);
    $('dashboard').classList.toggle('no-exams', !hasExams);
    hide(archive, !single && active !== 'all');
    if (!single) hide($('archive-note'), !grades.includes(active));
    let total = 0;
    for (const subject of subjects) {
      const show = allowed(subject.grade) && (searching || selected === subject.key);
      let matches = 0;
      if (show) {
        for (const page of subject.pages) {
          const match = words.every(word => page.text.includes(word));
          hide(page.row, !match);
          if (match) matches++;
        }
      }
      total += matches;
      hide(subject.card, !matches);
    }
    for (const shelf of shelves) {
      const list = selected || searching;
      hide(shelf.querySelector('.subject-jump-group'), list);
      hide(shelf.querySelector('.subject-grid'), !list);
      hide(shelf.querySelector('.grade-banner'), active !== 'all');
      hide(shelf, !allowed(shelf.dataset.gradeSection) || (list && !shelf.querySelector('.subj-card:not(.hidden)')));
    }
    hide($('empty-msg'), !searching || total);
    hide($('search-state'), !searching);
    $('search-state').textContent = searching ? count(total, 'matching page') : '';
    renderRecent();
    if (view === 'saved') renderSaved();
    syncButtons();
  }

  // No hub fragments. Hashes are owned by the original binder engine.
  function remember(push = false) {
    const state = { grade: active, view, selected, query: search.value };
    try {
      if (push) history.pushState(state, '');
      else history.replaceState(state, '');
    } catch { /* file viewers may deny history changes */ }
  }
  function restore(state) {
    if (!state || state.grade !== active || legacy()) return;
    view = ['subjects', 'revision', 'saved'].includes(state.view) ? state.view : 'subjects';
    selected = subjects.some(s => s.key === state.selected && allowed(s.grade)) ? state.selected : '';
    search.value = typeof state.query === 'string' ? state.query : '';
  }
  function openSubject(key) {
    const item = subjects.find(s => s.key === key);
    selected = key;
    remember(true);
    render();
    item.heading.focus({preventScroll:true});
    $('back-subjects').scrollIntoView({block:'start'});
  }
  function allSubjects() {
    const item = subjects.find(s => s.key === selected);
    selected = '';
    view = 'subjects';
    render();
    remember();
    (item?.jump || document.querySelector('[data-view="subjects"]')).focus();
  }
  function choose(grade, persist = true) {
    if (!valid(grade)) return;
    active = grade;
    if (persist) write('grade', grade);
    if (persist && legacy()) location.hash = '';
    view = 'subjects';
    selected = search.value = '';
    render();
    if (!legacy()) remember();
    $('profile-title').focus({preventScroll:true});
    window.scrollTo(0, 0);
  }
  all('button.seg-btn,button.grade-choose').forEach(b => b.onclick = () => {
    if (!site) return choose(b.dataset.grade);
    const grade = b.dataset.grade;
    if (grade !== 'all') location.href = document.querySelector('.grade-choose[data-grade="' + grade + '"]').href;
    else if (active !== 'all') location.href = '?parent';
  });
  for (const btn of all('.views button')) btn.onclick = () => {
    view = btn.dataset.view;
    selected = '';
    render();
    remember();
  };
  $('back-subjects').onclick = $('browse').onclick = allSubjects;
  $('home').onclick = () => {
    if (site === 'all') { location.href = location.pathname; return; }
    if (legacy()) location.hash = '';
    if (active) choose(active, false);
    else window.scrollTo(0, 0);
  };
  if (!single) $('archive-open').onclick = () => {
    choose('all');
    const heading = archive.querySelector('h2');
    heading.tabIndex = -1;
    heading.focus({preventScroll:true});
    archive.scrollIntoView({block:'start'});
  };
  search.oninput = () => {
    selected = '';
    render();
    remember();
  };
  $('clear-search').onclick = () => {
    search.value = '';
    search.oninput();
    search.focus();
  };
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.isComposing && e.target === search && search.value.trim()) {
      e.preventDefault();
      hub.querySelector('.subj-card:not(.hidden) .page-row:not(.hidden) a')?.focus();
    }
    if (e.key === 'Escape' && search.value && e.target === search) $('clear-search').click();
    if (e.key === '/' && active && !e.ctrlKey && !e.metaKey && !e.altKey &&
        !e.target.closest('input,textarea,select,[contenteditable],#app')) {
      e.preventDefault();
      search.focus();
    }
  });
  function revealLegacy() {
    hub.classList.toggle('binder', legacy() && Boolean(window.LESSONS?.[location.hash.slice(1)]));
    if (!legacy()) return;
    if (!single && active !== 'all') choose('all', false);
    $('app').closest('details').open = true;
    // The engine scrolls to the window top when starting a lesson, even when embedded.
    requestAnimationFrame(() => $('app').scrollIntoView({block:'start'}));
  }
  window.addEventListener('hashchange', revealLegacy);
  window.addEventListener('popstate', event => {
    if (legacy()) return;
    const old = selected;
    restore(event.state);
    render();
    if (old && !selected) subjects.find(s => s.key === old)?.jump.focus({preventScroll:true});
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      loadLists();
      render();
    }
  });
  window.addEventListener('storage', e => {
    if (!e.key || ['bookmarks_v1', 'recent_v1'].some(k => e.key === prefix + k)) {
      loadLists();
      render();
    }
  });
  restore(history.state);
  render();
  // Wait for the bundled lesson registry and the original hash router.
  window.addEventListener('DOMContentLoaded', revealLegacy);
})();
