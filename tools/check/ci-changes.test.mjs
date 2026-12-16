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
