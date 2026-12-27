import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const args=process.argv.slice(2);
const defaultConc=Math.max(1,Math.min(4,(os.availableParallelism?os.availableParallelism():os.cpus().length)||2));
let concurrency=defaultConc;
let fromCatalog=false;
let grade=null;
let homeSmoke=false;
const positional=[];
const excluded=new Set();
for(let i=0;i<args.length;i++){
  const a=args[i];
  if(a==='--home-smoke'){homeSmoke=true;positional.push('index.html');}
  else if(a==='--exclude'){
    if(!args[i+1] || args[i+1].startsWith('--')) throw Error('--exclude requires a catalog page path');
    excluded.add(args[++i]);
  }
  else if(a==='--from-catalog'){fromCatalog=true;}
  else if(a==='--grade'){grade=args[++i]||null;}
  else if(a==='--concurrency'){concurrency=Number(args[++i]);}
  else if(a.startsWith('--concurrency=')){concurrency=Number(a.slice('--concurrency='.length));}
  else{positional.push(a);}
}
if(!Number.isInteger(concurrency)||concurrency<1||concurrency>4){
  throw Error('Invalid --concurrency (expected integer 1..4)');
}
let files=[];
if(excluded.size&&!fromCatalog) throw Error('--exclude requires --from-catalog');
if(fromCatalog){
  const catalog=JSON.parse(fs.readFileSync('docs/indexes/catalog.json','utf8'));
  files=(catalog.learnerPages||[]).filter(p=>(!grade||p.startsWith(grade+'/'))&&!excluded.has(p));
}else{
  files=positional;
}
if(!files.length) throw Error('Usage: node tools/check/pack.mjs [--concurrency 1..4] [--from-catalog [--grade grade-5|grade-6]] | <html-file> [...]');
// file: storage is browser-dependent. Use a synthetic same-origin site like
// GitHub Pages, but fulfill every local request from disk with no network.
const root=fs.realpathSync(process.cwd());
const origin='http://study-hub.test';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM || process.env.PW_EXECUTABLE_PATH});
try {
  for(const width of [390,820]){
    const height=width===390?844:1180;
    const workerCount=Math.min(concurrency,files.length);
    let nextIdx=0;
    let firstErr=null;
    const runWorker=async()=>{
      const ctx=await browser.newContext({viewport:{width,height}});
      const page=await ctx.newPage();
      let errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('requestfailed',r=>errors.push(r.url()));
      if(homeSmoke) page.on('response',r=>{if(r.status()>=400 && ['script','stylesheet'].includes(r.request().resourceType())) errors.push(r.status()+' '+r.url());});
      await page.route(/^https?:/,async route=>{
        const url=new URL(route.request().url());
        if(url.origin!==origin) return route.abort();
        let file;
        try {
          file=fs.realpathSync(path.resolve(root,'.'+decodeURIComponent(url.pathname)));
        } catch {
          return route.fulfill({status:404});
        }
        if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile()){
          return route.fulfill({status:404});
        }
        return route.fulfill({path:file});
      });
      try {
        while(!firstErr){
          const idx=nextIdx++;
          if(idx>=files.length) break;
          const file=files[idx];
          errors=[];
          if(!fs.statSync(file).isFile()) throw Error('Missing '+file);
          const relative=path.relative(root,path.resolve(file));
          const url=origin+'/'+relative.split(path.sep).map(encodeURIComponent).join('/');
          const response=await page.goto(url);
          if(!response?.ok()) throw Error(file+' failed to load');
          const issue=await page.evaluate(async()=>{
            if(!document.title || !document.body.innerText.trim()) return 'empty page';
            if(document.documentElement.scrollWidth>innerWidth+1) return 'sideways scrolling';
            for(const img of document.images){
              img.loading='eager';
              try {await img.decode();} catch {return 'unreadable image '+img.getAttribute('src');}
            }
            // Revision viewers create these images only when a source page is opened.
            const pageMap = document.getElementById('revision-pages');
            if (pageMap) {
              const refs = Object.values(JSON.parse(pageMap.textContent));
              const problems = await Promise.all(refs.map(async src => {
                const img = new Image();
                img.src = src;
                try { await img.decode(); return ''; }
                catch { return 'unreadable revision image '+src; }
              }));
              const problem = problems.find(Boolean);
              if (problem) return problem;
            }
            return '';
          });
          if(homeSmoke && relative==='index.html'){
            // Open the actual binder dashboard, then follow a real lesson link
            // in each grade. Check that no lesson script disappeared from the
            // homepage, except English bundles used only in standalone packs.
            // The learner landing is grade-specific by default, with parent access explicit.
            // Exercise the actual generated links and local-only recent state at standard sizes.
            const g5=page.locator('.grade-shelf[data-grade-section="grade-5"]'),g6=page.locator('.grade-shelf[data-grade-section="grade-6"]');
            const pick=g=>page.locator('.seg-btn[data-grade="'+g+'"]');
            const chooser=page.locator('#choose-grade'),search=page.locator('#hub-search'),archive=page.locator('.archive-shelf');
            if(width===390){
              const resetLocal=()=>page.evaluate(()=>['begoodboy_hub_grade','begoodboy_hub_theme','begoodboy_hub_recent_v1'].forEach(k=>localStorage.removeItem(k)));
              const checkBounds=async label=>{
                const problem=await page.evaluate(()=>{
                  if(document.documentElement.scrollWidth>innerWidth+1)return 'sideways scrolling';
                  for(const e of document.querySelectorAll('.grade-choose,.seg-btn,.subject-jump,.exam-link,.link-item,.clear-search,.archive-open')){
                    if(!e.getClientRects().length)continue;
                    const b=e.getBoundingClientRect();
                    if(b.width<35||b.height<43||b.left<-1||b.right>innerWidth+1)return 'control outside viewport or undersized: '+e.textContent.trim().slice(0,70);
                  }
                  return '';
                });
                if(problem)throw Error('Homepage '+label+' '+problem);
              };
              for(const [w,h] of [[360,640],[412,915],[601,962],[962,601],[1366,768]]){
                await page.setViewportSize({width:w,height:h});
                await resetLocal();await page.goto(origin+'/index.html');
                if(!await chooser.isVisible()||await g5.isVisible()||await g6.isVisible()||await archive.isVisible()||await search.isVisible())
                  throw Error('Homepage initial grade chooser mixed study spaces');
                await checkBounds(w+' choose');
                await chooser.locator('[data-grade="grade-5"]').click();
                if(!await g5.isVisible()||await g6.isVisible()||await archive.isVisible()||
                   await pick('grade-5').getAttribute('aria-pressed')!=='true'||
                   await page.locator('.subject-jump-group:visible').count()!==1||
                   !await page.locator('.subject-jump-group[data-grade="grade-5"]').isVisible())
                  throw Error('Homepage Grade 5 separation failed');
                const examCount=await page.locator('.exam-tile.g5:visible').count();
                if(!examCount||await page.locator('.exam-tile.g6:visible').count())throw Error('Homepage Grade 5 exams missing or mixed');
                await checkBounds(w+' grade 5 light');
                await page.locator('#theme-toggle').click();await checkBounds(w+' grade 5 dark');
                await search.fill('grammar');
                if(!await page.locator('.subj-card:visible').count()||await page.locator('.exam-tile.g5:visible').count()!==examCount)
                  throw Error('Homepage search hid exam shortcuts or lost matching subjects');
                await search.fill('qqzzzx-no-result');
                if(!await page.locator('#empty-msg').isVisible()||await page.locator('.subj-card:visible').count()||
                   await page.locator('.exam-tile.g5:visible').count()!==examCount)
                  throw Error('Homepage no-result state or exam shortcut persistence failed');
                await page.locator('#clear-search').click();
                const jump5=page.locator('.subject-jump[data-grade="grade-5"][data-subject="mathematics"]');
                await jump5.click();
                const math5=g5.locator('.subj-card').filter({has:page.locator('a[href^="grade-5/mathematics/"]')}).first();
                if(!await math5.isVisible()||!await math5.locator('h3').evaluate(e=>document.activeElement===e))
                  throw Error('Homepage subject jump did not focus Grade 5 Maths');
                // Follow an actual pack link and return, rather than simulating saved state.
                const link5=math5.locator('.link-item').first(),href5=await link5.getAttribute('href');
                await link5.click();await page.waitForURL(origin+'/'+href5);await page.goBack();
                if(!await g5.isVisible()||await g6.isVisible()||
                   await page.locator('#recent-list .recent-link:visible').count()!==1||
                   await page.locator('#recent-list .recent-link').getAttribute('href')!==href5)
                  throw Error('Homepage Grade 5 local recent link or persistent grade failed');
                await pick('grade-6').click();
                if(await g5.isVisible()||!await g6.isVisible()||await archive.isVisible()||
                   await page.locator('#recent-card').isVisible()||await page.locator('.exam-tile.g5:visible').count()||
                   !await page.locator('.subject-jump-group[data-grade="grade-6"]').isVisible())
                  throw Error('Homepage Grade 6 separation / private recent link failed');
                await checkBounds(w+' grade 6 dark');await page.locator('#theme-toggle').click();await checkBounds(w+' grade 6 light');
                const link6=page.locator('.exam-tile.g6 .exam-link.first').first(),href6=await link6.getAttribute('href');
                await link6.click();await page.waitForURL(origin+'/'+href6);await page.goBack();
                if(!await g6.isVisible()||await g5.isVisible()||
                   await page.locator('#recent-list .recent-link').getAttribute('href')!==href6)
                  throw Error('Homepage actual Grade 6 exam link or saved state failed');
                await page.locator('#recent-clear').click();
                if(await page.locator('#recent-card').isVisible())throw Error('Homepage clear recent did not remove Grade 6');
                await pick('grade-5').click();
                if(await page.locator('#recent-list .recent-link').getAttribute('href')!==href5)
                  throw Error('Homepage cleared another grade’s recent link');
                await page.locator('#archive-open').click();
                if(!await archive.isVisible()||!await g5.isVisible()||!await g6.isVisible()||
                   await pick('all').getAttribute('aria-pressed')!=='true')
                  throw Error('Homepage parent archive route failed');
                await checkBounds(w+' parent view');
              }
              // A page from the old "More" drawer must be immediately reachable.
              // Exercise the built-in bookmarks on the same origin as the packs.
              await pick('grade-5').click();
              const resultLinks=page.locator('.subj-card .page-row a:visible');
              await search.fill('climate quest');
              const climate=resultLinks.filter({hasText:/Climate Quest/i}).first();
              if(!await climate.isVisible())throw Error('Homepage did not expose a matching secondary page');
              const climateHref=await climate.getAttribute('href');
              const save=climate.locator('..').locator('.bookmark');
              await save.click();
              if(await save.getAttribute('aria-pressed')!=='true')throw Error('Homepage bookmark state missing');
              await search.fill('الْعَرَبِيَّة');
              if(!await resultLinks.count()||!await resultLinks.evaluateAll(links=>links.every(a=>a.getAttribute('href').startsWith('grade-5/arabic/'))))
                throw Error('Homepage Arabic search failed to isolate the subject');
              await page.locator('#clear-search').click();
              const saved=page.locator('[data-view="saved"]');
              await saved.click();await page.reload();
              if(await page.locator('.saved-link:visible').getAttribute('href')!==climateHref)
                throw Error('Homepage saved page did not persist');
              await pick('grade-6').click();await saved.click();
              if(!await page.locator('#saved-empty').isVisible()||await page.locator('.saved-link:visible').count())
                throw Error('Homepage mixed saved pages between grades');
              await page.locator('[data-view="revision"]').click();
              if(!await page.locator('.rev-grade.g6 .rev-link:visible').count()||await page.locator('.rev-grade.g5').isVisible())
                throw Error('Homepage revision grade separation failed');
              const revisionLinks=page.locator('.rev-link');
              if(await revisionLinks.count()!==await page.locator('.rev-link .rev-provenance').count()||
                 await page.locator('.rev-source-unknown').count())
                throw Error('Homepage revision provenance missing or unclassified');
              const arabicRow=page.locator('.rev-grade.g6 .rev-row').filter({has:page.locator('.rev-link[href="grade-6/arabic/packs/term-1-school-papers.html"]')});
              if(await arabicRow.locator('.rev-link').first().getAttribute('href')!=='grade-6/arabic/packs/term-1-school-papers.html')
                throw Error('Actual school revision not first for Grade 6 Arabic');
              await pick('grade-5').click();await saved.click();
              await page.locator('#saved-list .bookmark').click();
              if(!await page.locator('#saved-empty').isVisible())throw Error('Homepage did not remove bookmark');
              await page.locator('#browse').click();
              await page.locator('.exam-tile.g5 summary').first().click();
              if(!await page.locator('.exam-tile.g5 .exam-sub:visible').count())
                throw Error('Homepage exam topic disclosure failed');
              const artOK=await page.evaluate(async()=>{
                const files=['nile.webp','bags.webp','subjects.webp'];
                await Promise.all(files.map(src=>{const img=new Image();img.src='app/hub/'+src;return img.decode();}));
                return document.fonts.check('800 16px Nunito');
              });
              if(!artOK)throw Error('Homepage offline font did not load');
              console.log('homepage: offline artwork, secondary page search, Arabic search, bookmarks, revision and exam details passed');
              // A previously saved child grade must not break an existing direct engine lesson URL.
              await pick('grade-5').click();await page.goto(origin+'/index.html#grade6-science-t1-l1');
              await page.locator('#app #sit-1').waitFor({state:'visible',timeout:5000});
              if(!await archive.isVisible())throw Error('Homepage stable grade 6 engine deep link hidden');
              await resetLocal();await page.setViewportSize({width,height});await page.goto(origin+'/index.html');await page.reload();
              console.log('homepage: fresh grade choice, separate grades, exam shortcuts during search, real pack links, per-grade local recent, clear, archive and stable deep link passed at 5 widths / dark and light');
            }
            await pick('all').click();
            const app=page.locator('#app');
            await app.locator('xpath=ancestor::details[1]/summary').click();
            for(const group of ['grade5','grade6']){
              const links=app.locator('a.lesson[href^="#'+group+'"]');
              if(!await links.count()) throw Error('Homepage has no '+group+' lesson tiles');
              await links.first().click();
              await app.locator('#sit-1').waitFor({timeout:5000});
              if(!new URL(page.url()).hash.startsWith('#'+group)) throw Error('Homepage routed to the wrong grade');
              await page.evaluate(()=>{location.hash='';});
              await app.locator('a.lesson[href^="#'+group+'"]').first().waitFor({state:'attached',timeout:5000});
            }
            const scripts=await page.evaluate(()=>Array.from(document.scripts,s=>s.getAttribute('src')));
            const expected=['grade-5','grade-6'].flatMap(g=>fs.readdirSync(path.join(root,'app/lessons',g),{recursive:true})
              .filter(p=>p.endsWith('.js') && !p.startsWith('english'+path.sep))
              .map(p=>'app/lessons/'+g+'/'+p.split(path.sep).join('/')));
            const missing=expected.filter(src=>!scripts.includes(src));
            if(missing.length) throw Error('Homepage is missing lesson scripts: '+missing.join(', '));
          }
          // Grade 6 optional visual atlas: original checklist and engine remain authoritative.
          if(width===390&&relative==='grade-6/science/packs/term-1-study-route.html'){
            const key='begoodboy:science:grade6:route-2026', route=page.locator('details.visual-recap');
            if(await route.count()!==13||await page.locator('input[data-id]').count()!==22)throw Error(file+' route counts changed');
            const first=page.locator('input[data-id="grade6-science-t1-l2"]');
            await first.check();await page.reload();
            if(!await first.isChecked()||!(await page.locator('#progress').textContent()).includes('1 of 22'))throw Error(file+' old checklist lost');
            for(const [w,h] of [[360,640],[412,915],[601,962],[962,601],[1366,768]]){
              await page.setViewportSize({width:w,height:h});
              for(const theme of ['light','dark']){
                await page.emulateMedia({colorScheme:theme});
                for(let i=0;i<13;i++){
                  const d=route.nth(i), summary=d.locator('summary');
                  if(!await d.evaluate(e=>e.open))await summary.click();
                  const f=d.locator('figure[data-teaching-visual]');
                  if(!await f.isVisible()||!(await f.getAttribute('data-source-page'))?.startsWith('B:')||
                     await f.getAttribute('data-verified-by')!=='image')throw Error(file+' route visual missing');
                  const issue=await f.evaluate(e=>{
                    const b=e.getBoundingClientRect();
                    if(b.width<120||b.height<80||b.left<0||b.right>innerWidth+1||e.scrollWidth>e.clientWidth+1||
                      !e.querySelector('figcaption')?.textContent.trim()||document.documentElement.scrollWidth>innerWidth+1)return 'figure bounds/caption';
                    for(const s of e.querySelectorAll('svg')){
                      const r=s.getBoundingClientRect();if(r.width<100||r.height<50||r.left<b.left-1||r.right>b.right+1)return 'SVG bounds';
                    }
                    return '';
                  });
                  if(issue)throw Error(file+' '+w+' '+theme+' '+issue);
                }
                await route.first().locator('summary').focus();await page.keyboard.press('Enter');
                if(await route.first().evaluate(e=>e.open))throw Error(file+' keyboard recap disclosure failed');
              }
            }
            await page.emulateMedia({colorScheme:'light'});
            await page.setViewportSize({width:360,height:640});
            await page.locator('a[href="../../../index.html#grade6-science-t1-l2"]').click();
            await page.waitForURL(origin+'/index.html#grade6-science-t1-l2');
            await page.locator('#app #sit-1').waitFor({state:'visible',timeout:8000});
            await page.goBack();if(!await first.isChecked())throw Error(file+' engine round trip lost checklist');
            await page.evaluate(k=>localStorage.removeItem(k),key);
            await page.setViewportSize({width,height});await page.reload();
            console.log(file+': 13 source-matched optional visual recaps, 5 widths x 2 themes, keyboard disclosure, unchanged 22-check checklist and actual engine route roundtrip passed');
          }
          // Grade 6 social studies uses the original own-answer lesson bank, not auto-scoring.
          if(width===390&&(relative==='grade-6/social-studies/packs/term-1-explained.html'||relative==='grade-6/english/packs/ol-term-1-apply.html')){
            const ol=relative.includes('/english/'),expectedItems=ol?60:141,expectedTopics=ol?6:16,expectedFigures=ol?5:9;
            const src=fs.readFileSync(file,'utf8'),m=src.match(/const DATA=(.*?);const VISUALS=/s);
            if(!m)throw Error(file+' original study data missing');
            const d=JSON.parse(m[1]),key=ol?'begoodboy:own-answer:grade6-english-ol':'begoodboy:own-answer:grade6-social-studies-term1';
            if(d.reduce((n,t)=>n+t.questions.length,0)!==expectedItems||d.length!==expectedTopics)throw Error(file+' original question bank or topics changed');
            const select=page.locator('#topic-select'),nav=page.locator('#tabs'),vis=page.locator('#panels figure[data-teaching-visual]');
            if(await select.locator('option').count()!==d.length||await vis.count()!==expectedFigures)throw Error(file+' topics/visual count incorrect');
            for(const [w,h] of [[360,640],[412,915],[601,962],[962,601],[1366,768]]){
              await page.setViewportSize({width:w,height:h});
              for(const theme of ['light','dark']){
                await page.emulateMedia({colorScheme:theme});
                for(let i=0;i<d.length;i++){
                  await select.selectOption(String(i));
                  const panel=page.locator('#'+d[i].id),active=nav.locator('button').nth(i);
                  if(!await panel.isVisible()||await active.getAttribute('aria-selected')!=='true'||
                    await page.locator('#panels section:visible').count()!==1)throw Error(file+' wrong topic route '+d[i].id);
                  const issue=await active.evaluate(e=>{const a=e.getBoundingClientRect(),r=e.parentElement.getBoundingClientRect();return a.left<r.left-1||a.right>r.right+1?'active topic clipped':''});
                  if(issue)throw Error(file+' '+w+' '+issue);
                  const recap=panel.locator('details.visual-recap');
                  if(await recap.count()){
                    if(!await recap.evaluate(e=>e.open))await recap.locator('summary').click();
                    const prob=await recap.locator('figure').evaluateAll(items=>{
                      for(const f of items){const b=f.getBoundingClientRect();
                        if(b.width<100||b.height<80||b.left<0||b.right>innerWidth+1||f.scrollWidth>f.clientWidth+1||
                           !f.querySelector('figcaption')?.textContent.trim()||f.dataset.verifiedBy!=='image'||!f.dataset.sourcePage)
                          return 'figure bounds or missing source';
                        for(const s of f.querySelectorAll('svg')){const r=s.getBoundingClientRect();if(r.left<b.left-1||r.right>b.right+1||r.width<100)return 'SVG bounds'}
                        for(const a of f.querySelectorAll('span[lang=ar]'))if(a.dir!=='rtl')return 'Arabic bidi';
                      }return '';
                    });
                    if(prob)throw Error(file+' '+w+' '+theme+' '+prob);
                  }
                }
              }
            }
            await page.setViewportSize({width:360,height:640});await page.emulateMedia({colorScheme:'light'});
            const choice=d.findIndex(t=>t.id===(ol?'unit2':'caliphs')),t=d[choice];
            await select.selectOption(String(choice));
            const panel=page.locator('#'+t.id),first=panel.locator('article.card').first(),input=first.locator('textarea'),check=first.locator('details input[type=checkbox]');
            await input.fill('My first incomplete answer');
            if(!(await page.locator('#overall').textContent()).startsWith('0 of '))throw Error(file+' typing changed self-check score');
            await first.locator('details summary').click();
            if(await first.locator('details p').textContent()!==t.questions[0][1])throw Error(file+' original model answer changed');
            await input.fill(t.questions[0][1]);await check.check();await page.reload();
            if(await select.inputValue()!==String(choice)||await input.inputValue()!==t.questions[0][1]||!(await page.locator('#overall').textContent()).startsWith('1 of '))
              throw Error(file+' written practice or saved topic/check persistence failed');
            await select.selectOption(String(d.findIndex(t=>t.id===(ol?'unit6':'map-A'))));
            if(ol){
              if(!await page.locator('#unit6').isVisible()||await page.locator('#unit6 figure[data-teaching-visual]').count()||
                 !(await page.locator('#unit6').textContent()).includes('confirmed scope; no school model key')||
                 !(await page.locator('#unit6').textContent()).includes('Story-specific answers are not guessed')||
                 !(await page.locator('header').textContent()).includes('Monday 11 January 2027, 8:30–10:00 · Units 1–6, Main book + Assessment Book')||
                 !(await page.locator('header .note').textContent()).includes('confirmed Wednesday A-Level Paper 1')||
                 !await page.locator('#unit6 a').first().isVisible())
                throw Error(file+' confirmed Unit 6 scope, unverified-answer caveat or A-Level priority altered');
            }else if(!await page.locator('#map-A').isVisible()||!await page.locator('#map-A a').first().isVisible())throw Error(file+' original map route missing');
            await page.evaluate(k=>localStorage.removeItem(k),key);await page.setViewportSize({width,height});await page.reload();
            console.log(file+': all '+expectedTopics+' topic routes, '+expectedFigures+' source-matched optional visual recaps, 5 widths x 2 themes, '+(ol?'A-Level priority and confirmed but unkeyed Unit 6':'original map links')+', '+expectedItems+' original items and written self-check persistence passed');
          }
          // Shared explained-pack design: every actual part opens from the compact selector.
          // Exercise all canonical template outputs at five sizes and both themes without
          // changing score/answer state. Existing focused answer and speech regressions follow.
          if(width===390 && await page.locator('#part-select').count()){
            const match=fs.readFileSync(file,'utf8').match(/var DATA=(.*?);\n/);
            if(!match)throw Error(file+' missing explained page data');
            const data=JSON.parse(match[1]),select=page.locator('#part-select'),tabs=page.getByRole('tab');
            const expectedIds=['start',...data.tabs.map(t=>t.id),'notes'];
            if(await select.locator('option').count()!==expectedIds.length||await tabs.count()!==expectedIds.length)
              throw Error(file+' part selector does not match the actual parts');
            if(await page.locator('.pack-home').getAttribute('href')!=='../../../index.html'||
               new URL('../../../index.html',url).href!==origin+'/index.html')
              throw Error(file+' Study Hub return does not resolve offline');
            for(const [w,h] of [[360,640],[412,915],[601,962],[962,601],[1366,768]]){
              await page.setViewportSize({width:w,height:h});
              for(const dark of [false,true]){
                if(await page.locator('body').evaluate(e=>e.classList.contains('dark'))!==dark)
                  await page.locator('#theme').click();
                for(let i=0;i<expectedIds.length;i++){
                  await select.selectOption(String(i));
                  const id=expectedIds[i],panel=page.locator('#panel-'+id);
                  if(!await panel.isVisible()||await page.locator('#tab-'+id).getAttribute('aria-selected')!=='true'||
                     await select.inputValue()!==String(i)||await page.locator('section[role=tabpanel].on').count()!==1)
                    throw Error(file+' selector routed to the wrong part '+id);
                  if(i>0&&i<expectedIds.length-1){
                    const t=data.tabs[i-1];
                    if(await panel.locator('article[data-learn-number]').count()!==t.cards.length)
                      throw Error(file+' Learn cards missing '+id);
                    const expectedVisuals=t.cards.flatMap(c=>Array.from((c.html+c.example).matchAll(/data-teaching-visual="([^"]+)"/g),m=>m[1]));
                    const figures=panel.locator('figure[data-teaching-visual]');
                    if(await figures.count()!==expectedVisuals.length)throw Error(file+' teaching visual count '+id);
                    const actualIds=await figures.evaluateAll(items=>items.map(f=>f.dataset.teachingVisual));
                    if(JSON.stringify(actualIds)!==JSON.stringify(expectedVisuals))throw Error(file+' teaching visual IDs not source-matched '+id);
                    const graphicProblem=await figures.evaluateAll(items=>{
                      for(const f of items){
                        const b=f.getBoundingClientRect();
                        if(b.width<120||b.height<80||f.scrollWidth>f.clientWidth+1||b.left<0||b.right>innerWidth+1)
                          return 'figure out of bounds '+f.dataset.teachingVisual;
                        if(!f.querySelector('figcaption')?.textContent.trim()||
                           f.dataset.verifiedBy!=='image'||!f.dataset.sourcePage)
                          return 'missing caption or verified source '+f.dataset.teachingVisual;
                        for(const r of f.querySelectorAll('[data-rtl-roles]')){
                          if(getComputedStyle(r).direction!=='rtl'||r.lang!=='ar')return 'Arabic diagram lost RTL or language';
                          const bb=r.getBoundingClientRect();
                          for(const token of r.children){
                            const t=token.getBoundingClientRect();if(t.left<bb.left-1||t.right>bb.right+1||token.scrollWidth>token.clientWidth+1)return 'Arabic token out of bounds';
                          }
                          const children=[...r.children];
                          for(let i=1;i<children.length;i++){
                            const p=children[i-1].getBoundingClientRect(),q=children[i].getBoundingClientRect();
                            if(Math.abs(p.top-q.top)<1&&p.left<q.left-1)return 'Arabic order reversed';
                          }
                        }
                        for(const a of f.querySelectorAll('span[lang="ar"]')){
                          if(a.dir!=='rtl'||getComputedStyle(a).direction!=='rtl')return 'Arabic phrase bidi incorrect';
                        }
                        for(const svg of f.querySelectorAll('svg')){
                          const r=svg.getBoundingClientRect();
                          if(r.width<100||r.height<50||r.left<b.left-1||r.right>b.right+1)
                            return 'SVG out of figure bounds '+f.dataset.teachingVisual;
                        }
                      }
                      return '';
                    });
                    if(graphicProblem)throw Error(file+' '+w+' '+graphicProblem);
                    if(t.quiz.length){
                      const meter=panel.locator('.question-position');
                      const values=await meter.evaluate(e=>[e.value,e.max]);
                      if(values[0]!==1||values[1]!==t.quiz.length)
                        throw Error(file+' question position meter incorrect '+id);
                    }
                  }
                  const issue=await page.evaluate(()=>{
                    if(document.documentElement.scrollWidth>innerWidth+1)return 'sideways scrolling';
                    const rail=document.getElementById('tabs'),active=rail.querySelector('[aria-selected=true]');
                    const a=active.getBoundingClientRect(),r=rail.getBoundingClientRect();
                    if(a.left<r.left-1||a.right>r.right+1)return 'current tab not visible in tab rail';
                    const ctl=document.getElementById('part-select').getBoundingClientRect();
                    if(ctl.width<100||ctl.height<43||ctl.left<0||ctl.right>innerWidth+1)return 'part selector out of bounds';
                    for(const c of document.querySelectorAll('section.on article.card')){
                      const b=c.getBoundingClientRect();
                      if(b.left<0||b.right>innerWidth+1)return 'Learn card out of bounds';
                    }
                    return '';
                  });
                  if(issue)throw Error(file+' '+id+' width '+w+' '+(dark?'dark':'light')+' '+issue);
                }
              }
            }
            await page.setViewportSize({width:360,height:640});
            const firstQuiz=data.tabs.findIndex(t=>t.quiz.length>1);
            if(firstQuiz>=0){
              const tab=firstQuiz+1,id=expectedIds[tab],practice=page.locator('#practice-'+id);
              await select.selectOption(String(tab));
              await page.locator('#panel-'+id+' .jump').click();
              await practice.getByRole('button',{name:'Next question',exact:true}).click();
              if(await practice.locator('.question-position').evaluate(e=>e.value)!==2)
                throw Error(file+' position indicator failed to advance');
              await page.reload();
              const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),data.key);
              if(saved.tab!==tab||saved.pos[id]!==1||Object.keys(saved.first).length!==0||
                 await select.inputValue()!==String(tab)||await practice.locator('.question-position').evaluate(e=>e.value)!==2)
                throw Error(file+' position/part persistence altered score data');
              await practice.getByRole('button',{name:'Previous question',exact:true}).click();
              if(await practice.locator('.question-position').evaluate(e=>e.value)!==1)
                throw Error(file+' question position did not move back');
            }
            await select.selectOption('1');
            await tabs.nth(1).focus();await page.keyboard.press('ArrowRight');
            if(await select.inputValue()!=='2'||await tabs.nth(2).getAttribute('aria-selected')!=='true'||
               !await tabs.nth(2).evaluate(e=>document.activeElement===e))throw Error(file+' keyboard tab rail failed');
            await page.keyboard.press('Home');
            if(await select.inputValue()!=='0')throw Error(file+' tab rail Home failed');
            await page.keyboard.press('End');
            if(await select.inputValue()!==String(expectedIds.length-1))throw Error(file+' tab rail End failed');
            if(relative==='grade-5/english/packs/mid-year-explained.html'){
              await select.selectOption('0');
              const school=page.getByRole('button',{name:'SCHOOL REVISION SHEET · Paper 1 grammar',exact:true});
              if(!await school.isVisible())throw Error(file+' school sheet shortcut missing');
              await school.click();
              if(await select.inputValue()!=='6'||!data.tabs[5].title.includes('School-issued revision sheet'))
                throw Error(file+' school sheet shortcut opened wrong source');
              await select.selectOption('0');
              for(const [name,part] of [['Paper 2: Fiction reading','7'],['Paper 2: Vocabulary','8'],['Paper 2: Narrative writing','9']]){
                await page.getByRole('button',{name,exact:true}).click();
                if(await select.inputValue()!==part)throw Error(file+' Paper 2 preparation shortcut opened wrong part');
                await select.selectOption('0');
              }
              await select.selectOption(String(expectedIds.length-1));
            }
            if(relative==='grade-5/english/packs/mid-year-explained.html'||relative==='grade-6/english/packs/mid-year-explained.html'){
              await page.locator('.pack-home').click();await page.waitForURL(origin+'/index.html');await page.goBack();
              if(await select.inputValue()!==String(expectedIds.length-1))throw Error(file+' actual Study Hub return/back lost saved part');
            }

            const visualCount=data.tabs.reduce((n,t)=>n+t.cards.reduce((m,c)=>m+Array.from((c.html+c.example).matchAll(/data-teaching-visual="/g)).length,0),0);
            if(relative==='grade-5/mathematics/packs/term-1-explained.html'||relative==='grade-6/mathematics/packs/term-1-explained.html'||relative==='grade-5/science/packs/term-1-explained.html'||relative==='grade-5/arabic/packs/term-1-grammar-explained.html'||relative==='grade-6/arabic/packs/term-1-revision-explained.html'||relative==='grade-5/social-studies/packs/term-1-explained.html'||relative==='grade-5/computer/packs/term-1-explained.html'||relative==='grade-6/computer/packs/term-1-explained.html'||relative==='grade-5/german/packs/term-1-explained.html'||relative==='grade-5/english/packs/ol-term-1-explained.html'){
              const science=relative==='grade-5/science/packs/term-1-explained.html',arabic=relative.includes('/arabic/'),social=relative.includes('/social-studies/'),ict=relative.includes('/computer/'),german=relative.includes('/german/'),ol=relative.includes('/ol-term-1-explained');
              const expected=german||ict?10:ol?8:science?16:social?12:arabic?(relative.startsWith('grade-5/')?9:12):relative.startsWith('grade-5/')?14:12;
              if(ol){
                const unit6=data.tabs.find(t=>t.id==='unit-6');
                if(!unit6||unit6.quiz.length!==0||!unit6.title.includes('unscored textbook practice')||
                  unit6.cards.some(c=>(c.html+c.example).includes('data-teaching-visual='))||
                  !(await page.locator('.exam').textContent()).includes('Monday 11 January 2027, 8:30–10:00. School-confirmed scope: Units 1–6'))
                  throw Error(file+' confirmed Unit 6 must stay unscored with textbook-only practice');
              }
              if(ict&&relative.startsWith('grade-5/')){
                const card=data.tabs.find(t=>t.id==='accessories')?.cards[3];
                if(!card?.html.includes('From byte to kilobyte and onward')||card.html.includes('Each step up is 1024 times the step below.')||!card.html.includes('Eight bits make one byte'))throw Error(file+' storage ladder contradiction');
              }
              if(arabic){
                const g=relative.startsWith('grade-5/')?5:6,source=JSON.parse(fs.readFileSync('tools/source/explained/g'+g+'-arabic.json','utf8'));
                for(const t of source.tabs){
                  const built=data.tabs.find(x=>x.id===t.id);
                  if(!built||t.learn.length!==built.cards.length||t.learn.some((card,i)=>card.html!==built.cards[i].html))
                    throw Error(file+' Arabic canonical Learn mismatch '+t.id);
                }
              }
              if(science){
                if(data.tabs.some(t=>t.cards.some(c=>c.html.includes('>undefined</details>'))))throw Error(file+' malformed self-check');
                const a=data.tabs[0].cards[1].html,b=data.tabs[6].cards[2].html;
                for(const s of ['Bones are hard supports; muscles pull them.'])if(!a.includes(s))throw Error(file+' lost bone answer');
                for(const s of ['Camel and cat give birth; frog and the snake example lay eggs.','What is reproduction?</','Producing new individuals of the same kind.','Protect wildlife and help species continue.','Ras Mohammed and White Desert National Parks.']){
                  if(s==='What is reproduction?</'){if(!b.includes('What is reproduction?<details>'))throw Error(file+' reproduction question missing');}
                  else if(!b.includes(s))throw Error(file+' paired self-check missing '+s);
                }
              }
              if(visualCount!==expected)throw Error(file+' unexpected teaching visual count');
              const ti=data.tabs.findIndex(t=>t.quiz.some((q,i)=>i<t.quiz.length-1&&q.card!=null&&(t.cards[q.card].html+t.cards[q.card].example).includes('data-teaching-visual=')));
              if(ti<0)throw Error(file+' no worked visual linked to practice');
              const t=data.tabs[ti],qi=t.quiz.findIndex((q,i)=>i<t.quiz.length-1&&q.card!=null&&(t.cards[q.card].html+t.cards[q.card].example).includes('data-teaching-visual='));
              await select.selectOption(String(ti+1));
              const box=page.locator('#practice-'+t.id),q=t.quiz[qi],next=t.quiz[qi+1];
              await page.locator('#panel-'+t.id+' .jump').click();
              for(let i=0;i<qi;i++)await box.getByRole('button',{name:'Next question',exact:true}).click();
              const wrong=(q.answer+1)%q.options.length,check=box.getByRole('button',{name:'Check my answer',exact:true});
              await box.locator('.opts button').nth(wrong).click();await check.click();
              if(!await box.locator('.feedback.no .why').isVisible())throw Error(file+' wrong answer feedback missing');
              await box.getByRole('button',{name:'Go back to the lesson card',exact:true}).click();
              const card=page.locator('#card-'+t.id+'-'+q.card);
              if(!await card.locator('figure[data-teaching-visual]').isVisible()||
                 !await card.locator('h3').evaluate(e=>document.activeElement===e))
                throw Error(file+' wrong answer did not return to the visual explanation');
              await box.getByRole('button',{name:'Try this question again',exact:true}).click();
              await box.locator('.opts button').nth(q.answer).click();await check.click();
              if(!await box.locator('.feedback.ok .why').isVisible())throw Error(file+' retry correct explanation missing');
              await box.getByRole('button',{name:'Next question',exact:true}).click();
              await box.locator('.opts button').nth(next.answer).click();await check.click();
              if(!await box.locator('.feedback.ok .why').isVisible())throw Error(file+' independent correct feedback missing');
              await page.reload();
              const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),data.key);
              if(saved.first[q.id]?.ok!==false||saved.first[q.id]?.c!==wrong||saved.first[next.id]?.ok!==true||
                 saved.pos[t.id]!==qi+1)throw Error(file+' visual feedback altered first-attempt scores');
              console.log(file+': '+visualCount+' source-matched visual maps; wrong → worked visual → retry right → next right → reload preserved first attempts');
            }
            console.log(file+': '+data.tabs.length+' parts, '+visualCount+' teaching visuals; all selector routes, numbered cards, active rail, 5 widths x 2 themes, keyboard, local position/persistence and hub link passed');
            await page.evaluate(key=>localStorage.removeItem(key),data.key);
            await page.setViewportSize({width,height});await page.reload();
          }
          // Regression: click the actual explanation-card read-aloud control.
          // These two packs exercise the shared template without slowing every page.
          if(relative==='grade-5/english/packs/mid-year-explained.html'||relative==='grade-6/english/packs/mid-year-explained.html'){
            // Confirmed exam Visual Recap maps: actual shortcuts, all maps at phone/tablet/laptop
            // widths, both colour themes, and unchanged first-attempt practice semantics.
            // Test only these two packs, once per run, before the existing speech check.
            if(width===390){
              const gradeNo=relative.startsWith('grade-5/')?5:6;
              const exam=await page.locator('.exam').textContent();
              if(!exam.includes('Paper '+(gradeNo===5?2:1)+': Wednesday 30 December 2026, 8:30–11:00')||
                !exam.includes('Paper '+(gradeNo===5?1:2)+': Monday 4 January 2027, 8:30–10:30'))
                throw Error(file+' official A-Level exam times or paper order mismatch');
              const input=JSON.parse(fs.readFileSync('tools/source/explained/g'+gradeNo+'-english.json','utf8'));
              const dataMatch=fs.readFileSync(file,'utf8').match(/var DATA=(.*?);\n/);
              if(!dataMatch) throw Error(file+' missing generated study data');
              const data=JSON.parse(dataMatch[1]);
              const mapCounts=gradeNo===5?{fiction:4,vocabulary:1,writing:4}:{nonfiction:3,'grammar-tenses':2,'grammar-sentences':3,essay:3};
              for(const t of input.tabs){
                const built=data.tabs.find(x=>x.id===t.id);
                if(!built||t.learn.length!==built.cards.length||t.learn.some((c,i)=>c.html!==built.cards[i].html))
                  throw Error(file+' source/generated Learn card mismatch '+t.id);
              }
              for(const [w,h] of [[360,640],[412,915],[601,962],[962,601],[1366,768]]){
                await page.setViewportSize({width:w,height:h});
                for(const dark of [false,true]){
                  if(await page.locator('body').evaluate(e=>e.classList.contains('dark'))!==dark)
                    await page.locator('#theme').click();
                  for(const [id,n] of Object.entries(mapCounts)){
                    await page.locator('#tab-start').click();
                    const index=input.tabs.findIndex(t=>t.id===id)+1;
                    const shortcut=page.locator('[aria-label="Confirmed exam revision shortcuts"] button[data-goto="'+index+'"]');
                    await shortcut.click();
                    const panel=page.locator('#panel-'+id);
                    if(!await panel.isVisible()||await page.locator('#tab-'+id).getAttribute('aria-selected')!=='true')
                      throw Error(file+' incorrect confirmed exam shortcut '+id);
                    const maps=panel.locator('figure[data-study-map="true"]');
                    if(await maps.count()!==n) throw Error(file+' visual map count mismatch '+id);
                    const problem=await maps.evaluateAll(figures=>{
                      for(const f of figures){
                        const r=f.getBoundingClientRect();
                        if(r.width<100||r.height<100||f.scrollWidth>f.clientWidth+1)
                          return 'figure overflows or collapsed';
                        const cap=f.querySelector('figcaption');
                        if(!cap||cap.textContent.trim().length<18) return 'missing visual recap caption';
                        const nodes=f.querySelectorAll('div[style*="min-width:0"]');
                        if(nodes.length<2) return 'map has fewer than two concept nodes';
                        for(const node of nodes){
                          const b=node.getBoundingClientRect();
                          if(b.width<80||b.left<r.left-1||b.right>r.right+1||node.scrollWidth>node.clientWidth+1||!node.textContent.trim())
                            return 'concept node out of bounds or empty';
                        }
                        for(const svg of f.querySelectorAll('svg')){
                          const b=svg.getBoundingClientRect();
                          if(b.width<100||b.height<35||b.left<r.left-1||b.right>r.right+1)
                            return 'SVG out of figure bounds';
                        }
                      }
                      return document.documentElement.scrollWidth>innerWidth+1?'page sideways scrolling':'';
                    });
                    if(problem) throw Error(file+' '+id+' width '+w+' '+(dark?'dark':'light')+' '+problem);
                  }
                }
              }
              await page.setViewportSize({width:360,height:640});
              const id=gradeNo===5?'fiction':'nonfiction',t=input.tabs.find(x=>x.id===id);
              await page.locator('#tab-start').click();
              await page.locator('[aria-label="Confirmed exam revision shortcuts"] button[data-goto="'+(input.tabs.indexOf(t)+1)+'"]').click();
              const practice=page.locator('#practice-'+id),check=practice.getByRole('button',{name:'Check my answer',exact:true});
              await page.locator('#panel-'+id+' .jump').click();
              const answer=q=>q.type==='tf'?(q.answer?0:1):q.answer;
              const first=answer(t.quiz[0]),wrong=(first+1)%data.tabs.find(x=>x.id===id).quiz[0].options.length;
              await practice.locator('.opts button').nth(wrong).click();
              await check.click();
              if(!await practice.locator('.feedback.no .why').isVisible()) throw Error(file+' wrong feedback did not explain');
              await practice.getByRole('button',{name:'Go back to the lesson card',exact:true}).click();
              await practice.getByRole('button',{name:'Try this question again',exact:true}).click();
              await practice.locator('.opts button').nth(first).click();
              await check.click();
              if(!await practice.locator('.feedback.ok .why').isVisible()) throw Error(file+' retry feedback did not explain');
              await practice.getByRole('button',{name:'Next question',exact:true}).click();
              await practice.locator('.opts button').nth(answer(t.quiz[1])).click();
              await check.click();
              if(!await practice.locator('.feedback.ok .why').isVisible()) throw Error(file+' first-time correct feedback did not explain');
              await page.reload();
              const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),data.key);
              if(!saved||saved.first[t.quiz[0].id]?.c!==wrong||saved.first[t.quiz[0].id]?.ok!==false||saved.first[t.quiz[1].id]?.ok!==true||
                 saved.pos[id]!==1||await page.locator('#tab-'+id).getAttribute('aria-selected')!=='true'||
                 !await page.locator('#practice-'+id+' .qcount').textContent().then(s=>s.includes('Question 2 of')))
                throw Error(file+' first-attempt / position persistence failed');
              console.log(file+': '+Object.values(mapCounts).reduce((a,b)=>a+b,0)+' source-matched maps, all exam shortcuts, 5 widths x 2 themes, wrong/retry/right/reload passed');
              await page.evaluate(key=>localStorage.removeItem(key),data.key);
              await page.setViewportSize({width,height});
              await page.reload();
            }
            await page.getByRole('tab').nth(1).click();
            const card=page.locator('article.card:visible').first();
            await card.waitFor();
            await page.evaluate(()=>{
              window.__spokenForTest=[];
              window.SpeechSynthesisUtterance=function(text){this.text=text;};
              Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{
                cancel(){window.__spokenForTest=[];},
                speak(u){window.__spokenForTest.push({text:u.text,lang:u.lang});}
              }});
            });
            const read=card.getByRole('button',{name:'Read this card aloud',exact:true});
            await read.click();
            const baseline=await page.evaluate(()=>window.__spokenForTest);
            if(!baseline.length) throw Error(file+' no speech for standard card');
            await card.evaluate(e=>e.insertAdjacentHTML('beforeend',`
              <p>ORDINARY_EN <span lang="ar">عربي واضح</span> <span lang="de">Guten Morgen</span>.</p>
              <details data-speech-test="closed"><summary>CLOSED_SUMMARY <span>NESTED_TITLE</span></summary><p>LEAK_CLOSED_BODY</p><summary>LEAK_SECOND_SUMMARY</summary></details>
              <details open><summary>OPEN_SUMMARY</summary><p>OPEN_BODY</p><details><summary>INNER_SUMMARY</summary><p>LEAK_INNER_CLOSED</p></details><details open><summary>OPEN_INNER_SUMMARY</summary><p>OPEN_INNER_BODY</p></details></details>
              <details><summary>OUTER_CLOSED_SUMMARY</summary><details open><summary>LEAK_OPEN_INSIDE_CLOSED_TITLE</summary><p>LEAK_OPEN_INSIDE_CLOSED_BODY</p></details></details>
              <details>LEAK_NO_SUMMARY</details><details><p>LEAK_BEFORE_SUMMARY</p><summary>LATER_SUMMARY</summary><div>LEAK_AFTER_SUMMARY</div></details>
              <p hidden>LEAK_HIDDEN</p><details open hidden><summary>LEAK_HIDDEN_DETAIL</summary><p>LEAK_HIDDEN_BODY</p></details>
              <details><summary>VISIBLE_TITLE <span hidden>LEAK_HIDDEN_SUMMARY_TEXT</span></summary><div>LEAK_CLOSED_EXTRA_BODY</div></details>
              <button>LEAK_BUTTON</button><span class="src">LEAK_CITATION</span><p>FINAL_ORDINARY</p>`));
            await read.click();
            let spoken=await page.evaluate(()=>window.__spokenForTest);
            const joined=items=>items.map(x=>x.text).join('');
            let speech=joined(spoken);
            if(!speech.startsWith(joined(baseline))) throw Error(file+' changed ordinary card speech');
            if(speech.includes('LEAK_')) throw Error(file+' spoke hidden answer: '+speech.match(/LEAK_[A-Z_]+/)?.[0]);
            for(const token of ['ORDINARY_EN','CLOSED_SUMMARY','NESTED_TITLE','OPEN_SUMMARY','OPEN_BODY','INNER_SUMMARY','OPEN_INNER_SUMMARY','OPEN_INNER_BODY','OUTER_CLOSED_SUMMARY','LATER_SUMMARY','VISIBLE_TITLE','FINAL_ORDINARY']){
              if(!speech.includes(token)) throw Error(file+' omitted visible speech: '+token);
            }
            if(!spoken.some(x=>x.lang==='ar-EG'&&x.text.includes('عربي واضح'))||!spoken.some(x=>x.lang==='de-DE'&&x.text.includes('Guten Morgen'))||!spoken.some(x=>x.lang==='en-GB'&&x.text.includes('ORDINARY_EN'))) throw Error(file+' changed speech language');
            await card.locator('[data-speech-test="closed"] > summary').first().click();
            await read.click();
            spoken=await page.evaluate(()=>window.__spokenForTest);
            speech=joined(spoken);
            if(!speech.includes('LEAK_CLOSED_BODY')||speech.includes('LEAK_INNER_CLOSED')||speech.includes('LEAK_HIDDEN')) throw Error(file+' read-aloud did not respect changed disclosure state');
            console.log(file+': read-aloud disclosure and language checks passed at '+width);
          }
          const scored=page.locator('fieldset[data-item]');
          if(await scored.count()){
            const field=scored.first(), index=await field.getAttribute('data-item');
            const answer=await page.evaluate(i=>items[i].answer,index);
            const buttons=field.locator('button');
            const wrong=(answer+1)%await buttons.count();
            await buttons.nth(wrong).click();
            await buttons.nth(answer).click();
            const firstTry=await page.locator('#score').textContent();
            if(firstTry!=='First try: 0 of 1') throw Error(file+' unexpected score before reload '+firstTry);
            await page.reload();
            const result=await page.locator('#score').textContent();
            if(result!=='First try: 0 of 1') throw Error(file+' unexpected first-try score '+result);
            const misses=JSON.parse(await page.locator('textarea').inputValue());
            if(misses.length!==1) throw Error(file+' missing first-try export');
          }
          if(errors.length||issue) throw Error(file+' '+[issue,...errors].join(' '));
        }
      } catch(err){
        if(!firstErr) firstErr=err;
      } finally {
        await ctx.close();
      }
    };
    await Promise.all(Array.from({length:workerCount},()=>runWorker()));
    if(firstErr) throw firstErr;
  }
  console.log(files.length+' offline pages passed at 390 and 820 pixels (concurrency '+Math.min(concurrency,files.length)+')');
} finally {await browser.close();}
