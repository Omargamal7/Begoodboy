/* Verify every independent lesson offline at phone/tablet/laptop widths. */
'use strict';
const fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'../..'),pack=path.join(root,'build/packs/grade-6/science');
const links=JSON.parse(fs.readFileSync(path.join(pack,'lesson-list.json'),'utf8'));
(async()=>{
 const browser=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
 const errors=[],requests=[],widths=[360,768,1280];
 const assert=(ok,message)=>{if(!ok)throw Error(message);};
 const fits=async (page,name)=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Overflow '+name);
 const qa=path.join(root,'build/qa/science');
 const shots=process.env.QA_SHOTS==='1';
 if(shots) fs.mkdirSync(qa,{recursive:true});
 const workerCount=Number(process.env.SCIENCE_WORKERS || 4);
 if(!Number.isInteger(workerCount)||workerCount<1||workerCount>8) throw Error('SCIENCE_WORKERS must be 1–8');
 async function openPage(context){
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
  await page.route(/^https?:/,r=>r.abort());
  return page;
 }
 async function checkMenu(page){
  for(const width of widths){
   await page.setViewportSize({width,height:900});
   await page.goto('file://'+path.join(pack,'START_HERE.html'));
   await fits(page,'menu '+width);
   if(shots&&width===360)await page.screenshot({path:path.join(qa,'all-lessons-menu.png'),fullPage:true});
  }
  await page.emulateMedia({colorScheme:'dark'});
  await page.setViewportSize({width:360,height:900});
  await page.goto('file://'+path.join(pack,'START_HERE.html'));
  await fits(page,'dark menu');
  if(shots)await page.screenshot({path:path.join(qa,'dark-menu.png'),fullPage:true});
 }
 async function checkLesson(page,x,width){
   await page.setViewportSize({width,height:900});
   const file='file://'+path.join(pack,x.file);await page.goto(file+'#'+x.id);await page.waitForSelector('#sit-1');await fits(page,x.id+' start '+width);
   assert((await page.evaluate(()=>Object.keys(window.LESSONS))).length===1,'Standalone has more than one lesson');
   const L=await page.evaluate(id=>JSON.parse(JSON.stringify(window.LESSONS[id])),x.id);
   assert(L.references.length===x.pages.length+x.exercisePages.length,'Missing book pages');
   await page.click('.source-pages summary');await page.locator('.source-pages img').evaluateAll(async imgs=>{for(const img of imgs){await img.decode();if(!img.naturalWidth)throw Error('Broken original page');}});await fits(page,x.id+' references');await page.click('.source-pages summary');
   for(let n=0;n<L.sittings.length;n++)if(L.sittings[n].parts.includes(3)){
    await page.click('#sit-'+(n+1));await page.click('#go');
    for(const sc of L.sittings[n].screens){const f=L.facts.find(z=>z.id===sc.id);await fits(page,x.id+' '+f.id+' '+width);await page.locator('.lesson-figure img').evaluateAll(async imgs=>{for(const img of imgs)await img.decode();});if(shots&&width===360&&f.figure)await page.screenshot({path:path.join(qa,x.id+'-'+f.id+'-figure.png'),fullPage:true});await page.click('#go');await page.click('#opt-'+f.pick.answer);await page.click('#fb #go');}
    await page.click('#card #go');
   }
   if(width===360){
    let recallShot=false;
    for(let n=0;n<L.sittings.length;n++){
     const screens=L.sittings[n].screens;if(screens.some(s=>s.type==='multi'))throw Error(x.id+' contains a multi-answer question');if(!screens.some(s=>s.type==='recall'))continue;
     await page.click('#sit-'+(n+1));await page.click('#go');
     for(const sc of screens){
      if(sc.type==='recall'){await page.click('#reveal');if(!recallShot){if(shots)await page.screenshot({path:path.join(qa,x.id+'-recall-answer.png'),fullPage:true});await page.click('#retry');await page.click('#go');await page.click('#reveal');recallShot=true;}await page.click('#matched');}
      else await page.click('#opt-'+(sc.answer===null?0:sc.type==='tf'?(sc.answer?0:1):sc.answer));
      await fits(page,x.id+' question');await page.click('#fb #go');
     }
     const scored=screens.filter(sc=>!sc.practice && sc.answer!=null && ['tf','mcq'].includes(sc.type)).length;
     const summary=await page.textContent('#card');
     assert(scored ? summary.includes('Right the first time'+scored+' of '+scored) : !summary.includes('Right the first time'),x.id+' incorrect score');
     await page.click('#card #go');
    }
   }
 }
 const tasks=widths.flatMap(width=>links.map(lesson=>({lesson,width})));
 let next=0, completed=0, failed=false;
 try{
  const menu=await browser.newContext();
  try{await checkMenu(await openPage(menu));}finally{await menu.close();}
  const workers=Array.from({length:Math.min(workerCount,tasks.length)}, async()=>{
   try{
    const context=await browser.newContext();
    try{
     const page=await openPage(context);
     while(!failed && next<tasks.length){
      const {lesson,width}=tasks[next++];
      try{await checkLesson(page,lesson,width);}
      catch(e){throw new Error(lesson.id+' at '+width+'px: '+e.message,{cause:e});}
      completed++;
     }
    }finally{await context.close();}
   }catch(e){failed=true;throw e;}
  });
  const results=await Promise.allSettled(workers);
  const failure=results.find(r=>r.status==='rejected');
  if(failure)throw failure.reason;
  assert(completed===tasks.length,'Not all lesson/width pairs were checked');
  assert(!errors.length,errors.join('\n'));
  assert(!requests.length,'External requests '+requests.length);
  console.log('Standalone lessons checked: '+links.length+'; widths: '+widths.join(', ')+'; external requests: 0; problems: 0');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
