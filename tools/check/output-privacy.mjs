#!/usr/bin/env node
// Output-only privacy gate: checks learner-facing HTML packs, templates, and index.html
// so sheets shared with classmates stay free of student names, school names, and class codes.
// Intentionally excludes Toddle inputs (updates.json, sources/, <subject>/toddle/, latest-summary.md, sync.py).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
process.chdir(root);

const rawTerms = process.env.OUTPUT_PRIVACY_TERMS || process.env.TODDLE_REDACT_TERMS || '';
const secretTerms = rawTerms
  .split(',')
  .map(t => t.trim())
  .filter(Boolean);

const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
const termPatterns = secretTerms.map(t => {
  const suffix = t.includes('.') ? '' : 's?';
  return new RegExp(`\\b${escRe(t)}${suffix}\\b`, 'i');
});
const jwtRe = /eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/;
const classCodeRe = /\b(?:primary|prim|grade)\s*[1-9]\s*[a-h]\b/i;

const tracked = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], {
  encoding: 'utf8',
  maxBuffer: 32 * 1024 * 1024,
})
  .split('\0')
  .filter(p => p && fs.existsSync(p));

const outputFiles = tracked.filter(p => {
  if (p === 'index.html' || p === 'tools/grammar-blocks/template.html') return true;
  if (/^grade-[56]\/.*\.html$/.test(p)) return true;
  if (/^grade-[56]\/[^/]+\/packs\/.*\.js$/.test(p)) return true;
  if (/^app\/(activities|lessons)\/.*\.(html|js|json)$/.test(p)) return true;
  return false;
});

const findings = [];
for (const file of outputFiles) {
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const pat of termPatterns) {
      if (pat.test(line)) {
        findings.push(`${file}:${i + 1}: personal/school identifier in learner output`);
        break;
      }
    }
    if (jwtRe.test(line)) {
      findings.push(`${file}:${i + 1}: JWT token in learner output`);
    }
    if (classCodeRe.test(line)) {
      findings.push(`${file}:${i + 1}: class section code in learner output`);
    }
  }
}

if (findings.length) {
  console.error(`Output privacy check failed (${findings.length} finding(s)):`);
  for (const f of findings.slice(0, 40)) console.error('  ' + f);
  if (findings.length > 40) console.error(`  ... and ${findings.length - 40} more`);
  process.exit(1);
}

console.log(
  `Output privacy check passed (${outputFiles.length} learner output/template files scanned, ${secretTerms.length} secret term(s) + generic patterns, 0 leaks).`
);
