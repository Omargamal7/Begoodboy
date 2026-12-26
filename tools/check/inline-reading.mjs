import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium }=createRequire(import.meta.url)('playwright');
const files=[
 ['grade-5/english/packs/mid-year-reading-vocabulary.html',14,59,'Living Better, Thanks to Inventions!'],
 ['grade-6/english/packs/mid-year-nonfiction-reading.html',4,45,'Deserts and People']
];
const origin='http://study-hub.test';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM});
try{
 for(const [width,height] of [[360,640],[412,915],[601,962],[962,601],[1366,768]])for(const [file,count,linkCount,title] of files){
  const ctx=await browser.newContext({viewport:{width,height},offline:false});
  const page=await ctx.newPage();
  const faults=[];
  page.on('pageerror',e=>faults.push(e.message));
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin!==origin){faults.push(u.href);return route.abort();}
   if(u.pathname!=='/'+file){faults.push(u.href);return route.abort();}
   return route.fulfill({path:path.resolve(file),contentType:'text/html'});
  });
  await page.goto(origin+'/'+file);
  const panels=page.locator('.reading-panel');
  assert.equal(await panels.count(),count);
  assert.equal(await page.locator('.reading-cite').count(),linkCount);
  assert.equal(await page.locator('.reading-panel[open]').count(),0);
  assert.ok(await page.locator('.reading-panel summary').allTextContents().then(t=>t.includes(title)));
  const first=page.locator('fieldset .reading-cite').first();
  const field=first.locator('xpath=ancestor::fieldset');
  const i=Number(await field.getAttribute('data-item'));
  const id=(await first.getAttribute('href')).slice(1);
  const panel=page.locator('#'+id);
  await first.click();
  assert.equal(new URL(page.url()).hash,'#'+id);
  assert.ok(await panel.evaluate(el=>el.open));
  assert.ok(await panel.locator('.reading-text').first().isVisible());
  assert.ok(await panel.locator('.reading-text').first().innerText().then(t=>t.length>100));
  const original=await panel.locator('a[href*=".pdf#page="]').first().getAttribute('href');
  assert.match(original,/\.pdf#page=\d+$/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'open reader overflows viewport');
  assert.equal(await page.locator('#score').innerText(),'First try: 0 of 0');
  await panel.locator('a[href="#reading-practice"]').click();
  const correct=await page.evaluate(i=>items[i].answer,i);
  const wrong=(correct+1)%await field.locator('button[data-answer]').count();
  await field.locator('button[data-answer="'+wrong+'"]').click();
  assert.equal(await page.locator('#score').innerText(),'First try: 0 of 1');
  await field.locator('button[data-answer="'+correct+'"]').click();
  assert.equal(await page.locator('#score').innerText(),'First try: 0 of 1');
  await page.reload();
  assert.equal(await page.locator('#score').innerText(),'First try: 0 of 1');
  assert.equal(faults.length,0,JSON.stringify(faults));
  await ctx.close();
  console.log(width+'×'+height+' '+file+': inline passage, original link, return, score persistence passed');
 }
}finally{await browser.close();}
