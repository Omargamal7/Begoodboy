#!/usr/bin/env node
// Check a science question bank (tools/source/revision/grade-N-science-question-bank.json).
// Same item rules as tools/check/revision-sheet.mjs, plus: every item cites the question page and
// the lesson page that states the answer, keeps a short evidence phrase, and links back to a lesson
// part of the revision sheet named in meta.sheet.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const file = process.argv[2];
if (!file) { console.error('usage: node tools/check/question-bank.mjs <bank.json>'); process.exit(2); }
const D = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
const problems = [];
const fail = (m) => problems.push(m);

const ABS = /\b(not|no|never|always|all|none|every|only|cannot|without)\b/i;
const NOTX = /\b(not|except)\b/i;
const ALLNONE = /\b(all|none) of the above\b/i;
const manifestPath = path.join(root, 'docs/text/manifest.json');
const textManifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
const skipWorktree = new Set(
  execFileSync('git', ['ls-files', '-v', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
    .split('\0').filter((line) => line.startsWith('S ')).map((line) => line.slice(2))
);
const fileExists = (rel) => fs.existsSync(path.join(root, rel)) || skipWorktree.has(rel);
const pages = {};
const pageCount = (f) => {
  if (pages[f] !== undefined) return pages[f];
  const manifestPages = textManifest[f]?.pages?.length;
  if (Number.isInteger(manifestPages) && manifestPages > 0) {
    return (pages[f] = manifestPages);
  }
  try {
    return (pages[f] = Number(/Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', [path.join(root, f)]).toString())[1]));
  } catch {
    throw new Error(`Missing page count for ${f} in docs/text/manifest.json (and pdfinfo unavailable)`);
  }
};

const m = D.meta || {};
if (!m.grade || !m.subject || !m.title || !m.sheet) fail('meta: grade, subject, title and sheet required');
const sheetPath = path.join(root, m.sheet || '');
const sheet = fs.existsSync(sheetPath) ? JSON.parse(fs.readFileSync(sheetPath, 'utf8')) : null;
if (!sheet) fail(`meta.sheet not found: ${m.sheet}`);
const lessonParts = (sheet?.parts || []).filter((p) => p.practice !== true);
const sheetStems = new Set((sheet?.parts || []).flatMap((p) => p.items).map((i) => i.stem.toLowerCase().replace(/\s+/g, ' ').trim()));

const ids = new Set();
const stems = new Set();
const pos = [0, 0, 0];
for (const it of D.items || []) {
  const I = `item ${it.id}`;
  if (!/^[a-z0-9-]+$/.test(it.id || '') || ids.has(it.id)) fail(`${I}: id missing, malformed or repeated`);
  ids.add(it.id);
  if (!['mcq', 'tf'].includes(it.type)) fail(`${I}: type must be mcq or tf`);
  const key = (it.stem || '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (!key) fail(`${I}: stem missing`);
  if (stems.has(key) || sheetStems.has(key)) fail(`${I}: stem repeats another item`);
  stems.add(key);
  if (!it.reason) fail(`${I}: reason missing`);
  if (!it.evidence || it.evidence.split(/\s+/).length > 15) fail(`${I}: evidence (at most 15 words from the answer page) required`);
  if (!it.convertedFrom) fail(`${I}: convertedFrom required`);
  if (!['school key', 'stated on lesson page'].includes(it.keyStatus)) fail(`${I}: keyStatus must be "school key" or "stated on lesson page"`);
  const home = lessonParts.find((p) => p.id === it.back?.part);
  if (!home || !Number.isInteger(it.back.section) || it.back.section < 0 || it.back.section >= home.sections.length) fail(`${I}: back must name a lesson part and section of the sheet`);
  if (!Array.isArray(it.cite) || it.cite.length < 2) fail(`${I}: needs the question page and the answer page`);
  for (const c of it.cite || []) {
    if (!c.book || !c.file || !c.printed || c.verifiedBy !== 'image' || !Number.isInteger(c.pdf) || !Number.isInteger(c.offset)) { fail(`${I}: cite needs book, file, pdf, printed, offset and verifiedBy image`); continue; }
    if (!fileExists(c.file)) { fail(`${I}: cite file not found ${c.file}`); continue; }
    if (c.pdf < 1 || c.pdf > pageCount(c.file)) fail(`${I}: cite pdf ${c.pdf} out of range`);
    if (String(c.pdf + c.offset) !== String(c.printed)) fail(`${I}: printed ${c.printed} is not pdf ${c.pdf} + offset ${c.offset}`);
  }
  if (!Array.isArray(it.options) || !Number.isInteger(it.answer) || it.answer < 0 || it.answer >= it.options.length) { fail(`${I}: options or answer invalid`); continue; }
  pos[it.answer]++;
  if (it.type === 'mcq') {
    if (it.options.length !== 3) fail(`${I}: multiple choice needs 3 options`);
    if (new Set(it.options.map((o) => o.toLowerCase())).size !== it.options.length) fail(`${I}: repeated option`);
    if (NOTX.test(it.stem)) fail(`${I}: stem uses NOT or EXCEPT`);
    if (it.options.some((o) => ALLNONE.test(o))) fail(`${I}: all/none of the above`);
    const L = it.options.map((o) => o.length);
    if (Math.max(...L) > 3 * Math.min(...L)) fail(`${I}: option lengths differ too much`);
    const c = L[it.answer], others = L.filter((_, k) => k !== it.answer), avg = others.reduce((a, b) => a + b, 0) / others.length;
    if (c > 1.8 * avg && c - avg > 25) fail(`${I}: right option is a length clue`);
  } else {
    if (JSON.stringify(it.options) !== '["True","False"]') fail(`${I}: True/False options must be exactly True, False`);
    if (ABS.test(it.stem)) fail(`${I}: True/False stem has an absolute or negative word`);
    if ((it.stem.match(/[.!?](\s|$)/g) || []).length !== 1) fail(`${I}: True/False stem must be one sentence`);
  }
}
const n = (D.items || []).length;
if (!n) fail('items: none');
const top = Math.max(...pos);
if (n >= 10 && top / n > 0.6) fail(`answer positions unbalanced: ${pos.join('/')}`);
if (problems.length) { console.error(problems.join('\n')); console.error(`question bank check failed: ${problems.length} problem(s)`); process.exit(1); }
console.log(`question bank check passed: ${n} items, answer positions ${pos.join('/')}`);
