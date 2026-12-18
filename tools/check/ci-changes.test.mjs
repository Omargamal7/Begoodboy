import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { classifyChanges } from './ci-changes.mjs';

test('pack companion assets exercise their grade without triggering unrelated suites', () => {
  const grade5 = classifyChanges(['grade-5/english/packs/images/page-04.webp']);
  assert.deepEqual(grade5.grades, ['grade5']);
  assert.equal(grade5.grade5_mode, 'full');
  const grade6 = classifyChanges(['grade-6/english/assessments/unit/helper.js']);
  assert.deepEqual(grade6.grades, ['grade6']);
  assert.equal(grade6.grade6_mode, 'full');
  assert.equal(classifyChanges(['grade-5/updates.json', 'grade-6/english/sources/book.pdf']).browser, false);
});

test('a rename out of the engine still triggers checks for its old path', t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-changes-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  git('init', '-q');
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'fixture@example.invalid');
  for (const d of ['docs', 'app/engine', 'tools/check']) fs.mkdirSync(path.join(cwd, d), { recursive: true });
  fs.copyFileSync(new URL('./ci-changes.mjs', import.meta.url), path.join(cwd, 'tools/check/ci-changes.mjs'));
  fs.writeFileSync(path.join(cwd, 'app/engine/example.js'), '// fixture\n');
  git('add', '.');
  git('commit', '-qm', 'Before move');
  const before = git('rev-parse', 'HEAD');
  git('mv', 'app/engine/example.js', 'docs/example.js');
  git('commit', '-qm', 'Move engine file outside browser scope');
  for (const event of ['push', 'pull_request']) {
    const result = JSON.parse(execFileSync(process.execPath, ['tools/check/ci-changes.mjs', '--json'], {
      cwd, encoding: 'utf8', env: { ...process.env, BASE: before, GITHUB_EVENT_NAME: event }
    }));
    assert.deepEqual(result.grades, ['grade5', 'grade6']);
    assert.equal(result.grade5_mode, 'full');
    assert.equal(result.grade6_mode, 'full');
  }
});

test('homepage changes retain cross-grade navigation smoke without full lessons', () => {
  const result = classifyChanges(['index.html']);
  assert.deepEqual(result.grades, ['homepage']);
  assert.equal(result.grade5_mode, 'none');
  assert.equal(result.grade6_mode, 'none');
  const mixed = classifyChanges(['index.html', 'app/lessons/grade-6/example.js']);
  assert.deepEqual(mixed.grades, ['grade6', 'homepage']);
});

test('every current revision input maps to one existing learner page', () => {
  const dir = new URL('../source/revision/', import.meta.url);
  for (const name of fs.readdirSync(dir).filter(x => x.endsWith('.json'))) {
    const input = 'tools/source/revision/' + name;
    const result = classifyChanges([input]);
    assert.equal(result.grades.length, 1, input);
    const grade = result.grades[0];
    assert.equal(result[grade + '_mode'], 'pages', input);
    assert.equal(result[grade + '_pages'].length, 1, input);
    const output = result[grade + '_pages'][0];
    const missing = classifyChanges([input], rel => rel !== output);
    assert.equal(missing[grade + '_mode'], 'full', input);
  }
});

test('dedicated packs still run their specialized checks and generic page checks', () => {
  const pack = 'grade-5/social-studies/packs/egypt-coordinates.html';
  for (const changed of [pack, 'tools/build/grade-5-coordinates.js']) {
    const result = classifyChanges([changed]);
    assert.deepEqual(result.grades, ['grade5']);
    assert.deepEqual(result.grade5_suites, ['grade-5-coordinates']);
    assert.deepEqual(result.grade5_pages, [pack]);
  }
  assert.equal(classifyChanges([pack], () => false).grade5_mode, 'full');
  const mixed = classifyChanges([pack, 'app/assets/grade-5/a.jpg']);
  assert.equal(mixed.grade5_mode, 'full');
  assert.deepEqual(mixed.grade5_suites, []);
});

test('adjacent transcript changes do not trigger browser or skill jobs', () => {
  const files = [
    'docs/text/manifest.json',
    'docs/text/grade-5/science/old.pdf.md',
    'grade-5/science/sources/assessments/مادة.PDF.md',
    'grade-6/english/sources/packs/sub/book.docx.md',
  ];
  const result = classifyChanges(files);
  assert.equal(result.browser, false);
  assert.equal(result.skills, false);
  const withPack = classifyChanges([...files, 'grade-5/science/packs/chapter-02-assessment.html'], () => true);
  assert.deepEqual(withPack.grades, ['grade5']);
  assert.deepEqual(withPack.grade5_suites, ['grade-5-science-ch2']);
});
