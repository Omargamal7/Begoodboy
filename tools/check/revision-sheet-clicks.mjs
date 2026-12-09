// Click-through test for pages built by tools/build/revision-sheet.mjs.
// Usage: node tools/check/revision-sheet-clicks.mjs <built-html> [...]
// For each page at 390x844 and 820x1180: step through every screen, check for
// sideways scrolling, answer every scored question wrong then right, check the
// feedback, confirm the saved progress survives a reload, and fail on any page error.
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const files=process.argv.slice(2);
if(!files.length) throw Error('Usage: node tools/check/revision-sheet-clicks.mjs <html> [...]');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||process.env.PW_EXECUTABLE_PATH||undefined});
const failures=[];
try{
  for(const file of files){
    for(const width of [390,820]){
      const label=path.basename(file)+' @'+width;
      const page=await browser.newPage({viewport:{width,height:width===390?844:1180}});
      const problems=[];
      page.on('pageerror',e=>problems.push('page error: '+e.message));
      page.on('console',m=>{if(m.type()==='error')problems.push('console error: '+m.text());});
      await page.route(/^https?:/,r=>r.abort());
      await page.goto(pathToFileURL(path.resolve(file)).href);
      // The engine runs inside a closure, so read the data block it was built from.
      const D=await page.evaluate(()=>JSON.parse(document.getElementById('sheet-data').textContent));
      const allItems=D.parts.flatMap(p=>p.items);
      const byStem=new Map(allItems.map(i=>[i.stem,i]));
      const meta={key:D.meta.storageKey,total:allItems.length};
      const scored=allItems.filter(i=>i.type!=='think').length;
      const thinking=allItems.length-scored;

      // Theme button and read-aloud controls, once, on the first screen.
      if(await page.locator('#theme').count()){
        const before=await page.evaluate(()=>document.documentElement.dataset.theme||'');
        await page.locator('#theme').click();
        const after=await page.evaluate(()=>document.documentElement.dataset.theme||'');
        if(before===after) problems.push('theme button did not change the theme');
        await page.locator('#theme').click();
      }

      let steps=0,itemsSeen=0,ended=false;
      while(steps++<400){
        if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)){
          problems.push('sideways scrolling at step '+steps);break;
        }
        if(await page.getByText('You have reached the end').count()){ended=true;break;}
        const stem=await page.locator('#qb .qstem').count()
          ? (await page.locator('#qb .qstem').first().textContent()).trim() : '';
        if(stem){
          const it=byStem.get(stem);
          if(!it){problems.push('question on screen is not in the data: '+stem);break;}
          itemsSeen++;
          if(it.type==='think'){
            await page.locator('#showmodel').click();
          }else{
            const wrong=(it.answer+1)%it.options.length;
            await page.locator('label.opt').nth(wrong).click();
            await page.locator('#check').click();
            if(!(await page.locator('.fb-try').count())) problems.push('no "not yet" feedback for a wrong answer: '+it.id);
            await page.locator('#retry').click();
            await page.locator('label.opt').nth(it.answer).click();
            await page.locator('#check').click();
            if(!(await page.locator('.fb-ok').count())) problems.push('no "correct" feedback for the right answer: '+it.id);
          }
        }
        const next=page.locator('#next');
        if(await next.isDisabled()){problems.push('Next is disabled at step '+steps);break;}
        await next.click();
      }
      if(!ended) problems.push('did not reach the end of the sheet (steps '+steps+')');
      if(itemsSeen!==allItems.length) problems.push('visited '+itemsSeen+' question screens, expected '+allItems.length);

      // Saved progress must survive a reload.
      const saved=await page.evaluate(k=>localStorage.getItem(k),meta.key).catch(()=>null);
      if(!saved) problems.push('no progress saved under '+meta.key);
      await page.reload();
      const kept=await page.evaluate(k=>localStorage.getItem(k),meta.key).catch(()=>null);
      if(kept!==saved) problems.push('progress changed after reload');

      // Read-aloud must not throw: press the first Read button if there is one.
      if(await page.locator('.readbtn').count()){
        await page.locator('.readbtn').first().click().catch(()=>{});
        await page.locator('#stop').click().catch(()=>{});
      }
      await page.close();
      if(problems.length){failures.push(label+': '+problems.join(' | '));}
      console.log(label+': '+(problems.length?'FAILED':'ok')+' ('+steps+' steps, '+itemsSeen+' question screens: '+scored+' scored, '+thinking+' thinking)');
    }
  }
}finally{await browser.close();}
if(failures.length){throw Error(failures.join('\n'));}
console.log('revision sheet click-through passed for '+files.length+' page(s) at 390 and 820 pixels');
