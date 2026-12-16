#!/usr/bin/env node
// Checks a revision-sheet content file (tools/source/revision/*.json) before it is built.
// Rules: scored items are multiple choice or True/False only, one correct answer,
// every paragraph, list, figure and item cites a real repository PDF page whose printed
// number matches the offset in meta.pageOffset, and Grade 6 wording rules apply.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const file = process.argv[2];
if (!file) { console.error('usage: node tools/check/revision-sheet.mjs <content.json>'); process.exit(2); }

const D = JSON.parse(fs.readFileSync(file, 'utf8'));
const errors = [];
const fail = (m) => errors.push(m);
const manifestPath = path.join(root, 'docs/text/manifest.json');
const textManifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
const skipWorktree = new Set(
  execFileSync('git', ['ls-files', '-v', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
    .split('\0').filter((line) => line.startsWith('S ')).map((line) => line.slice(2))
);
const fileExists = (rel) => fs.existsSync(path.join(root, rel)) || skipWorktree.has(rel);
const pageCounts = new Map();
const pagesOf = (rel) => {
  if (!pageCounts.has(rel)) {
    const manifestPages = textManifest[rel]?.pages?.length;
    if (Number.isInteger(manifestPages) && manifestPages > 0) {
      pageCounts.set(rel, manifestPages);
    } else {
      try {
        const out = execFileSync('pdfinfo', [path.join(root, rel)], { encoding: 'utf8' });
        pageCounts.set(rel, parseInt(out.match(/^Pages:\s+(\d+)/m)[1], 10));
      } catch {
        throw new Error(`Missing page count for ${rel} in docs/text/manifest.json (and pdfinfo unavailable)`);
      }
    }
  }
  return pageCounts.get(rel);
};
const sentenceCount = (t) => t.split(/(?<=[.!?])\s+/).filter(Boolean).length;
const ABSOLUTE_OR_NEGATIVE = /\b(not|no|never|always|all|none|every|only|cannot|without)\b/i;
const ALL_NONE = /\b(all|none) of the above\b/i;
const NOT_EXCEPT_STEM = /\b(not|except)\b/i;
const BOLD_CAPS = /\*\*(NOT|EXCEPT)\*\*/;
const BLOCK_TYPES = new Set(['p', 'list', 'callout', 'figure']);
const ITEM_TYPES = new Set(['mcq', 'tf', 'think']);
const isGrade6 = String(D.meta.grade) === '6';

function checkCite(c, where) {
  if (!c || typeof c !== 'object') { fail(`${where}: missing cite`); return; }
  if (!c.book || !c.file || !c.printed || c.pdf === undefined) { fail(`${where}: cite needs book, file, pdf, printed`); return; }
  if (c.verifiedBy !== 'image') fail(`${where}: verifiedBy must be "image"`);
  if (!fileExists(c.file)) { fail(`${where}: file not found ${c.file}`); return; }
  const pdf = Number(c.pdf);
  if (!Number.isInteger(pdf) || pdf < 1 || pdf > pagesOf(c.file)) { fail(`${where}: PDF page ${c.pdf} outside ${c.file}`); return; }
  // A cite may carry its own offset when its file (or a section of the binder) is numbered differently.
  const offset = Number(c.offset ?? D.meta.pageOffset ?? 0);
  if (String(pdf + offset) !== String(c.printed)) fail(`${where}: printed ${c.printed} does not match PDF ${pdf} with offset ${offset}`);
}

if (!['5', '6'].includes(String(D.meta.grade))) fail('meta.grade must be "5" or "6"');
for (const k of ['kicker', 'title', 'storageKey', 'testDate', 'testSession', 'testLine', 'scopeSummary']) {
  if (!D.meta[k]) fail(`meta.${k} missing`);
}
if (!Array.isArray(D.meta.howTo) || !D.meta.howTo.length) fail('meta.howTo missing');
if (!Array.isArray(D.meta.sources) || !D.meta.sources.length) fail('meta.sources missing');
if (D.meta.optionsPerMcq !== 3) fail('meta.optionsPerMcq must be 3 (guide default; school count not confirmed)');

for (const t of D.meta.tabs || []) {
  if (!t.label || t.label.length > 10) fail(`meta.tabs: label required, at most 10 characters (${t.label})`);
  if (!t.name) fail(`meta.tabs ${t.label}: name required`);
  if (!Array.isArray(t.parts) || !t.parts.length) fail(`meta.tabs ${t.label}: parts required`);
  for (const id of t.parts || []) if (!(D.parts || []).some((p) => p.id === id && p.practice !== true)) fail(`meta.tabs ${t.label}: no lesson part ${id}`);
}
const ids = new Set();
const stems = new Set();
const answerIndex = [];
let scored = 0, thinking = 0;

if (!Array.isArray(D.parts) || D.parts.length < 4) fail('need at least 4 parts');
(D.parts || []).forEach((p, pi) => {
  const P = `part ${pi + 1} (${p.id})`;
  if (!p.id || !p.title || !p.lessonLabel) fail(`${P}: id, title and lessonLabel required`);
  const practice = p.practice === true; // homework practice part: no ideas of its own, each item points back to a lesson
  if (practice && !p.intro) fail(`${P}: practice part needs an intro`);
  if (!practice && (!Array.isArray(p.words) || !p.words.length)) fail(`${P}: words to know required`);
  (p.words || []).forEach((w) => {
    if (!w.term || !w.meaning) fail(`${P}: word entry needs term and meaning`);
    checkCite(w.cite, `${P} word "${w.term}"`);
  });
  if (practice) p.sections = p.sections || [];
  else if (!Array.isArray(p.sections) || !p.sections.length) fail(`${P}: sections required`);
  let figures = 0;
  (p.sections || []).forEach((s, si) => {
    const S = `${P} section ${si + 1}`;
    if (!s.heading) fail(`${S}: heading required`);
    if (!Array.isArray(s.blocks) || !s.blocks.length) fail(`${S}: blocks required`);
    (s.blocks || []).forEach((b, bi) => {
      const B = `${S} block ${bi + 1}`;
      if (!BLOCK_TYPES.has(b.type)) { fail(`${B}: unknown type ${b.type}`); return; }
      if (b.type === 'p' || b.type === 'callout') {
        if (!b.text) fail(`${B}: text required`);
        if (isGrade6 && sentenceCount(b.text || '') > 3) fail(`${B}: more than three sentences (grade 6 rule)`);
      }
      if (b.type === 'list') {
        if (!Array.isArray(b.items) || !b.items.length) fail(`${B}: items required`);
        (b.items || []).forEach((t) => { if (isGrade6 && sentenceCount(t) > 3) fail(`${B}: list item too long`); });
      }
      if (b.type === 'callout' && !b.label) fail(`${B}: label required`);
      if (b.type === 'figure') {
        figures++;
        if (!['stack', 'cards'].includes(b.kind)) fail(`${B}: kind must be stack or cards`);
        if (!b.alt || b.alt.length < 20) fail(`${B}: alt text must describe the picture`);
        if (!b.caption) fail(`${B}: caption required`);
        if (!Array.isArray(b.nodes) || b.nodes.length < 2 || b.nodes.length > 6) fail(`${B}: 2 to 6 nodes`);
        (b.nodes || []).forEach((n) => {
          if (!n.label || n.label.length > 36) fail(`${B}: label must be present and at most 36 characters (${n.label})`);
          if (n.text && n.text.length > 52) fail(`${B}: text longer than 52 characters (${n.text})`);
        });
        checkCite(b.cite, B);
      }
      if (b.type === 'p' || b.type === 'list' || b.type === 'callout') checkCite(b.cite, B);
    });
  });
  if (!practice && figures < 1) fail(`${P}: needs at least one picture next to a key idea`);
  if (!Array.isArray(p.items) || p.items.length < 4) fail(`${P}: at least 4 items`);
  (p.items || []).forEach((it, k) => {
    const I = `${P} item ${k + 1} (${it.id})`;
    if (!it.id || ids.has(it.id)) fail(`${I}: id missing or duplicated`);
    ids.add(it.id);
    if (!ITEM_TYPES.has(it.type)) { fail(`${I}: type must be mcq, tf or think`); return; }
    if (!it.stem || typeof it.stem !== 'string') { fail(`${I}: stem required`); return; }
    const key = it.stem.toLowerCase().replace(/\s+/g, ' ').trim();
    if (stems.has(key)) fail(`${I}: duplicate stem`);
    stems.add(key);
    if (practice) {
      const home = (D.parts || []).find((q) => q.id === it.back?.part && q.practice !== true);
      if (!home || !Number.isInteger(it.back.section) || it.back.section < 0 || it.back.section >= home.sections.length) fail(`${I}: back must name a lesson part and a valid section`);
    } else if (!Number.isInteger(it.section) || it.section < 0 || it.section >= p.sections.length) fail(`${I}: section index invalid`);
    if (!Array.isArray(it.cite) || !it.cite.length) fail(`${I}: cite required`);
    (it.cite || []).forEach((c) => checkCite(c, I));

    if (it.type === 'think') {
      thinking++;
      if (it.scored !== false) fail(`${I}: thinking items must have scored: false`);
      if (it.answer !== undefined || it.options !== undefined) fail(`${I}: thinking items must not carry an answer key or options`);
      if (!it.modelAnswer) fail(`${I}: modelAnswer required`);
      return;
    }
    scored++;
    if (it.scored === false) fail(`${I}: scored items must not have scored: false`);
    if (!it.reason) fail(`${I}: reason required (shown after the answer)`);
    if (!Array.isArray(it.options)) { fail(`${I}: options required`); return; }
    if (it.type === 'mcq') {
      if (it.options.length !== D.meta.optionsPerMcq) fail(`${I}: MCQ must have ${D.meta.optionsPerMcq} options`);
      if (new Set(it.options.map((o) => o.toLowerCase())).size !== it.options.length) fail(`${I}: duplicate options`);
      it.options.forEach((o) => { if (ALL_NONE.test(o)) fail(`${I}: "all/none of the above" not allowed`); });
      if (NOT_EXCEPT_STEM.test(it.stem) && !BOLD_CAPS.test(it.stem)) fail(`${I}: stem uses NOT/EXCEPT without bold capitals`);
      const lens = it.options.map((o) => o.length);
      if (Math.max(...lens) > 3 * Math.min(...lens)) fail(`${I}: options differ too much in length`);
      const correctLen = it.options[it.answer]?.length ?? 0;
      const others = it.options.filter((_, k) => k !== it.answer).map((o) => o.length);
      const avgOther = others.length ? others.reduce((a, b) => a + b, 0) / others.length : 0;
      if (others.length && correctLen > 1.8 * avgOther && correctLen - avgOther > 25) fail(`${I}: correct option is a length clue`);
    } else if (it.type === 'tf') {
      if (JSON.stringify(it.options) !== JSON.stringify(['True', 'False'])) fail(`${I}: TF options must be ["True","False"]`);
      if (ABSOLUTE_OR_NEGATIVE.test(it.stem)) fail(`${I}: TF statement has an absolute or negative word`);
      if (sentenceCount(it.stem) !== 1) fail(`${I}: TF statement must be one sentence`);
    }
    if (!Number.isInteger(it.answer) || it.answer < 0 || it.answer >= it.options.length) fail(`${I}: answer index invalid`);
    answerIndex.push(it.answer);
  });
});

if (answerIndex.length >= 6) {
  for (const v of [0, 1, 2]) {
    const share = answerIndex.filter((a) => a === v).length / answerIndex.length;
    if (share > 0.6) fail(`answer position ${v} used for ${Math.round(share * 100)}% of scored items`);
  }
}

if (errors.length) {
  console.error(`revision-sheet check FAILED for ${path.relative(root, file)} (${errors.length} problems)`);
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(`revision-sheet check passed: ${(D.parts || []).length} parts, ${scored} scored MCQ/TF items, ${thinking} unscored thinking items, grade ${D.meta.grade}.`);
