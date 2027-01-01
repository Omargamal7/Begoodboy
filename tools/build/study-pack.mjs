// Build source-grounded revision cards and independent practice for an assessment.
// Supports single `source` or multi-book `sources` map (with per-item `sourceKey`),
// structured bilingual fields (`en`, `ar`, `keywords: { en, ar }`), pack-meta emission,
// sanitized learner citation labels, and shared MCQ/TF quality auditing (`--audit`).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import writeOutput from './output.cjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
if (process.argv[2] === '--init') {
  const [, , , grade, subject, assessment, slug] = process.argv;
  if (!/^grade-[56]$/.test(grade) || !/^\d{4}-\d{2}-\d{2}$/.test(assessment) ||
      ![subject, slug].every(s => typeof s === 'string' && /^[a-z0-9-]+$/.test(s))) {
    throw Error('Usage: --init grade-5|grade-6 subject YYYY-MM-DD slug');
  }
  const scope = JSON.parse(fs.readFileSync(path.join(root, 'docs/indexes/overrides.json'), 'utf8'))[grade]
    .find(x => x.date === assessment && x.subject === subject);
  if (!scope) throw Error('Unknown assessment');
  const sourcesList = (scope.sources || []).map(s => s.source).filter(Boolean);
  const spec = {
    grade,
    subject,
    assessment,
    slug,
    title: '',
    lang: ['arabic', 'religion', 'social-studies'].includes(subject) ? 'ar' : 'en',
    scope: scope.scopeSummary,
    source: sourcesList[0] || '',
    ...(sourcesList.length > 1
      ? { sources: Object.fromEntries(sourcesList.map((src, idx) => [`src${idx + 1}`, src])) }
      : {}),
    warmup: [],
    cards: [],
    items: [],
  };
  const out = path.join(root, 'tools/source/revision', `${grade}-${subject}-${assessment}-${slug}.json`);
  fs.writeFileSync(out, JSON.stringify(spec, null, 2) + '\n', { flag: 'wx' });
  console.log(out);
  process.exit(0);
}

const input = process.argv.slice(2).find(a => !a.startsWith('--'));
if (!input) throw Error('Usage: node tools/build/study-pack.mjs <revision.json> [--audit|--check]');
const isAudit = process.argv.includes('--audit');
const d = JSON.parse(fs.readFileSync(path.resolve(input), 'utf8'));
const slugRe = /^[a-z0-9-]+$/;
// kind "lesson-practice": practice for lessons already taught, with no school assessment behind it.
// It needs `taughtThrough` (last lesson day covered) instead of `assessment`, is not checked against
// the scope index, and is written to <grade>/<subject>/packs/<slug>.html instead of assessments/.
if (d.kind !== undefined && d.kind !== 'lesson-practice') throw Error('Unknown kind: ' + d.kind);
const isLessonPractice = d.kind === 'lesson-practice';
const dateRef = isLessonPractice ? d.taughtThrough : d.assessment;
if (!/^grade-[56]$/.test(d.grade) || !slugRe.test(d.subject) || !slugRe.test(d.slug) || !/^\d{4}-\d{2}-\d{2}$/.test(dateRef)) {
  throw Error(isLessonPractice ? 'Invalid grade, subject, taughtThrough or slug' : 'Invalid grade, subject, assessment or slug');
}
if (isLessonPractice && d.assessment !== undefined) throw Error('Lesson practice has no assessment date; use taughtThrough');

const folder = `${d.grade}/${d.subject}`;
const sourcesRoot = path.resolve(root, folder, 'sources') + path.sep;
const subjectRoot = path.resolve(root, folder) + path.sep;
const toddleRoot = path.resolve(root, folder, 'toddle') + path.sep;
const isCanonical = abs => abs.startsWith(sourcesRoot) || abs.startsWith(toddleRoot)
  || (path.dirname(abs) + path.sep === subjectRoot && /^[BMAWR]\d{2,3}-/.test(path.basename(abs)));
const manifestPath = path.join(root, 'docs/text/manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

// Build normalized source registry (backward-compatible with single `d.source` and new `d.sources` map)
const sourceMap = {};
if (d.sources && typeof d.sources === 'object' && !Array.isArray(d.sources)) {
  for (const [k, rel] of Object.entries(d.sources)) {
    if (typeof rel !== 'string' || !rel.trim()) throw Error(`Invalid source path for sources.${k}`);
    sourceMap[k] = rel;
  }
}
if (typeof d.source === 'string' && d.source.trim()) {
  if (!sourceMap.default) sourceMap.default = d.source;
}
const defaultSourceKey = sourceMap.default ? 'default' : Object.keys(sourceMap)[0];
if (!defaultSourceKey) throw Error('Expected canonical subject source (source or sources)');

const resolvedSources = {};
for (const [k, rel] of Object.entries(sourceMap)) {
  const abs = path.resolve(root, rel);
  if (!isCanonical(abs) || !fs.statSync(abs).isFile()) {
    throw Error(`Expected canonical subject source for ${k}: ${rel}`);
  }
  const pageCount = manifest[rel]?.pages?.length;
  if (!pageCount) throw Error(`Canonical source is missing from the page index: ${rel}`);
  resolvedSources[k] = { rel, abs, pages: pageCount };
}

const exams = JSON.parse(fs.readFileSync(path.join(root, 'docs/indexes/overrides.json'), 'utf8'));
if (!isLessonPractice && !exams[d.grade].some(x => x.subject === d.subject && x.date === d.assessment)) {
  throw Error('Assessment missing from scope index');
}
if (!d.cards?.length || !d.items?.length) throw Error('Supply teaching cards and independent practice');

const text = v => typeof v === 'string' && v.trim().length > 0;
const hasPrompt = c => text(c.prompt) || text(c.en) || text(c.ar);
const hasAnswer = c => text(c.answer) || (c.answer && typeof c.answer === 'object' && (text(c.answer.en) || text(c.answer.ar)));

function resolveEntrySource(entry) {
  const key = entry.sourceKey || defaultSourceKey;
  const info = resolvedSources[key];
  if (!info) throw Error(`Unknown sourceKey "${key}"`);
  return info;
}

for (const c of [...d.cards, ...d.items, ...(d.warmup || [])]) {
  const srcInfo = resolveEntrySource(c);
  if (!hasPrompt(c) || !Number.isInteger(c.pdf) || c.pdf < 1 || c.pdf > srcInfo.pages ||
      // printed: null means the source page carries no printed number (for example a slide).
      !(c.printed === null || (Number.isInteger(c.printed) && c.printed >= 1)) || c.verifiedBy !== 'image') {
    throw Error('Missing question text or verified page citation');
  }
}
for (const card of [...d.cards, ...(d.warmup || [])]) {
  if (!hasAnswer(card)) throw Error('Missing teaching answer');
}
if (!text(d.title) || !text(d.scope) || !text(d.lang)) throw Error('Missing title, scope or language');

// Optional `why` on a scored item: a short reason shown after the learner answers.
for (const q of d.items) {
  if (q.type === 'recall' && hasAnswer(q)) continue;
  if (!['mcq', 'tf'].includes(q.type) || !Array.isArray(q.options) || q.options.length < 2 ||
      q.options.some(o => !text(o)) || new Set(q.options).size !== q.options.length ||
      !Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length ||
      (q.type === 'tf' && q.options.length !== 2)) {
    throw Error('Expected single-correct options or spoken recall');
  }
}

// Shared MCQ / True-False item-quality checks (enforced during --audit)
if (isAudit) {
  const ALL_NONE = /\b(all|none) of the above\b/i;
  const TF_ABS = /\b(not|no|never|always|all|none|every|only|cannot|without)\b/i;
  const auditIssues = [];
  const posCounts = new Map();
  let scoredCount = 0;
  d.items.forEach((q, idx) => {
    if (q.type === 'recall') return;
    scoredCount++;
    posCounts.set(q.answer, (posCounts.get(q.answer) || 0) + 1);
    const stem = q.prompt || q.en || q.ar || '';
    if (q.type === 'mcq') {
      if (q.options.some(o => ALL_NONE.test(o))) {
        auditIssues.push(`item ${idx + 1}: option uses all/none of the above`);
      }
      if (q.options.length >= 3) {
        const lens = q.options.map(o => o.length);
        const rightLen = lens[q.answer];
        const others = lens.filter((_, k) => k !== q.answer);
        const avg = others.reduce((a, b) => a + b, 0) / others.length;
        if (rightLen > 1.8 * avg && rightLen - avg > 25) {
          auditIssues.push(`item ${idx + 1}: correct option may be a length clue`);
        }
      }
    } else if (q.type === 'tf') {
      if (TF_ABS.test(stem)) {
        auditIssues.push(`item ${idx + 1}: True/False stem contains negative or absolute wording`);
      }
    }
  });
  if (scoredCount >= 10) {
    const maxPos = Math.max(...posCounts.values());
    if (maxPos / scoredCount > 0.6) {
      auditIssues.push(`answer position skew exceeds 60% (${maxPos}/${scoredCount})`);
    }
  }
  if (auditIssues.length) {
    console.error(`Audit found ${auditIssues.length} item-quality issue(s):\n- ${auditIssues.join('\n- ')}`);
    process.exit(1);
  }
}

const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function sanitizeSourceLabel(relPath) {
  const base = path.basename(relPath);
  return base
    .replace(/_MLS_/gi, '_')
    .replace(/\bMLS\b/gi, 'School')
    .replace(/_[0-9]{6}(?=\.[a-z0-9]+$)/i, '');
}

function renderBilingualText(entry, field) {
  if (field === 'prompt') {
    if (text(entry.en) || text(entry.ar)) {
      const parts = [];
      if (text(entry.en)) parts.push(`<span class="bi-en" dir="ltr" lang="en">${esc(entry.en)}</span>`);
      if (text(entry.ar)) parts.push(`<span class="bi-ar" dir="rtl" lang="ar">${esc(entry.ar)}</span>`);
      return parts.join(' ');
    }
    return esc(entry.prompt);
  }
  const ans = entry.answer;
  if (ans && typeof ans === 'object') {
    const parts = [];
    if (text(ans.en)) parts.push(`<span class="bi-en" dir="ltr" lang="en">${esc(ans.en)}</span>`);
    if (text(ans.ar)) parts.push(`<span class="bi-ar" dir="rtl" lang="ar">${esc(ans.ar)}</span>`);
    return parts.join(' ');
  }
  return esc(ans);
}

function renderKeywords(entry) {
  const kw = entry.keywords;
  if (!kw) return '';
  const badges = [];
  if (Array.isArray(kw)) {
    for (const w of kw) if (text(w)) badges.push(`<span class="kw" dir="auto">${esc(w)}</span>`);
  } else if (typeof kw === 'object') {
    for (const w of kw.en || []) if (text(w)) badges.push(`<span class="kw" dir="ltr" lang="en">${esc(w)}</span>`);
    for (const w of kw.ar || []) if (text(w)) badges.push(`<span class="kw" dir="rtl" lang="ar">${esc(w)}</span>`);
  }
  return badges.length ? `<div class="kw-row">${badges.join('')}</div>` : '';
}

const out = isLessonPractice
  ? path.join(root, folder, 'packs', `${d.slug}.html`)
  : path.join(root, folder, 'assessments', `${d.assessment}-${d.slug}.html`);

const inlineReadings = d.inlineReadings || [];
const readingIds = new Set();
const readingTargets = new Map();
const readings = inlineReadings.map(r => {
  if (!slugRe.test(r.id) || readingIds.has(r.id) || !text(r.title)) throw Error('Invalid inline reading');
  readingIds.add(r.id);
  const source = path.resolve(root,r.source);
  const meta = manifest[r.source];
  if (!isCanonical(source) || !meta?.textPath || !fs.statSync(source).isFile()) throw Error('Invalid reading source: '+r.source);
  const companion = path.resolve(root,meta.textPath);
  if (!companion.startsWith(root) || !fs.statSync(companion).isFile()) throw Error('Missing reading transcript');
  const fragments = fs.readFileSync(companion,'utf8').split(/^## PDF page (\d+)\s*$/m);
  const pages = new Map();
  for(let i=1;i<fragments.length;i+=2) pages.set(Number(fragments[i]),fragments[i+1].trim());
  if (!Array.isArray(r.pages) || !r.pages.length || !Array.isArray(r.questionPages) || !resolvedSources[r.sourceKey]) throw Error('Invalid reading range');
  for (const n of r.questionPages) {
    const key = r.sourceKey+':'+n;
    if (!Number.isInteger(n) || n<1 || n>resolvedSources[r.sourceKey].pages || readingTargets.has(key)) throw Error('Invalid/duplicate reading question page');
    readingTargets.set(key,r.id);
  }
  const body = r.pages.map((n,i)=>{
    const p = meta.pages.find(p=>p.page===n);
    let value = pages.get(n);
    if(!p || p.quality!=='ok' || p.method!=='native' || !value || (i && n!==r.pages[i-1]+1)) throw Error('Cannot use unverified reading page '+r.source+':'+n);
    if (r.endBefore && i===r.pages.length-1) {
      const marker = value.indexOf(r.endBefore);
      if(marker<0 || value.indexOf(r.endBefore,marker+r.endBefore.length)>=0) throw Error('Reading end marker missing or duplicated');
      value=value.slice(0,marker).trimEnd();
    } else {
      // The standalone printed-page footer is not passage content.
      value=value.replace(/\n\s*\d+\s*$/,'').trimEnd();
    }
    if (!value.trim()) throw Error('Empty reading page');
    const href=path.relative(path.dirname(out),source).split(path.sep).map(encodeURIComponent).join('/')+'#page='+n;
    return `<p><small><a href="${href}">Original school booklet · PDF page ${n}</a></small></p><div class="reading-text" dir="auto">${esc(value)}</div>`;
  }).join('');
  return `<details class="reading-panel" id="reading-${esc(r.id)}"><summary>${esc(r.title)}</summary><p class="reading-source-note">Existing school booklet transcription. Line numbers and image captions may appear in the text; use the original PDF for the printed layout or diagrams.</p>${body}<p><a href="#reading-practice">Back to practice</a></p></details>`;
});
const readingSection = readings.length ? '<section aria-label="Read the school booklet here"><h2>Read the school booklet here</h2><p>Open the passage before answering its questions. These are the original school reading texts, not model answers.</p>'+readings.join('')+'</section>' : '';
const readingStyle = readings.length ? '.reading-text{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.65;margin:.7rem 0}.reading-cite{display:inline-block;margin:.45rem .4rem .45rem 0;font-weight:600}.reading-panel>summary{font-weight:700}.reading-panel{scroll-margin-top:1rem}.reading-source-note{font-size:.95rem}' : '';
const readingLink = c => {
  const id = readingTargets.get((c.sourceKey || defaultSourceKey)+':'+c.pdf);
  return id ? `<a class="reading-cite" href="#reading-${id}">Read passage here</a> · ` : '';
};
const cite = c => {
  const srcInfo = resolveEntrySource(c);
  const relHref = path.relative(path.dirname(out), srcInfo.abs).split(path.sep).map(encodeURIComponent).join('/');
  return `<small>${readingLink(c)}<a href="${relHref}#page=${c.pdf}">${esc(sanitizeSourceLabel(srcInfo.rel))} · PDF ${c.pdf}${c.printed === null ? '' : ` · printed ${c.printed}`}</a></small>`;
};
const card = c => `<details><summary>${renderBilingualText(c, 'prompt')}</summary><p>${renderBilingualText(c, 'answer')}</p>${renderKeywords(c)}${cite(c)}</details>`;

const scoredItems = d.items.filter(q => q.type !== 'recall').length;
const packMeta = {
  grade: d.grade,
  subject: d.subject,
  ...(isLessonPractice ? { kind: d.kind, taughtThrough: d.taughtThrough } : { assessment: d.assessment }),
  title: d.title,
  itemCount: d.items.length,
  scoredCount: scoredItems,
  scope: d.scope.slice(0, 140),
  keywords: Array.isArray(d.keywords) ? d.keywords : [],
};
const clientItems = d.items.map(q => ({
  ...q,
  prompt: q.prompt || [q.en, q.ar].filter(Boolean).join(' / '),
  source: resolveEntrySource(q).rel,
}));

// Optional exam-eve night palette and short section navigation. Default output is unchanged.
const sections = d.sections || [];
if (!Array.isArray(sections) || sections.some((s,i)=>!Number.isInteger(s.index)||s.index<0||s.index>=d.items.length||!text(s.title)||(i&&s.index<=sections[i-1].index))) throw Error('Invalid practice sections');
const sectionByIndex = new Map(sections.map(s=>[s.index,s]));
const sectionNav = sections.length ? '<nav class="exam-sections" aria-label="Practice sections"><h2>Choose a practice section</h2>'+sections.map(s=>'<a href="#practice-'+s.index+'">'+esc(s.title)+'</a>').join('')+'</nav>' : '';
const sectionHeading = i => sectionByIndex.has(i) ? '<h2 id="practice-'+i+'">'+esc(sectionByIndex.get(i).title)+'</h2>' : '';
const nightStyle = d.nightDefault ? 'html{color-scheme:dark}body{background:#10192b;color:#f0f5ff}h1{font-size:clamp(1.45rem,5vw,2rem);line-height:1.25;margin:.7rem 0}h2{font-size:1.2rem;line-height:1.35}section,details,fieldset{background:#192740;border-color:#334667}a{color:#9dbdff}button{color:#f0f5ff;background:#243b65;border:1px solid #b4c5df;border-radius:.5rem;min-height:44px;text-align:start}button:focus-visible,a:focus-visible,summary:focus-visible{outline:3px solid #ffc553}textarea{background:#10192b;color:#f0f5ff;border:1px solid #b4c5df}.kw{background:#243b65;color:#f0f5ff;border-color:#b4c5df}body.light{background:#f6f9f9;color:#153344}body.light section,body.light details,body.light fieldset{background:white;border-color:#a6b9bd}body.light a{color:#075b66}body.light button{color:#153344;background:#e6f4f1;border-color:#71938d}body.light textarea{background:white;color:#153344}body.light .kw{background:#e6f4f1;color:#153344}.exam-sections a{display:block;padding:.55rem 0;min-height:44px;box-sizing:border-box}.exam-sections{border:1px solid #334667;padding:1rem;border-radius:.6rem}.exam-sections h2{margin-top:0}.reading-text{overflow-wrap:anywhere}.exam-sections+section{margin-top:1rem}' : '';
const nightToggle = d.nightDefault ? '<button type="button" id="pack-theme">Switch to light colours</button>' : '';
const nightScript = d.nightDefault ? `const themeKey='revision:theme:'+key; let light=false;try{light=localStorage.getItem(themeKey)==='light'}catch{};const setTheme=()=>{document.body.classList.toggle('light',light);document.documentElement.style.colorScheme=light?'light':'dark';document.querySelector('#pack-theme').textContent=light?'Switch to night colours':'Switch to light colours';};setTheme();document.querySelector('#pack-theme').onclick=()=>{light=!light;try{localStorage.setItem(themeKey,light?'light':'dark')}catch{}setTheme();};` : '';
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="pack-meta" content="${esc(JSON.stringify(packMeta))}">
<title>${esc(d.title)}</title><style>body{font:1.12rem/1.6 system-ui;color:#153344;background:#f6f9f9;max-width:44rem;margin:auto;padding:1rem}section,details,fieldset{background:white;border:1px solid #a6b9bd;border-radius:.6rem;margin:1rem 0;padding:1rem}summary,button{cursor:pointer}button{font:inherit;padding:.6rem;margin:.2rem}small{display:block;overflow-wrap:anywhere}textarea{width:96%;height:7rem}.bi-en,.bi-ar{display:inline-block}.bi-ar{margin-inline-start:.35rem}.kw-row{display:flex;flex-wrap:wrap;gap:.35rem;margin:.4rem 0}.kw{font-size:.86rem;background:#e6f4f1;border:1px solid #9fd0c7;border-radius:999px;padding:.1rem .55rem}${readingStyle}${nightStyle}</style>
<a href="../../../index.html">Study hub</a><main><h1 dir="auto">${esc(d.title)}</h1><p dir="auto">${esc(d.scope)}</p>${nightToggle}${sectionNav}
${d.warmup?.length ? '<h2>Remember earlier lessons</h2>' + d.warmup.map(card).join('') : ''}
<h2>Study with a parent</h2><section dir="auto" lang="${esc(d.lang)}">${d.cards.map(card).join('')}</section>
${readingSection}${readings.length ? '<h2 id="reading-practice">Try it yourself</h2>' : '<h2>Try it yourself</h2>'}${d.items.map((q, i) => sectionHeading(i) + (q.type === 'recall' ? '<p>Spoken practice · unscored</p><div dir="auto">' + card(q) + '</div>' : '<fieldset data-item="' + i + '"><legend dir="auto">' + renderBilingualText(q, 'prompt') + '</legend>' + renderKeywords(q) + q.options.map((o, k) => '<button data-answer="' + k + '">' + esc(o) + '</button>').join('') + '<p aria-live="polite"></p>' + cite(q) + '</fieldset>')).join('')}
<p id="score" role="status"></p><p><button id="read">Read the lesson aloud</button><button id="stop">Stop reading</button></p><p role="status" id="speech"></p><details><summary>Missed items</summary><textarea readonly aria-label="Copy missed items"></textarea></details></main>
<script>
const items=${JSON.stringify(clientItems).replaceAll('<', '\\u003c')};
const key=${JSON.stringify(`revision:${folder}/${dateRef}/${d.slug}`)};
let first={};try{first=JSON.parse(localStorage.getItem(key))||{};}catch{}
function refresh(){
 const ids=Object.keys(first).filter(i=>items[i] && items[i].prompt===first[i].prompt && items[i].type!=='recall');
 document.querySelector('#score').textContent='First try: '+ids.filter(i=>first[i].right).length+' of '+ids.length;
 document.querySelector('textarea').value=JSON.stringify(ids.filter(i=>!first[i].right).map(i=>({prompt:items[i].prompt,pdf:items[i].pdf,source:items[i].source})),null,2);
}
for(const group of document.querySelectorAll('fieldset')){
 const i=group.dataset.item,q=items[i];group.onclick=e=>{
 if(!e.target.matches('button'))return;
 const right=Number(e.target.dataset.answer)===q.answer;
 if(first[i]?.prompt!==q.prompt){first[i]={prompt:q.prompt,right};try{localStorage.setItem(key,JSON.stringify(first));}catch{}}
 group.querySelector('p').textContent=${d.items.some(q => q.type !== 'recall' && text(q.why)) ? "q.why?(right?'Correct. ':'Not quite. ')+q.why:(right?'Correct.':'Check the source page and try again.')" : "right?'Correct.':'Check the source page and try again.'"};
 refresh();
 };
}
document.querySelector('#read').onclick=()=>{
 const synth=window.speechSynthesis, lang=${JSON.stringify(d.lang)};
 const voice=synth?.getVoices().find(v=>v.localService && v.lang.split('-')[0]===lang);
 if(!voice){document.querySelector('#speech').textContent='No offline voice is available for this language.';return;}
 synth.cancel();
 const message=new SpeechSynthesisUtterance(Array.from(document.querySelectorAll('h1, summary, legend')).map(e=>e.textContent).join('. '));
 message.lang=lang;message.voice=voice;synth.speak(message);
};
document.querySelector('#stop').onclick=()=>window.speechSynthesis?.cancel();
refresh();${nightScript}${readings.length ? `\nfor (const link of document.querySelectorAll('.reading-cite')) link.addEventListener('click',()=>{const panel=document.getElementById(link.hash.slice(1));if(panel)panel.open=true;});` : ''}
</script></html>\n`;

if (!isAudit) writeOutput(out, html);
console.log(path.relative(root, out));
