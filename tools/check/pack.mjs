import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const args=process.argv.slice(2);
let files=[];
if(args.includes('--from-catalog')){
  const catalog=JSON.parse(fs.readFileSync('docs/indexes/catalog.json','utf8'));
  const gIdx=args.indexOf('--grade');
  const grade=gIdx>=0?args[gIdx+1]:null;
  files=(catalog.learnerPages||[]).filter(p=>!grade||p.startsWith(grade+'/'));
}else{
  files=args;
}
if(!files.length) throw Error('Usage: node tools/check/pack.mjs [--from-catalog [--grade grade-5|grade-6]] | <html-file> [...]');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM || process.env.PW_EXECUTABLE_PATH});
try {
  for(const width of [390,820]){
    const page=await browser.newPage({viewport:{width,height:width===390?844:1180}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('requestfailed',r=>errors.push(r.url()));
    await page.route(/^https?:/,r=>r.abort());
    for(const file of files){
      if(!fs.statSync(file).isFile()) throw Error('Missing '+file);
      await page.goto(pathToFileURL(path.resolve(file)).href);
      const issue=await page.evaluate(async()=>{
        if(!document.title || !document.body.innerText.trim()) return 'empty page';
        if(document.documentElement.scrollWidth>innerWidth+1) return 'sideways scrolling';
        for(const img of document.images){
          img.loading='eager';
          try {await img.decode();} catch {return 'unreadable image '+img.getAttribute('src');}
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
        await page.reload();
        const result=await page.locator('#score').textContent();
        if(result!=='First try: 0 of 1') throw Error(file+' unexpected first-try score '+result);
        const misses=JSON.parse(await page.locator('textarea').inputValue());
        if(misses.length!==1)throw Error(file+' missing first-try export');
      }
      if(errors.length||issue) throw Error(file+' '+[issue,...errors].join(' '));
    }
    await page.close();
  }
  console.log(files.length+' offline pages passed at 390 and 820 pixels');
} finally {await browser.close();}
