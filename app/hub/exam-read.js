// Exam practice only: speak the prompt and displayed alternatives, never model
// answers, feedback, or the pupil's typed response. No progress/state writes.
(() => {
  const synth = window.speechSynthesis;
  let active, generation = 0;
  const stop = () => {
    generation++;
    try { synth?.cancel(); } catch {}
    if (active) { active.textContent = ''; active = null; }
  };
  function read(text, status) {
    stop();
    active = status;
    if (!synth || typeof SpeechSynthesisUtterance !== 'function') {
      status.textContent = 'Read aloud is unavailable on this device.';
      return;
    }
    const token = generation;
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-GB';
      utterance.rate = 0.9;
      const voices = synth.getVoices();
      const english = voices.filter(v => /^en(?:-|$)/i.test(v.lang));
      const voice = english.find(v=>v.localService && /^en-GB$/i.test(v.lang)) || english.find(v=>v.localService) || english[0];
      if (voice) { utterance.voice = voice; utterance.lang = voice.lang; }
      else if (voices.length) { status.textContent = 'No English speech voice is installed. Add one in your device settings.'; return; }
      status.textContent = 'Reading aloud…';
      utterance.onend = () => { if (generation === token) status.textContent = ''; };
      utterance.onerror = () => { if (generation === token) status.textContent = 'Could not read aloud. Check your device’s English text-to-speech settings.'; };
      synth.speak(utterance);
    } catch { status.textContent = 'Could not read aloud. Check your device’s English text-to-speech settings.'; }
  }
  function words(nodes) { return nodes.map(e=>e.textContent.trim()).filter(Boolean).join('. '); }
  function controls(container, text, before) {
    const row = document.createElement('div'); row.className = 'exam-read-controls';
    const button = document.createElement('button'); button.type = 'button'; button.textContent = 'Read question aloud';
    const pause = document.createElement('button'); pause.type = 'button'; pause.textContent = 'Stop reading';
    const status = document.createElement('div'); status.setAttribute('role','status'); status.className = 'exam-read-status';
    button.addEventListener('click', () => read(text(),status));
    pause.addEventListener('click', stop);
    row.append(button,pause,status);
    container.insertBefore(row,before);
  }
  addEventListener('DOMContentLoaded', () => {
    // Place controls outside scored fieldsets: their legacy click handlers treat
    // any button in the fieldset as an answer, so never inject inside them.
    for (const group of document.querySelectorAll('fieldset[data-item]')) {
      controls(group.parentNode, () => words([group.querySelector('legend'), ...group.querySelectorAll('button[data-answer]')]), group);
    }
    for (const p of document.querySelectorAll('p')) {
      if (p.textContent.trim() !== 'Spoken practice · unscored') continue;
      const card = p.nextElementSibling;
      const prompt = card?.querySelector('details>summary'); if (!prompt) continue;
      controls(card.parentNode, () => prompt.textContent.trim(), card);
    }
    // Apply skills cards are self-checked: never speak the example or textarea.
    for (const card of document.querySelectorAll('#panels article.card')) {
      const prompt = card.querySelector('h3'); if (prompt) controls(card, () => prompt.textContent.trim(), prompt.nextSibling);
    }
    // The revision-sheet renderer already has its own accessible question read
    // button. Restrict its question scope and use the same clear error handling.
    document.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) { if (e.target.closest('a[href],summary,input,textarea')) stop(); return; }
      if (b.closest('.exam-read-controls')) return;
      if (b.matches('.exam-read-question')) {
        const box = b.closest('.practice');
        if (!box) return;
        e.preventDefault(); e.stopImmediatePropagation();
        let status = b.nextElementSibling;
        if (!status?.classList.contains('exam-read-status')) {
          status = document.createElement('div'); status.className = 'exam-read-status'; status.setAttribute('role','status'); b.after(status);
        }
        read(words([box.querySelector('.qtext'),...box.querySelectorAll('.opts button')]),status);
        return;
      }
      if (b.matches('#qb .readbtn') && !b.closest('#model')) {
        const qb = b.closest('#qb');
        const stem = qb.querySelector('.qstem');
        if (!stem) return;
        e.preventDefault(); e.stopImmediatePropagation();
        let status = b.nextElementSibling;
        if (!status?.classList.contains('exam-read-status')) {
          status = document.createElement('div'); status.className = 'exam-read-status'; status.setAttribute('role','status'); b.after(status);
        }
        read(words([stem,...qb.querySelectorAll('.opt')]),status);
        return;
      }
      // A change of question/tab, scoring an answer, retry, or revealing a model
      // must stop any earlier speech even if the original template does not.
      stop();
    }, true);
    addEventListener('pagehide',stop);
    addEventListener('hashchange',stop);
  });
})();
