#!/usr/bin/env node
// Scaffold a docs/indexes/overrides.json skeleton from a pendingAssessmentNotices entry
// (or any announcement ID in grade-{5,6}/updates.json).
// Usage: node tools/index/scaffold-exam.mjs <grade-5|grade-6> <noticeId> [--date YYYY-MM-DD] [--subject <slug>] [--end-date YYYY-MM-DD] [--write]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
process.chdir(root);

const args = process.argv.slice(2);
const positional = [];
const flags = {};
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--write') flags.write = true;
  else if (args[i].startsWith('--') && i + 1 < args.length) flags[args[i].slice(2)] = args[++i];
  else positional.push(args[i]);
}

const [grade, noticeId] = positional;
if (!/^grade-[56]$/.test(grade || '') || !noticeId) {
  console.error('Usage: node tools/index/scaffold-exam.mjs <grade-5|grade-6> <noticeId> [--date YYYY-MM-DD] [--subject <slug>] [--end-date YYYY-MM-DD] [--write]');
  process.exit(2);
}

const now = JSON.parse(fs.readFileSync('docs/indexes/now.json', 'utf8'));
const feedPath = `${grade}/updates.json`;
const feed = JSON.parse(fs.readFileSync(feedPath, 'utf8'));
const pending = (now.grades?.[grade]?.pendingAssessmentNotices || []).find(n => String(n.noticeId) === String(noticeId));
const ann = (feed.announcements || []).find(a => String(a.id) === String(noticeId));

if (!pending && !ann) {
  console.error(`Notice ${noticeId} not found in now.json pendingAssessmentNotices or ${feedPath}`);
  process.exit(1);
}

const title = ann?.title || pending?.title || '';
const desc = ann?.description || pending?.scopeSummary || '';
const inferredDate = flags.date || desc.match(/\b(20\d\d-\d{2}-\d{2})\b/)?.[1] || (ann?.publishedAt || '').slice(0, 10) || now.asOf;
const inferredSubject = flags.subject || (ann?.subject && ann.subject !== 'general' ? ann.subject : 'general');

if (!/^\d{4}-\d{2}-\d{2}$/.test(inferredDate)) {
  console.error(`Invalid --date: ${inferredDate}`);
  process.exit(2);
}

const skeleton = {
  date: inferredDate,
  ...(flags['end-date'] ? { endDate: flags['end-date'] } : {}),
  subject: inferredSubject,
  scheduleRef: feedPath,
  noticeRef: feedPath,
  scopeSummary: `${title}${desc ? ' — ' + desc : ''}`.trim(),
  needsVerification: true,
  noticeId: String(noticeId),
};

if (!flags.write) {
  console.log(JSON.stringify(skeleton, null, 2));
  console.error('\nDry run only. Pass --write to append this entry to docs/indexes/overrides.json.');
  process.exit(0);
}

const overridesPath = 'docs/indexes/overrides.json';
const overrides = JSON.parse(fs.readFileSync(overridesPath, 'utf8'));
const list = overrides[grade] || (overrides[grade] = []);
if (list.some(x => x.date === skeleton.date && x.subject === skeleton.subject)) {
  console.error(`Entry for ${grade} ${skeleton.date} ${skeleton.subject} already exists in ${overridesPath}`);
  process.exit(1);
}
list.push(skeleton);
list.sort((a, b) => a.date.localeCompare(b.date) || a.subject.localeCompare(b.subject));
fs.writeFileSync(overridesPath, JSON.stringify(overrides, null, 2) + '\n');
console.log(`Appended ${grade} ${skeleton.date} ${skeleton.subject} to ${overridesPath}. Run 'node tools/index/build-indexes.mjs' next.`);
