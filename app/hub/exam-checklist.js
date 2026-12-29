(() => {
  'use strict';
  const root = document.querySelector('[data-checklist]');
  const boxes = [...root.querySelectorAll('input[type=checkbox][data-task]')];
  const key = 'begoodboy:exam-checklist:' + root.dataset.checklist;
  const count = root.querySelector('#check-count'), bar = root.querySelector('progress');
  const notice = root.querySelector('#check-status');
  function render() {
    const done = boxes.filter(b => b.checked).length;
    bar.max = boxes.length; bar.value = done;
    count.textContent = done + ' of ' + boxes.length + ' tasks checked';
    boxes.forEach(b => b.closest('.task').classList.toggle('done', b.checked));
  }
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '[]');
      const checked = new Set(Array.isArray(saved) ? saved.filter(x => typeof x === 'string') : []);
      boxes.forEach(b => { b.checked = checked.has(b.dataset.task); });
      notice.textContent = 'Checks stay in this browser for the current study profile.';
    } catch { notice.textContent = 'Saved checks could not be read. Check-offs will work in this session.'; }
    render();
  }
  function save() {
    render();
    try {
      localStorage.setItem(key, JSON.stringify(boxes.filter(b => b.checked).map(b => b.dataset.task)));
      notice.textContent = 'Checks saved on this device. No scores or rewards are changed.';
    } catch { notice.textContent = 'Storage is unavailable; checks are only kept while this page is open.'; }
  }
  boxes.forEach(b => b.addEventListener('change', save));
  addEventListener('pageshow', load);
  addEventListener('storage', e => { if (e.key === key) load(); });
  load();
})();
