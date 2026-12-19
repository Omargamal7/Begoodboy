// Run the real index and Pages staging commands against a tiny mixed-layout Git checkout.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const adjacentSource = 'grade-5/science/sources/ministry/Book One.PDF';
const adjacentText = adjacentSource + '.md';
const legacySource = 'grade-6/science/sources/ministry/old.pdf';
const legacyText = 'docs/text/grade-6/science/ministry/old.pdf.md';
const authoredSource = 'grade-5/science/sources/ministry/teacher-notes.md';
const orphanSidecar = 'grade-5/science/sources/ministry/old-scan.jpg.md';
const flatSource = 'grade-5/science/B01-flat book.pdf';
const flatText = flatSource + '.md';
const flatHtmlSource = 'grade-5/science/R01-school-sheet.html';

test('mixed source transcripts remain attached to original catalog rows and out of Pages', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'begoodboy-source-layout-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const write = (name, contents) => {
    const dest = path.join(root, name);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, typeof contents === 'string' ? contents : JSON.stringify(contents));
  };
  const read = name => fs.readFileSync(path.join(root, name), 'utf8');
  const json = name => JSON.parse(read(name));
  const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: root, encoding: 'utf8' });
  for (const file of ['tools/index/build-indexes.mjs', 'tools/build/stage-pages.mjs']) {
    write(file, fs.readFileSync(new URL('../../' + file, import.meta.url), 'utf8'));
  }
  for (const file of [adjacentSource, adjacentText, legacySource, legacyText, authoredSource, orphanSidecar, flatSource, flatText, flatHtmlSource]) {
    write(file, file === adjacentText ? 'Science notice\nWeek 1\n' : 'fixture\n');
  }
  const entry = textPath => ({ textPath, quality: 'ok', pageMap: null });
  write('docs/text/manifest.json', {
    [adjacentSource]: entry(adjacentText),
    [legacySource]: entry(legacyText),
    [flatSource]: entry(flatText),
  });
  const assessment = {
    date: '2026-12-20', subject: 'science', noticeTextRef: adjacentText,
    noticeLineRange: [2, 2], noticeRowLabels: ['Week 1'],
  };
  write('docs/indexes/overrides.json', { 'grade-5': [assessment], 'grade-6': [] });
  for (const [grade, sourcePath] of [['grade-5', adjacentSource], ['grade-6', legacySource]]) {
    write(`${grade}/updates.json`, {
      syncedAt: '2026-12-18T10:00:00Z',
      announcements: [],
      courses: [{ title: 'Science', items: [{
        id: '1', title: 'Course book', type: 'OCR', sourcePath, createdAt: '2026-12-18T10:00:00Z',
      }] }],
    });
  }
  write('README.md', '<!-- AUTO:NOW -->\n<!-- END AUTO:NOW -->\n');
  const page = 'grade-5/science/packs/pack.html';
  write('index.html', `<a href="${page}">Pack</a>`);
  const originalPage = '<a href="../sources/ministry/Book%20One.PDF#page=1">Source</a>' +
    '<a href="../sources/ministry/Book%20One.PDF.md#pdf-page-1">Transcript</a>' +
    '<a href="../B01-flat%20book.pdf#page=2">Flat</a>';
  write(page, originalPage);

  run('git', 'init', '--quiet');
  run('git', 'add', '.');
  run('git', '-c', 'user.name=Fixture', '-c', 'user.email=fixture@invalid', 'commit', '--quiet', '-m', 'Fixture');

  // This matches the CI content checkout: source PDFs are absent but Markdown is materialized.
  run('git', 'sparse-checkout', 'set', '--no-cone', '/*',
    '!/grade-5/*/sources/**/*.[pP][dD][fF]', '!/grade-6/*/sources/**/*.[pP][dD][fF]',
    '!/grade-[56]/*/[BMAWR][0-9][0-9]*-*.[pP][dD][fF]');
  assert.equal(fs.existsSync(path.join(root, adjacentSource)), false);
  assert.equal(fs.existsSync(path.join(root, flatSource)), false);
  assert.equal(fs.existsSync(path.join(root, flatText)), true);
  const build = (...args) => run(process.execPath, 'tools/index/build-indexes.mjs', '--date', '2026-12-19', ...args);
  build();
  build('--check');
  assert.deepEqual(json('docs/indexes/sources.json'), [
    { source: flatSource, ...entry(flatText) },
    { source: flatHtmlSource },
    { source: adjacentSource, ...entry(adjacentText) },
    { source: authoredSource },
    { source: legacySource, ...entry(legacyText) },
  ]);
  const now = json('docs/indexes/now.json');
  assert.equal(now.grades['grade-5'].recentCourseNotes[0].docTextPath, adjacentText);
  assert.equal(now.grades['grade-6'].recentCourseNotes[0].docTextPath, legacyText);
  assert.equal(now.grades['grade-5'].upcomingAssessments[0].noticeTextRef, adjacentText);
  assert.deepEqual(json('docs/indexes/catalog.json').learnerPages, [page]);

  // Also run with source artifacts present to prove staging itself excludes them.
  run('git', 'sparse-checkout', 'disable');
  run(process.execPath, 'tools/build/stage-pages.mjs', '--out', '.staged');
  for (const file of [adjacentSource, adjacentText, legacySource, legacyText, authoredSource, orphanSidecar, flatSource, flatText, flatHtmlSource]) {
    assert.equal(fs.existsSync(path.join(root, '.staged', file)), false, file);
  }
  assert.equal(read(page), originalPage);
  const stagedPage = read('.staged/' + page);
  assert.match(stagedPage, /https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/main\/grade-5\/science\/sources\/ministry\/Book%20One\.PDF#page=1/);
  assert.match(stagedPage, /https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/main\/grade-5\/science\/sources\/ministry\/Book%20One\.PDF\.md#pdf-page-1/);
  assert.match(stagedPage, /https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/main\/grade-5\/science\/B01-flat%20book\.pdf#page=2/);
});
