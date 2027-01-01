#!/usr/bin/env node
// Stages a lightweight GitHub Pages artifact (~42 MiB instead of the 1.36 GiB full repo)
// containing only index.html, app/, learner HTML pages, and lightweight pack/assessment assets.
// Excludes grade-*/**/sources/**, grade-*/<subject>/toddle/**, flat B/M/A/W/R-prefixed school files, docs/text/**, and tools/.
// Rewrites relative links pointing into sources/ to GitHub blob URLs in the staged copy only,
// leaving all relative links intact in Git for 100% offline file:// use.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
process.chdir(root);

const outArgIdx = process.argv.indexOf('--out');
const outDir = path.resolve(outArgIdx >= 0 ? process.argv[outArgIdx + 1] : '_site');
const repoSlug = process.env.GITHUB_REPOSITORY || 'Omargamal7/Begoodboy';
const blobBase = `https://github.com/${repoSlug}/blob/main/`;
const MAX_SITE_BYTES = 200 * 1024 * 1024; // Hard safety rail well below Pages' 1 GB cap
// The default artifact exposes all three entry points on GitHub. --site
// produces a standalone root with no sibling files for a separate origin.
const which = process.argv.indexOf('--site');
const site = which < 0 ? 'github' : process.argv[which + 1];
if (!['github', 'all', 'g5', 'g6'].includes(site)) throw Error('Unknown study site');
const child = /^g[56]$/.test(site);
const other = site === 'g5' ? '6' : '5';
const practice = {};
// The published account feature supports the two verified score-store formats.
// Do not infer answers/accuracy from unscored activities or other page engines.
const familyCatalog = { version: 1, routes: [], scored: {} };
const rewardCatalog = { version: 1, scored: {} };
// Exact question IDs and semantic hashes are pinned to the exam manifest.
// Hooks collect choices under an immutable version; cloud policy stays disabled
// separately until compatible deployments are verified.
// GitHub fallback sparse checkout has no proof modules by design.
const examSource=site==='github'?null:await import('../family/exam-manifest-source.mjs');
const examManifest=examSource?JSON.parse(fs.readFileSync('tools/family/exam-manifest.json','utf8')):null;
const examVersion=examSource?examSource.examManifestVersion(examManifest):null;
const examGrade=child?examManifest.grades[Number(site[1])]:null;
const examRows=new Map();
if(examGrade)for(const t of examGrade.tasks.filter(t=>t.kind==='study')){
 if(!examRows.has(t.source))examRows.set(t.source,[]);
 examRows.get(t.source).push(t);
}
const examined=new Set();
function enableExamProof(html,rel,original){
 const tasks=examRows.get(rel);if(!tasks)return html;
 const {type,rows}=examSource.examStudyRows(rel,original),ids={};
 for(const task of tasks){
  const id=task.task.slice(('study:'+rel+':').length),q=rows[id],award=rewardCatalog.scored[rel]?.[id];
  if(!q||!award||award[0]!==task.choices||award[1]!==task.answer||
    examSource.studyQuestionFingerprint(q)!==task.questionSha256)throw Error('Exact exam question changed: '+task.task);
  const key=type==='basic'?id.split('-')[0]:id;
  if(Object.hasOwn(ids,key))throw Error('Duplicate exam renderer question: '+task.task);
  ids[key]=task.task;
 }
 let hook,choice,key,decl;
 if(type==='explained'){hook='var right=chosen===q.answer;';choice='chosen';key='q.id';decl='var';}
 else if(type==='revision'){hook='var choice=parseInt(sel.value,10),ok=choice===it.answer;';choice='choice';key='it.id';decl='var';}
 else if(type==='basic'){hook='const right=Number(e.target.dataset.answer)===q.answer;';choice='Number(e.target.dataset.answer)';key='i';decl='const';}
 else throw Error('Unsupported exam proof renderer '+rel);
 if(html.split(hook).length!==2)throw Error('Missing exact exam choice hook: '+rel);
 examined.add(rel);
 return html.replace(hook,hook+'\n'+decl+' examTask='+JSON.stringify(ids)+'['+key+'];if(examTask)window.bgbExamChoice?.('+JSON.stringify(examGrade.exam)+','+JSON.stringify(examVersion)+',examTask,'+choice+');');
}

function rewardItem(rel,q,n) {
  if (!Number.isInteger(q.answer)||q.answer<0||q.answer>=n||!Number.isInteger(n)||n<2||n>100) return;
  (rewardCatalog.scored[rel]??={})[q.id]=[n,q.answer];
}
function enableRewards(html,rel) {
  const d=familyCatalog.scored[rel],allowed=rewardCatalog.scored[rel];
  if (!d||!allowed) return html;
  // Only answer-key eligible question IDs can ever create a reward marker.
  // A template change that loses its exact checked first-write hook fails the
  // staged child build rather than silently omitting or mis-keying rewards.
  const ids=Object.keys(allowed),keys=d.type==='basic'?ids.map(id=>d.questions[id].index):ids;
  const encoded='/*BGB_REWARD_IDS_V1*/'+JSON.stringify(keys);
  let before,after;
  if(d.type==='explained'){
    before='store.first[q.id]={c:chosen,ok:right}';after='store.first[q.id]={c:chosen,ok:right,rewardV:'+encoded+'.includes(q.id)?1:undefined}';
  }else if(d.type==='revision'){
    before='st.answers[it.id]={choice:choice,correct:ok,first:first,retry:false};';after='st.answers[it.id]={choice:choice,correct:ok,first:first,retry:false,firstChoice:prev.first===undefined?choice:prev.firstChoice,rewardV:prev.first===undefined?('+encoded+'.includes(it.id)?1:undefined):prev.rewardV};';
  }else if(d.type==='basic'){
    before='first[i]={prompt:q.prompt,right}';after='first[i]={prompt:q.prompt,right,choice:Number(e.target.dataset.answer),rewardV:'+encoded+'.includes(String(i))?1:undefined}';
  }else throw Error('Unknown eligible reward renderer: '+rel);
  if(html.split(before).length!==2)throw Error('Expected exactly one first-attempt reward hook: '+rel+' ('+d.type+')');
  const result=html.replace(before,after);
  if(result.split('/*BGB_REWARD_IDS_V1*/').length!==2)throw Error('Unexpected reward hook count: '+rel);
  return result;
}
function familyRoute(rel) {
  return /^grade-[56]\/[a-z0-9-]+\/(?:packs|assessments)\/[a-zA-Z0-9_./-]+\.html$/.test(rel);
}
function readScoreCatalog(rel, html) {
  if (!familyRoute(rel)) return;
  familyCatalog.routes.push(rel);
  const explained = html.match(/var DATA=(.+);\r?\n/);
  const revision = html.match(/<script[^>]*id="sheet-data"[^>]*>([\s\S]*?)<\/script>/);
  const basic = html.match(/const items=(.+);\r?\nconst key=("(?:[^"\\]|\\.)+");/);
  try {
    if (explained) {
      const d = JSON.parse(explained[1]), questions = {};
      if (d.key !== 'begoodboy:explained:' + rel || !Array.isArray(d.tabs)) return;
      for (const t of d.tabs) for (const q of t.quiz || []) {
        if (['mcq','tf'].includes(q.type) && Number.isInteger(q.answer) && /^[-\w]{1,120}$/.test(q.id) &&
            !['__proto__','constructor','prototype'].includes(q.id)) {questions[q.id] = { topic: String(t.title || '').slice(0,90) }; rewardItem(rel,q,q.options?.length);}
      }
      if (Object.keys(questions).length) familyCatalog.scored[rel] = { type:'explained',key:d.key,questions };
    } else if (revision) {
      const d = JSON.parse(revision[1]), questions = {};
      if (typeof d.meta?.storageKey !== 'string' || !Array.isArray(d.parts)) return;
      for (const t of d.parts) for (const q of t.items || []) {
        if (q.type !== 'think' && Number.isInteger(q.answer) && /^[-\w]{1,120}$/.test(q.id) &&
            !['__proto__','constructor','prototype'].includes(q.id)) {questions[q.id] = { topic: String(t.title || '').slice(0,90),answer:q.answer }; if(['mcq','tf'].includes(q.type)) rewardItem(rel,q,q.type==='tf'?2:q.options?.length);}
      }
      if (Object.keys(questions).length) familyCatalog.scored[rel] = { type:'revision',key:d.meta.storageKey,questions };
    } else if (basic && html.includes("first[i]={prompt:q.prompt,right}")) {
      const items=JSON.parse(basic[1]), key=JSON.parse(basic[2]), questions={};
      if (!Array.isArray(items) || typeof key!=='string') return;
      for (const [i,q] of items.entries()) {
        if (!['mcq','tf'].includes(q.type) || !Number.isInteger(q.answer) || typeof q.prompt!=='string') continue;
        const id=i+'-'+createHash('sha256').update(q.prompt).digest('hex').slice(0,16);
        questions[id]={index:String(i),prompt:q.prompt,topic:String(q.topic || q.section || rel.split('/')[1]).slice(0,90)}; rewardItem(rel,{...q,id},q.type==='tf'?2:q.options?.length);
      }
      if (Object.keys(questions).length) familyCatalog.scored[rel]={type:'basic',key,questions};

    }
  } catch { /* an unrelated template is never treated as a scored pack */ }
}
function attachFamily(html, rel, profileMode) {
  const base = path.posix.relative(path.posix.dirname(rel), 'app/family') || '.';
  let tags='\n<link rel="stylesheet" href="'+base+'/family.css">\n<script src="'+base+'/family.js" data-family-mode="'+profileMode+'"'+(examVersion&&profileMode!=='github'?' data-exam-version="'+examVersion+'"':'')+'></script>';
  // Private writing assignment only on the canonical Grade 5 child deployment.
  // The UI verifies the fixed child's authenticated API profile before display.
  if(site==='g5' && profileMode==='g5' && /^(?:index\.html|grade-5\/english\/packs\/(?:exam-eve-paper-2|narrative-repair-studio)\.html|app\/family\/writing-submission\.html)$/.test(rel))
    tags+='\n<link rel="stylesheet" href="'+base+'/writing-assignment.css">\n<script defer src="'+base+'/writing-assignment.js"></script>';

  if (/<head(?:\s[^>]*)?>/i.test(html)) return html.replace(/<head(?:\s[^>]*)?>/i,h=>h+tags);
  // Compact pages rely on an implied head; insert before their first script.
  if (/<html(?:\s[^>]*)?>/i.test(html)) return html.replace(/<html(?:\s[^>]*)?>/i,h=>h+tags);
  return tags+html;
}


const tracked = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], {
  encoding: 'utf8',
  maxBuffer: 32 * 1024 * 1024,
})
  .split('\0')
  .filter(p => p && fs.existsSync(p));

function isWebFile(rel) {
  if (child && (new RegExp('(^|/)grade-?' + other + '(/|$)').test(rel) || rel === 'app/hub/world-' + other + '.webp')) return false;
  if (rel === 'index.html' || rel === '.nojekyll') return true;
  if (/^app\/family\/writing-(?:assignment\.(?:css|js)|submission\.html)$/.test(rel)) return site==='g5';
  if (rel.startsWith('app/')) {
    return !/\.(pdf|zip|docx?|pptx?|mp4|m4a|mp3)$/i.test(rel);
  }
  if (/^grade-[56]\//.test(rel)) {
    if (rel.includes('/sources/')) return false;
    if (/^grade-[56]\/[^/]+\/toddle\//.test(rel)) return false;
    if (/^grade-[56]\/[^/]+\/[BMAWR]\d{2,3}-[^/]+$/.test(rel)) return false;
    if (rel.endsWith('.html')) return true;
    if (/^grade-[56]\/[^/]+\/(packs|assessments)\//.test(rel)) {
      return /\.(js|css|webp|png|svg|jpe?g|json)$/i.test(rel);
    }
  }
  return false;
}

function toGitHubBlobUrl(rawUrl, htmlDir) {
  if (/^(?:https?:|mailto:|tel:|data:|javascript:|#)/i.test(rawUrl)) return null;
  const hashIdx = rawUrl.indexOf('#');
  const urlPath = hashIdx >= 0 ? rawUrl.slice(0, hashIdx) : rawUrl;
  const fragment = hashIdx >= 0 ? rawUrl.slice(hashIdx) : '';
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    decoded = urlPath;
  }
  const resolved = path.posix.normalize(
    htmlDir === '.' ? decoded : path.posix.join(htmlDir, decoded)
  );
  if (!/^grade-[56]\/[^/]+\/(?:sources\/|toddle\/|[BMAWR]\d{2,3}-[^/]+$)/.test(resolved)) return null;
  const encoded = resolved.split('/').map(seg => encodeURIComponent(seg)).join('/');
  return `${blobBase}${encoded}${fragment}`;
}

function rewriteSourcesHref(htmlText, relHtmlPath) {
  const htmlDir = path.posix.dirname(relHtmlPath);
  return htmlText
    .replace(/href="([^"]+)"/g, (full, rawUrl) => {
      const rewritten = toGitHubBlobUrl(rawUrl, htmlDir);
      return rewritten ? `href="${rewritten}"` : full;
    })
    .replace(/("href"\s*:\s*")([^"]+)(")/g, (full, prefix, rawUrl, suffix) => {
      const rewritten = toGitHubBlobUrl(rawUrl, htmlDir);
      return rewritten ? `${prefix}${rewritten}${suffix}` : full;
    });
}

// Use the original pack's own renderer, explanations, sources, read-aloud
// and first-attempt scoring. A future/different template simply opens normally.
function enableRounds(html, rel) {
  if (!/^grade-[56]\/[^/]+\/packs\/[^/]+-explained\.html$/.test(rel)) return html;
  const hook = 'show(Math.min(store.tab||0,total-1),false);';
  const raw = html.match(/var DATA=(.+);\r?\n/);
  if (!raw || !html.includes(hook) || !html.includes('function buildPractice(t,ti){')) return html;
  const data = JSON.parse(raw[1]);
  if (data.key !== 'begoodboy:explained:' + rel) return html;
  const ids = new Set();
  const parts = {};
  for (const t of data.tabs) {
    parts[t.id] = [];
    for (const q of t.quiz) {
      if (!['mcq', 'tf'].includes(q.type) || !Number.isInteger(q.answer) ||
          !q.options[q.answer] || !t.cards[q.card] || !/^[\w-]+$/.test(q.id) || ids.has(q.id)) continue;
      ids.add(q.id);
      parts[t.id].push(q.id);
    }
  }
  if (!ids.size) return html;
  practice[rel] = parts;
  return html.replace('store.first={};store.pos={};save();location.reload();',
    'store.first={};store.pos={};delete store.hubLatest;delete store.hubRound;save();location.reload();')
    .replace(hook, hook + '\n' +
    'if(new URLSearchParams(location.search).has("quick")) {\n' +
    '  var ext=document.createElement("script");ext.src="../../../app/hub/round.js";\n' +
    '  ext.onload=function(){window.openStudyRound(DATA,store,save,buildPractice);};\n' +
    '  document.head.appendChild(ext);\n}');
}

function familyHome(source) {
  return source.replace('<html lang="en">', '<html lang="en" data-site="all">')
    .replace(/<button class="grade-choose g([56])" data-grade="grade-[56]" type="button">([\s\S]*?)<\/button>/g,
      (_, n, inside) => {
        const target = site === 'all' ? process.env['G' + n + '_URL'] : 'g' + n + '.html';
        if (site === 'all' && !/^https:\/\/[a-z0-9-]+\.pages\.dev\/$/.test(target))
          throw Error('Missing child Pages address');
        return '<a class="grade-choose g' + n + '" data-grade="grade-' + n + '" href="' + target + '">' + inside + '</a>';
      });
}

function gradeHome(source, n) {
  const grade = 'grade-' + n;
  const skip = n === '5' ? '6' : '5';
  // Generated shelves, revision columns and exam tiles have aligned block
  // boundaries. Verify the entire route inventory below, including duplicates.
  const exclude = new RegExp('^( *)<(div|section) [^>]*data-grade-(?:section|item)="grade-' +
    skip + '"[^>]*>[\\s\\S]*?^\\1<\\/\\2>\\s*$', 'gm');
  const hidden = new RegExp('^.*(?:href="grade-' + skip + '/|id="grade' + skip +
    '-|src="app/lessons/grade-' + skip + '/).*$', 'gm');
  let html = source.replace('<html lang="en">', '<html lang="en" data-site="' + grade + '">')
    .replace(/<title>.*<\/title>/, '<title>Grade ' + n + ' · Study Hub</title>')
    .replace('begoodboy_hub_theme', 'begoodboy_hub_theme_' + grade)
    .replace(/    <div id="welcome">[\s\S]*?    <\/div>/, '')
    .replace(/  <section id="first-visit"[\s\S]*?  <\/section>/, '')
    .replace(/  <div class="archive-note.*$/m, '')
    .replace(exclude, '').replace(hidden, '')
    .replace('Archive · Both grades', 'Grade ' + n + ' archive')
    .replace('grade 5 grade 6 lessons', 'grade ' + n + ' lessons')
    .replace('engine 48 lessons', 'engine lessons')
    .replace('Full Binder Lesson Engine (48 Interactive Science &amp; ICT Lessons)', 'Interactive binder lessons')
    .replace('Bookmarks stay in this browser, separate for each grade.', 'Bookmarks stay in this browser.')
    .replace('<div id="grade-slot"></div>', '<button type="button" id="personalize">Edit name</button>')
    .replace('<div class="hidden" id="profile-strip">', '<div id="profile-strip">')
    .replace('id="profile-title" tabindex="-1"></h1>', 'id="profile-title" tabindex="-1">Grade ' + n + '</h1>')
    .replace('<span>Study <em>Hub</em></span>', '<span>Grade <em>' + n + '</em></span>')
    .replace('aria-label="Study Hub home"', 'aria-label="Grade ' + n + ' Study Hub home"')
    .replace('</head>', '<link rel="stylesheet" href="app/hub/home.css">\n</head>');
  const links = text => Array.from(text.matchAll(/href="(grade-[56]\/[^"]+)"/g), m => m[1])
    .filter(url => url.startsWith(grade + '/')).sort();
  const routes = links(source);
  if (!routes.length || JSON.stringify(routes) !== JSON.stringify(links(html)) ||
      new RegExp('grade[- ]?' + skip + '\\b', 'i').test(html) || html.includes('id="first-visit"'))
    throw Error('Check grade isolation and route parity for ' + grade);
  const catalog = Object.fromEntries(Object.entries(practice).filter(([url]) => routes.includes(url)));
  const json = JSON.stringify(catalog).replace(/</g, '\\u003c');
  return html.replace('</body>', '<script id="practice-data" type="application/json">' + json +
    '</script>\n<script src="app/hub/home.js"></script>\n</body>');
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

let count = 0;
let totalBytes = 0;
let rewrittenLinks = 0;
const source = rewriteSourcesHref(fs.readFileSync('index.html', 'utf8'), 'index.html');
const hasHub = source.includes('src="app/hub/hub.js"');

for (const rel of tracked.filter(isWebFile)) {
  if (rel === 'index.html') continue;
  const dest = path.join(outDir, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (rel.endsWith('.html')) {
    const orig = fs.readFileSync(rel, 'utf8');
    let updated = rewriteSourcesHref(orig, rel);
    if (hasHub) {readScoreCatalog(rel, orig); if(child){updated=enableRewards(updated,rel);updated=enableExamProof(updated,rel,orig);}}
    if (hasHub && /^grade-[56]\//.test(rel)) {
      updated = enableRounds(updated, rel);
      // Per-question accessibility for the exam practice renderers; canonical
      // question data, first-choice hooks and reward catalogue remain untouched.
      if (/^grade-[56]\/english\/packs\/(?:mid-year-explained|mid-year-reading-vocabulary|mid-year-nonfiction-reading|mid-year-grammar-revision|paper-1-apply|paper-1-nonfiction-selection-2|mid-year-fiction-reading|paper-2-model-exam-stories-poem|paper-2-vocabulary-for-writing|vocabulary-final-revision)\.html$/.test(rel)) {
        const readAssets='<link rel="stylesheet" href="../../../app/hub/exam-read.css"><script defer src="../../../app/hub/exam-read.js"></script>';
        updated=/<\/head>/i.test(updated)?updated.replace(/<\/head>/i,readAssets+'</head>'):updated.replace(/<\/style>/i,'</style>'+readAssets);
        if (rel.endsWith('/mid-year-explained.html')) {
          const readHook='nav.appendChild(readq);';
          if (updated.split(readHook).length!==2) throw Error('Missing English read-aloud hook: '+rel);
          updated=updated.replace(readHook,'readq.className="exam-read-question";box.insertBefore(readq,opts);');
        }

      }
      // Only exam-linked English routes opt in to the common night palette.
      if (/^grade-[56]\/english\/packs\/(?:mid-year-explained|mid-year-reading-vocabulary|mid-year-nonfiction-reading|mid-year-grammar-revision|paper-1-apply)\.html$/.test(rel)) {
        const assets='<link rel="stylesheet" href="../../../app/hub/exam-night.css"><script src="../../../app/hub/exam-night.js"></script>';
        updated=/<\/head>/i.test(updated)?updated.replace(/<\/head>/i,assets+'</head>'):updated.replace(/<\/style>/i,'</style>'+assets);
        if(rel.endsWith('/mid-year-explained.html')) {
          const old='function applyTheme(){document.body.classList.toggle("dark",store.theme==="dark");themeBtn.textContent=store.theme==="dark"?"Switch to light colours":"Switch to dark colours";}';
          const handler='themeBtn.addEventListener("click",function(){store.theme=store.theme==="dark"?"light":"dark";save();applyTheme();});';
          if(!updated.includes(old)||!updated.includes(handler))throw Error('Exam theme hook missing: '+rel);
          updated=updated.replace(old,'function applyTheme(){var dark=(window.ExamNight?window.ExamNight.mode:store.theme)==="dark";document.body.classList.toggle("dark",dark);themeBtn.textContent=dark?"Switch to light colours":"Switch to dark colours";}').replace(handler,'themeBtn.addEventListener("click",function(){if(window.ExamNight){window.ExamNight.toggle();}else{store.theme=store.theme==="dark"?"light":"dark";save();}applyTheme();});');
        }
      }
      if (/^grade-[56]\/english\/packs\/mid-year-explained\.html$/.test(rel)) {
        const hook='show(Math.min(store.tab||0,total-1),false);';
        if (!updated.includes(hook)) throw Error('Missing paper-tab hook: '+rel);
        updated=updated.replace(hook,hook+'\nvar paperParams=new URLSearchParams(location.search);var paperTab=ids.indexOf(paperParams.get("tab"));if(!paperParams.has("quick")&&paperTab>=0)show(paperTab,false);');
      }
      if (rel==='grade-5/english/packs/mid-year-reading-vocabulary.html') {
        // Existing item IDs, scoring and reward hooks stay untouched; only visibility changes.
        // Read-aloud must never speak hidden material; the original mixed pack is unchanged.
        updated=updated.replace("Array.from(document.querySelectorAll('h1, summary, legend')).map","Array.from(document.querySelectorAll('h1, summary, legend')).filter(e=>!e.closest('[hidden]')).map");
        const script=`<script>(function(){if(new URLSearchParams(location.search).get('paper')!=='2')return;
        var heading=document.querySelector('main h1');heading.textContent='English A Level Paper 2 · Fiction and vocabulary practice';
        var intro=heading.nextElementSibling;intro.textContent='Paper 2 practice only: fiction and vocabulary. For narrative writing, use the explained pack. All saved scores remain unchanged.';
        document.querySelectorAll('fieldset[data-item]').forEach(function(node){if(items[Number(node.dataset.item)]?.sourceKey!=='f')node.hidden=true;});
        document.querySelectorAll('main details').forEach(function(node){var sources=Array.from(node.querySelectorAll('a[href]')).map(function(a){return a.getAttribute('href');});if(sources.some(function(h){return h.includes('B06-nonfiction-booklet.pdf');}))node.hidden=true;});
        var score=document.querySelector('#score');if(score){var note=document.createElement('p');note.textContent='Score summary includes all saved attempts in the original mixed pack.';score.before(note);}
        var back=document.createElement('a');back.href='mid-year-reading-vocabulary.html';back.textContent='Show both papers';intro.after(back);
        })();</script>`;
        updated=updated.replace('</html>',script+'</html>');
      }
      if (site === 'github') updated = updated.replace(/(href=["'](?:\.\.\/)+)index\.html(?=["'#?])/gi, '$1g' + rel[6] + '.html');
    }
    if (hasHub && (familyRoute(rel) || child)) updated = attachFamily(updated, rel, child ? site : 'all');
    if (updated !== orig) {
      const diffs = (updated.match(new RegExp(blobBase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length -
                    (orig.match(new RegExp(blobBase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
      rewrittenLinks += Math.max(0, diffs);
    }
    fs.writeFileSync(dest, updated, 'utf8');
    totalBytes += Buffer.byteLength(updated, 'utf8');
  } else {
    fs.copyFileSync(rel, dest);
    totalBytes += fs.statSync(dest).size;
  }
  count++;
}

function writeHome(name, html) {
  fs.writeFileSync(path.join(outDir, name), html);
  count++;
  totalBytes += Buffer.byteLength(html);
}
// The stager is also used for small standalone source archives with an
// ordinary index and no Study Hub. Leave those indexes as supplied.
if (site === 'github' && !hasHub) {
  writeHome('index.html', source);
} else if (site === 'github') {
  writeHome('index.html', attachFamily(familyHome(source), 'index.html', 'all'));
  for (const n of ['5', '6']) writeHome('g' + n + '.html', attachFamily(gradeHome(source, n), 'g' + n + '.html', 'g' + n));
  writeHome('all.html', attachFamily(familyHome(source), 'all.html', 'all'));
} else {
  writeHome('index.html', attachFamily(child ? gradeHome(source, site[1]) : familyHome(source), 'index.html', site));
  // A static Pages site without a top-level 404 defaults to SPA fallback.
  writeHome('404.html', '<!doctype html><html lang="en"><meta charset="utf-8"><title>Study Hub</title>' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><h1>Page unavailable</h1>' +
    '<p><a href="/">Return to your study hub</a></p></html>');
}
if (hasHub) {
  // Catalogue is derived from the exact staged score IDs, no personal data.
  fs.mkdirSync(path.join(outDir, 'app/family'), {recursive:true});
  writeHome('app/family/catalog.json', JSON.stringify(familyCatalog));
  if(child){if(examined.size!==examRows.size)throw Error('Missing scoped exam proof route');writeHome('app/family/reward-catalog.json', JSON.stringify(rewardCatalog));}
  // Only API requests invoke Functions; static lesson loads remain free.
  if (site !== 'github') writeHome('_routes.json', JSON.stringify({version:1,include:['/api/family/*'],exclude:[]}));
}
fs.writeFileSync(path.join(outDir, '.nojekyll'), '');

const mib = (totalBytes / (1024 * 1024)).toFixed(2);
console.log(`Staged ${count} web files (${mib} MiB) into ${path.relative(root, outDir) || outDir}; rewrote ${rewrittenLinks} relative sources/ links to GitHub blob URLs.`);
if (totalBytes > MAX_SITE_BYTES) {
  console.error(`Staged Pages artifact (${mib} MiB) exceeds ${MAX_SITE_BYTES / (1024 * 1024)} MiB safety rail.`);
  process.exit(1);
}
