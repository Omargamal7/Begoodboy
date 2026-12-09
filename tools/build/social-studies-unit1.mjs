'use strict';
// Build deduplicated offline Social Studies Unit 1 packs for Grade 5 (7 views) and Grade 6 (8 views).
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import writeOutput from './output.cjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
for (const grade of ['grade-5', 'grade-6']) {
  const srcDir = path.join(root, 'app/activities', grade, 'social-studies-unit1');
  const outDir = path.join(root, grade, 'social-studies/packs');
  const css = fs.readFileSync(path.join(srcDir, 'shared.css'), 'utf8');
  const js = fs.readFileSync(path.join(srcDir, 'shared.js'), 'utf8');
  const raHtml = fs.readFileSync(path.join(srcDir, 'ra-snippet.html'), 'utf8').trim();
  const variants = JSON.parse(fs.readFileSync(path.join(srcDir, 'variants.json'), 'utf8'));
  writeOutput(path.join(outDir, 'unit1-shared.css'), css);
  writeOutput(path.join(outDir, 'unit1-shared.js'), js);
  const imgSrc = path.join(srcDir, 'images');
  let images = 0;
  if (fs.existsSync(imgSrc)) {
    for (const name of fs.readdirSync(imgSrc).sort()) {
      writeOutput(path.join(outDir, 'images', name), fs.readFileSync(path.join(imgSrc, name)));
      images++;
    }
  }
  for (const v of variants) {
    const html = `<!doctype html>
<html lang="${v.lang}" dir="${v.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${v.title}</title>
<link rel="stylesheet" href="unit1-shared.css">
</head>
<body>
<header>
 <div class="hrow">
  <h1>${v.h1}</h1>
  <span class="pill" id="starPill">⭐ 0</span>
  <button class="ibtn" id="sndBtn" title="sound">🔊</button>
 </div>
 <nav id="nav"></nav>
</header>
<main id="main"></main>
<canvas id="confetti"></canvas>
<div class="toast" id="toast"></div>
<!-- READ-ALOUD -->
${raHtml}
<!-- /READ-ALOUD -->
<script>
${v.config}
</script>
<script src="unit1-shared.js"></script>
</body>
</html>
`;
    writeOutput(path.join(outDir, v.file), html);
  }
  console.log(JSON.stringify({grade, variants: variants.length, images, sharedJsBytes: Buffer.byteLength(js)}));
}
