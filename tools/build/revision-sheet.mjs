#!/usr/bin/env node
// Builds one offline revision sheet: node tools/build/revision-sheet.mjs <content.json> <out.html>
// Runs the checker first and writes nothing if it fails.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const [contentFile, outFile] = process.argv.slice(2);
if (!contentFile || !outFile) { console.error('usage: node tools/build/revision-sheet.mjs <content.json> <out.html>'); process.exit(2); }

try {
  execFileSync(process.execPath, [path.join(root, 'tools/check/revision-sheet.mjs'), contentFile], { stdio: 'inherit' });
} catch {
  console.error('build stopped: fix the check errors first.');
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(contentFile, 'utf8'));
// Learner pages keep the book and page labels only. Repo file paths (which carry the school's
// code in file names) stay in the source JSON and provenance notes, not in the published HTML.
const publicData = JSON.parse(JSON.stringify(data), (key, value) => (key === 'file' ? undefined : value));
if (Array.isArray(publicData.meta.sources)) {
  publicData.meta.sources = publicData.meta.sources.map((s) => s.replace(/:\s*grade-[56]\/.*$/, ''));
}
const template = fs.readFileSync(path.join(here, 'revision-sheet.template.html'), 'utf8');
const json = JSON.stringify(publicData).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
const titleText = data.meta.title.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const html = template.split('__SHEET_TITLE__').join(titleText).split('__SHEET_JSON__').join(json);
fs.mkdirSync(path.dirname(path.resolve(root, outFile)), { recursive: true });
fs.writeFileSync(path.resolve(root, outFile), html);
console.log(`wrote ${outFile} (${Buffer.byteLength(html)} bytes)`);
