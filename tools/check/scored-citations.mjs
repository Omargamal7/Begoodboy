#!/usr/bin/env node
// Check that every scored item (single-correct MCQ or True/False) cites a source and a page,
// per AGENTS.md rule 3: "Every fact and scored item must cite source, page, and verifiedBy."
//
// Covers the two places scored items are stored as data:
//   1. tools/source/revision/*.json  (study packs, revision sheets, question banks)
//   2. app/lessons/**/*.js           (engine lessons, loaded in a sandbox like tools/build/science.js)
// An item counts as cited when it carries a page number and a source path, either on the item,
// on the fact it links to (engine lessons), or, for the source path only, on its file or lesson.
// Unscored items (recall, think, Q.open with answer: null) are skipped.
//
// Items that were already uncited when this check was added are listed in
// tools/check/scored-citations-baseline.json. They are reported, not failed, so CI stays green
// while the old pages are fixed. Any NEW uncited scored item fails.
//
//   node tools/check/scored-citations.mjs                    report; exit 1 only on new uncited items
//   node tools/check/scored-citations.mjs --strict           exit 1 on any uncited item
//   node tools/check/scored-citations.mjs --list             also print every uncited item
//   node tools/check/scored-citations.mjs --update-baseline  rewrite the baseline (after fixing pages)
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASELINE = path.join(root, 'tools/check/scored-citations-baseline.json');
const args = new Set(process.argv.slice(2));

const isNum = (v) => Number.isInteger(v) && v > 0;
const isText = (v) => typeof v === 'string' && v.trim().length > 0;
const hash = (s) => crypto.createHash('sha1').update(String(s ?? '')).digest('hex').slice(0, 10);
const isScored = (o) => o && typeof o === 'object' && (o.type === 'mcq' || o.type === 'tf') &&
  o.answer !== null && o.answer !== undefined && o.scored !== false;

const items = []; // { file, where, prompt, page, source }

// ---------- 1. tools/source/revision/*.json ----------
const revDir = path.join(root, 'tools/source/revision');
for (const name of fs.readdirSync(revDir).filter((f) => f.endsWith('.json')).sort()) {
  const file = `tools/source/revision/${name}`;
  const D = JSON.parse(fs.readFileSync(path.join(revDir, name), 'utf8'));
  const citeOk = (cite) => Array.isArray(cite) && cite.length > 0 &&
    cite.every((c) => c && isText(c.file) && (isNum(c.pdf) || isNum(c.printed)));
  if (D.meta && Array.isArray(D.parts)) { // revision sheet
    D.parts.forEach((p, i) => (p.items || []).forEach((it, k) => {
      if (!isScored(it)) return;
      const ok = citeOk(it.cite);
      items.push({ file, where: `part ${i + 1} item ${k + 1}`, prompt: it.stem, page: ok, source: ok });
    }));
  } else if (D.meta && Array.isArray(D.items)) { // question bank
    D.items.forEach((it, k) => {
      if (!isScored(it)) return;
      const ok = citeOk(it.cite);
      items.push({ file, where: `item ${k + 1}`, prompt: it.stem, page: ok, source: ok });
    });
  } else { // study pack: per-item pdf/printed, source from sourceKey or top-level source
    const sources = { ...(D.sources || {}) };
    if (isText(D.source)) sources.default ??= D.source;
    (D.items || []).forEach((it, k) => {
      if (!isScored(it)) return;
      const src = sources[it.sourceKey || 'default'] ?? Object.values(sources)[0];
      items.push({ file, where: `item ${k + 1}`, prompt: it.prompt ?? it.en ?? it.ar,
        page: isNum(it.pdf) || isNum(it.printed), source: isText(src) });
    });
  }
}

// ---------- 2. app/lessons/**/*.js (engine lessons) ----------
const ctx = { window: {} };
ctx.window.window = ctx.window;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'app/engine/common.js'), 'utf8'), ctx);
ctx.Q = ctx.window.Q; ctx.grade5 = ctx.window.grade5; ctx.grade6 = ctx.window.grade6;
const lessonFiles = fs.readdirSync(path.join(root, 'app/lessons'), { recursive: true })
  .filter((f) => f.endsWith('.js')).sort();
const fileOf = {};
for (const f of lessonFiles) {
  const before = new Set(Object.keys(ctx.window.LESSONS));
  vm.runInContext(fs.readFileSync(path.join(root, 'app/lessons', f), 'utf8'), ctx, { filename: f });
  for (const id of Object.keys(ctx.window.LESSONS)) if (!before.has(id)) fileOf[id] = `app/lessons/${f}`;
}
const pageOn = (o) => !!o && (isNum(o.page) || isNum(o.pdf) || isNum(o.printed) ||
  (Array.isArray(o.sourcePages) && o.sourcePages.some(isNum)) ||
  (o.source && typeof o.source === 'object' && (isNum(o.source.page) || isNum(o.source.pdf) || isNum(o.source.printed))));
const pathOn = (o) => !!o && (isText(o.file) || (isText(o.source) && /\.(pdf|jpe?g|png|webp)$/i.test(o.source)) ||
  (o.source && typeof o.source === 'object' && (isText(o.source.file) || isText(o.source.path))));
for (const [id, L] of Object.entries(ctx.window.LESSONS)) {
  const facts = new Map((L.facts || []).map((f) => [f.id, f]));
  const lessonPath = pathOn(L) || (L.source && typeof L.source === 'object' && (isText(L.source.url) || isText(L.source.file))) ||
    (Array.isArray(L.references) && L.references.some((r) => isText(r.src) || isText(r.file)));
  const seen = new Set();
  (function walk(o, trail) {
    if (!o || typeof o !== 'object' || seen.has(o)) return;
    seen.add(o);
    if (isScored(o)) {
      const fact = facts.get(o.fact);
      items.push({ file: fileOf[id], where: `${id} ${trail}`, prompt: `${id}|${o.stem}`,
        page: pageOn(o) || pageOn(fact), source: pathOn(o) || pathOn(fact) || lessonPath });
      return;
    }
    for (const [k, v] of Object.entries(o)) walk(v, trail ? `${trail}.${k}` : k);
  })(L.sittings, 'sittings');
}

// ---------- report ----------
const counts = new Map();
const uncited = [];
for (const it of items) {
  const n = (counts.get(it.file + it.prompt) ?? 0) + 1;
  counts.set(it.file + it.prompt, n);
  it.key = `${it.file}#${hash(it.prompt)}${n > 1 ? `-${n}` : ''}`;
  if (!it.page || !it.source) uncited.push(it);
}
const reason = (it) => [!it.source && 'source path', !it.page && 'page'].filter(Boolean).join(' and ');

if (args.has('--update-baseline')) {
  fs.writeFileSync(BASELINE, JSON.stringify({
    note: 'Scored items that had no source path or page when tools/check/scored-citations.mjs was added. Remove entries as pages are fixed; do not add new ones.',
    items: uncited.map((it) => it.key).sort(),
  }, null, 2) + '\n');
  console.log(`Baseline written: ${uncited.length} uncited scored items.`);
  process.exit(0);
}

const baseline = new Set(fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')).items : []);
const fresh = uncited.filter((it) => !baseline.has(it.key));
const byFile = new Map();
for (const it of uncited) byFile.set(it.file, (byFile.get(it.file) ?? 0) + 1);

console.log(`Scored-item citations: ${items.length} scored items in ${new Set(items.map((i) => i.file)).size} files; ` +
  `${items.length - uncited.length} cited, ${uncited.length} missing a source path or page ` +
  `(${uncited.length - fresh.length} known in baseline, ${fresh.length} new).`);
if (args.has('--list') || args.has('--strict')) {
  for (const [f, n] of [...byFile].sort()) console.log(`  ${f}: ${n} uncited`);
  if (args.has('--list')) for (const it of uncited) console.log(`    ${it.file} ${it.where}: no ${reason(it)}`);
}
for (const it of fresh) console.error(`NEW uncited scored item: ${it.file} ${it.where}: no ${reason(it)}`);
process.exitCode = (fresh.length || (args.has('--strict') && uncited.length)) ? 1 : 0;
