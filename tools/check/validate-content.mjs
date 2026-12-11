#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const python = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
let failed = false;
function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' });
  if (result.error) console.error(result.error.message);
  if (result.status !== 0) failed = true;
}

run(python, ['-I', 'tools/check/content-links.py']);
run(process.execPath, ['tools/check/academic-index.mjs']);
run(process.execPath, ['tools/check/output-privacy.mjs']);
run(process.execPath, ['tools/sync-skills.mjs', '--check']);
run(process.execPath, ['tools/check/scored-citations.mjs']);
for (const builder of ['climate-quiz', 'digestion', 'english-class', 'english-revision',
                       'german-revision', 'grade-5-coordinates', 'grade-5-science-ch2', 'science']) {
  run(process.execPath, [`tools/build/${builder}.js`, '--check']);
}
run(python, ['-I', 'tools/grammar-blocks/build.py', '--check']);
run(process.execPath, ['tools/build/engine-pack.mjs', '--check']);
run(process.execPath, ['tools/build/social-studies-unit1.mjs', '--check']);

const revDir = path.join(root, 'tools/source/revision');
const hasPdfinfo = spawnSync('pdfinfo', ['-v'], { stdio: 'ignore' }).status === 0;
if (fs.existsSync(revDir)) {
  for (const name of fs.readdirSync(revDir).filter(f => f.endsWith('.json')).sort()) {
    const rel = `tools/source/revision/${name}`;
    const data = JSON.parse(fs.readFileSync(path.join(revDir, name), 'utf8'));
    if (data.meta && Array.isArray(data.parts)) {
      if (hasPdfinfo) run(process.execPath, ['tools/check/revision-sheet.mjs', rel]);
      else console.warn(`Skipping revision-sheet.mjs on ${rel} (pdfinfo not installed)`);
    } else if (data.meta && Array.isArray(data.items)) {
      if (hasPdfinfo) run(process.execPath, ['tools/check/question-bank.mjs', rel]);
      else console.warn(`Skipping question-bank.mjs on ${rel} (pdfinfo not installed)`);
    } else {
      run(process.execPath, ['tools/build/study-pack.mjs', rel, '--check']);
    }
  }
}

if (!process.argv.includes('--no-browser')) {
  for (const grade of ['grade5', 'grade6']) run(process.execPath, ['tools/check/lessons.js', grade]);
}
process.exitCode = failed ? 1 : 0;
