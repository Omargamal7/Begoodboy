/* Clicks through every sitting of every lesson (or only lessons whose id contains the first argument)
   and reports script errors, unfinished activities, broken wrong-answer paths and sideways scrolling.
   Usage: node tools/check/lessons.js            (all lessons)
          node tools/check/lessons.js grade6-math (only lessons whose id contains "grade6-math")
   Needs Playwright: npm i playwright. Set CHROMIUM=/path/to/chrome if Playwright has no browser. */
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os');
const QA_SHOTS = process.env.QA_SHOTS === '1';
const SHOT = QA_SHOTS ? fs.mkdtempSync(path.join(os.tmpdir(), 'sheets-')) + '/' : '';
const ROOT = require('node:url').pathToFileURL(path.resolve(__dirname, '../..', 'index.html')).href;
const defaultConc = Math.max(1, Math.min(4, (os.availableParallelism ? os.availableParallelism() : os.cpus().length) || 2));
let CONCURRENCY = defaultConc;
let FILTER = '';
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--concurrency') { CONCURRENCY = Number(argv[++i]); }
  else if (a.startsWith('--concurrency=')) { CONCURRENCY = Number(a.slice('--concurrency='.length)); }
  else if (!FILTER) { FILTER = a; }
}
if (!Number.isInteger(CONCURRENCY) || CONCURRENCY < 1 || CONCURRENCY > 4) {
  throw Error('Invalid --concurrency (expected integer 1..4)');
}
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || process.env.PW_EXECUTABLE_PATH || undefined });
  const initCtx = await b.newContext({ viewport: { width: 412, height: 900 } });
  const initPage = await initCtx.newPage();
  const initErrs = [];
  initPage.on('pageerror', e => initErrs.push('pageerror: ' + e.message));
  initPage.on('console', m => { if (m.type() === 'error' && !/ERR_CERT|fonts/.test(m.text())) initErrs.push('console: ' + m.text()); });
  await initPage.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await initPage.goto(ROOT);
  if (QA_SHOTS) await initPage.screenshot({ path: SHOT + 'home.png', fullPage: true });
  const ids = (await initPage.evaluate(() => Object.keys(window.LESSONS))).filter(i => i.indexOf(FILTER) !== -1);
  await initCtx.close();
  if (!ids.length) {
    console.log('No lessons match "' + FILTER + '". Is the lesson file added to index.html, and does the filter match the lesson ids?');
    process.exitCode = 1; await b.close(); return;
  }
  const shots = {};
  const workerCount = Math.min(CONCURRENCY, ids.length);
  const reportByIdx = Array.from({ length: ids.length }, () => []);
  const errsByIdx = Array.from({ length: ids.length }, () => []);
  const notesByIdx = Array.from({ length: ids.length }, () => []);
  let nextIdx = 0;
  const runWorker = async () => {
    const ctx = await b.newContext({ viewport: { width: 412, height: 900 } });
    const p = await ctx.newPage();
    let curErrs = initErrs;
    p.on('pageerror', e => curErrs.push('pageerror: ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/ERR_CERT|fonts/.test(m.text())) curErrs.push('console: ' + m.text()); });
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await p.goto(ROOT);
    try {
      while (true) {
        const idx = nextIdx++;
        if (idx >= ids.length) break;
        const id = ids[idx];
        const errs = errsByIdx[idx];
        const notes = notesByIdx[idx];
        const report = reportByIdx[idx];
        curErrs = errs;
        const L = await p.evaluate(i => { const x = window.LESSONS[i]; return JSON.parse(JSON.stringify(x, (k, v) => typeof v === 'function' ? undefined : v)); }, id);
        await p.evaluate(i => { location.hash = '#' + i; }, id);
        await p.waitForSelector('#sit-1');
        let wrongTested = false;
        for (let n = 1; n <= L.sittings.length; n++) {
          const sit = L.sittings[n - 1];
          await p.click('#sit-' + n);
          await p.click('#go'); // first-then
          let total = 0, right = 0;
          const screens = [];
          sit.screens.forEach(sc => { if (sc.type === 'fact') { screens.push({ type: 'fact', id: sc.id }); const f = L.facts.find(x => x.id === sc.id); if (f && f.pick) screens.push({ type: 'pick', id: sc.id, f }); } else screens.push(sc); });
          for (const sc of screens) {
            const t = sc.type;
            if (await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) errs.push(id + ': sideways scroll on ' + t + ' ' + (sc.title || sc.id || sc.stem || ''));
            if (t === 'fact') { await p.click('#go'); }
            else if (t === 'pick') { await p.click('#opt-' + sc.f.pick.answer); await p.click('#fb #go'); }
            else if (t === 'tf' || t === 'mcq') {
              if (sc.answer != null) {
                if (t === 'tf' ? typeof sc.answer !== 'boolean' : !Number.isInteger(sc.answer) || !sc.options[sc.answer]) throw Error(id + ': invalid answer key');
                if (!sc.practice) {
                  if (!L.facts.some(f => f.id === sc.fact)) throw Error(id + ': missing answer card for ' + sc.stem);
                  total++; right++;
                }
              }
              let ans = t === 'tf' ? (sc.answer === null ? null : (sc.answer ? 0 : 1)) : sc.answer;
              if (ans === null || ans === undefined) { await p.click('#opt-0'); }
              else {
                if (!sc.practice && !wrongTested) {
                  right--;
                  const wrong = ans === 0 ? 1 : 0; await p.click('#opt-' + wrong);
                  const eb = await p.textContent('.eyebrow');
                  if (!/again/i.test(eb)) errs.push(id + ': wrong answer did not show the card again');
                  await p.click('#go'); wrongTested = true;
                }
                await p.click('#opt-' + ans);
              }
              if (QA_SHOTS && !shots[t + (sc.answer === null ? 'open' : '')]) { shots[t + (sc.answer === null ? 'open' : '')] = 1; await p.screenshot({ path: SHOT + 'q_' + t + (sc.answer === null ? 'open' : '') + '.png', fullPage: true }); }
              await p.click('#fb #go');
            }
            else if (t === 'recall') {
              await p.click('#reveal');
              if (!wrongTested) {
                await p.click('#retry');
                if (!/again/i.test(await p.textContent('.eyebrow'))) errs.push(id + ': recall retry did not show its card');
                await p.click('#go'); await p.click('#reveal'); wrongTested = true;
              }
              await p.click('#matched'); await p.click('#fb #go');
            }
            else if (t === 'multi') throw Error(id + ': unsupported scored question type multi');
            else if (t === 'sort') {
              for (let k = 0; k < sc.cards.length; k++) { await p.click(`.chip[data-card="c${k}"]`); await p.click(`.dropbox[data-target="${sc.cards[k].box}"] h3`); }
              if (await p.isHidden('#go')) errs.push(id + ': sort not finished: ' + sc.title);
              if (QA_SHOTS && !shots['sort' + sc.boxes.length]) { shots['sort' + sc.boxes.length] = 1; await p.screenshot({ path: SHOT + 'sort' + sc.boxes.length + '.png', fullPage: true }); }
              await p.click('#go');
            }
            else if (t === 'photosort') { await p.click('#skip'); }
            else if (t === 'builder') {
              for (const c of sc.chain) { await p.click(`.chip[data-card="${c.id}"]`); await p.click('#slot-' + c.id); }
              for (let d = 0; d < sc.devices.length; d++) { await p.click(`.chip[data-card="${sc.devices[d]}"]`); await p.click('#slot-dev' + (d + 1)); }
              if (await p.isHidden('#go')) errs.push(id + ': builder not finished');
              await p.click('#go');
            }
            else if (t === 'steps') {
              for (let k = 0; k < sc.steps.length; k++) await p.click('#st-' + k);
              if (QA_SHOTS && !shots.steps) { shots.steps = 1; await p.screenshot({ path: SHOT + 'steps.png', fullPage: true }); }
              await p.click('#go');
            }
            else if (t === 'textpractice') { await p.fill('#paste-box', sc.sentence); await p.click('#go'); }
            else if (t === 'htmleditor') {
              // Safety check on every editor: a script tag must never reach the preview.
              await p.fill('#html-in', '<p>test</p><script>alert(1)</script><img src=x onerror=alert(1)>');
              if (/script|onerror/i.test(await p.innerHTML('#preview'))) errs.push(id + ': unsafe tag in preview');
              if (!sc.testInput) { notes.push(id + ': htmleditor "' + sc.title + '" has no testInput, so its tasks were skipped'); await p.click('#skip'); }
              else {
                await p.fill('#html-in', sc.testInput);
                if (await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) errs.push(id + ': sideways scroll after typing html');
                if (QA_SHOTS) await p.screenshot({ path: SHOT + 'html.png', fullPage: true });
                if (await p.isHidden('#go')) { errs.push(id + ': htmleditor testInput does not finish every task'); await p.click('#skip'); }
                else await p.click('#go');
              }
            }
            else if (t === 'grid') {
              const ti = sc.testInput;
              if (!ti) { notes.push(id + ': grid "' + sc.title + '" has no testInput, so its tasks were skipped'); await p.click('#skip'); }
              else {
                const put = async (ref, v) => { await p.click('#cell-' + ref); await p.fill('#cell-' + ref, v); await p.press('#cell-' + ref, 'Enter'); };
                for (const ref of Object.keys(ti.cells || {})) await put(ref, ti.cells[ref]);
                if (ti.sort) { await p.click('#data-tab'); await p.click('#sort-btn'); }
                for (const ref of Object.keys(ti.expect || {})) {
                  const v = await p.inputValue('#cell-' + ref);
                  if (v !== ti.expect[ref]) errs.push(id + ': grid cell ' + ref + ' shows "' + v + '", expected "' + ti.expect[ref] + '"');
                }
                if (QA_SHOTS) await p.screenshot({ path: SHOT + 'grid.png', fullPage: true });
                if (await p.isHidden('#go')) { errs.push(id + ': grid testInput does not finish every task'); await p.click('#skip'); }
                else await p.click('#go');
              }
            }
            else if (t === 'trade') {
              await p.click('#broker'); await p.click('#broker-done'); await p.click('#app-buy'); await p.click('#app-sell');
              if (QA_SHOTS) await p.screenshot({ path: SHOT + 'trade.png', fullPage: true });
              await p.click('#go');
            }
            else errs.push(id + ': unknown type ' + t);
          }
          const done = await p.textContent('#card');
          if (!/You finished/.test(done)) errs.push(id + ' sitting ' + n + ': did not reach Done');
          const stat = (done.match(/Right the first time(\d+) of (\d+)/) || []).slice(1).join('/');
          if (stat !== (total ? right + '/' + total : '')) errs.push(id + ' sitting ' + n + ': unexpected score ' + stat + ', expected ' + right + '/' + total);
          report.push(id + ' s' + n + ' ' + stat);
          const hs = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
          if (hs) errs.push(id + ': horizontal scroll');
          await p.click('#card #go'); // back to lesson page
          await p.waitForSelector('#sit-1');
        }
      }
    } finally {
      await ctx.close();
    }
  };
  try {
    await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
    if (QA_SHOTS) {
      const endCtx = await b.newContext({ viewport: { width: 412, height: 900 } });
      const endPage = await endCtx.newPage();
      await endPage.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
      await endPage.goto(ROOT);
      await endPage.screenshot({ path: SHOT + 'home-after.png', fullPage: true });
      await endCtx.close();
    }
  } finally {
    await b.close();
  }
  const report = reportByIdx.flat();
  const errs = [...initErrs, ...errsByIdx.flat()];
  const notes = notesByIdx.flat();
  console.log(report.join('\n'));
  const real = errs.filter(e => !/Failed to load resource/.test(e));
  if (QA_SHOTS) console.log('Screenshots in', SHOT);
  notes.forEach(n => console.log('note:', n));
  console.log('lessons checked:', ids.length, 'concurrency:', workerCount, 'problems:', real.length); real.forEach(e => console.log(' -', e));
  if (real.length) process.exitCode = 1;
})();
