// Exam routes opt in explicitly. This never changes a pack's saved theme or the hub preference.
(() => {
  const params = new URLSearchParams(location.search);
  const isChecklist = /\/exam-eve-paper-[12](?:\.html)?\/?$/.test(location.pathname);
  if (!isChecklist && !['dark','light'].includes(params.get('theme'))) return;
  const root = document.documentElement;
  let mode = params.get('theme') === 'light' ? 'light' : 'dark';
  function set(next) {
    mode = next; root.dataset.examTheme = next;
    const b = document.getElementById('exam-theme-toggle');
    if (b) { b.textContent = next === 'dark' ? 'Light mode' : 'Night mode'; b.setAttribute('aria-pressed', String(next === 'dark')); }
  }
  window.ExamNight = { get mode() { return mode; }, set, toggle() { set(mode === 'dark' ? 'light' : 'dark'); } };
  set(mode);
  addEventListener('DOMContentLoaded', () => {
    if (!document.getElementById('theme')) {
      const button = document.createElement('button'); button.type = 'button'; button.id = 'exam-theme-toggle';
      button.onclick = () => window.ExamNight.toggle();
      const holder = document.querySelector('main') || document.body;
      holder.prepend(button); set(mode);
    }
    // Stay in the selected palette when opening another supported exam page from this page.
    document.addEventListener('click', e => {
      const target = e.target.closest('a[href]'); if (!target) return;
      const url = new URL(target.href, location.href);
      if (url.origin !== location.origin || !/\/(?:mid-year-explained|mid-year-reading-vocabulary|mid-year-nonfiction-reading|mid-year-grammar-revision|paper-1-apply|exam-eve-paper-[12])(?:\.html)?\/?$/.test(url.pathname)) return;
      url.searchParams.set('theme', mode); target.href = url.href;
    }, true);
  });
})();
