#!/usr/bin/env node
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
run(process.execPath, ['tools/sync-skills.mjs', '--check']);
for (const builder of ['climate-quiz', 'digestion', 'english-class', 'english-revision',
                       'german-revision', 'grade-5-coordinates', 'grade-5-science-ch2', 'science']) {
  run(process.execPath, [`tools/build/${builder}.js`, '--check']);
}
run(python, ['-I', 'tools/grammar-blocks/build.py', '--check']);
run(process.execPath, ['tools/build/engine-pack.mjs', '--check']);
run(process.execPath, ['tools/build/social-studies-unit1.mjs', '--check']);
run(process.execPath, ['tools/build/study-pack.mjs', 'tools/source/revision/grade6-kana.json', '--check']);
if (!process.argv.includes('--no-browser')) {
  for (const grade of ['grade5', 'grade6']) run(process.execPath, ['tools/check/lessons.js', grade]);
}
process.exitCode = failed ? 1 : 0;
