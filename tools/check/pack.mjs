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
const positional=[];
for(let i=0;i<args.length;i++){
  const a=args[i];
  if(a==='--from-catalog'){fromCatalog=true;}
  else if(a==='--grade'){grade=args[++i]||null;}
  else if(a==='--concurrency'){concurrency=Number(args[++i]);}
  else if(a.startsWith('--concurrency=')){concurrency=Number(a.slice('--concurrency='.length));}
  else{positional.push(a);}
}
if(!Number.isInteger(concurrency)||concurrency<1||concurrency>4){
  throw Error('Invalid --concurrency (expected integer 1..4)');
}
let files=[];
if(fromCatalog){
  const catalog=JSON.parse(fs.readFileSync('docs/indexes/catalog.json','utf8'));
  files=(catalog.learnerPages||[]).filter(p=>!grade||p.startsWith(grade+'/'));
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
