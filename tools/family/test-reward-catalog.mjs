// Validate the exact staged marker whitelist against the actual staged source data.
import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import {execFileSync} from 'node:child_process';import {createHash} from 'node:crypto';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'study-reward-catalog-'));
try{
 for(const grade of [5,6]){
  const root=path.join(tmp,'g'+grade);execFileSync(process.execPath,['tools/build/stage-pages.mjs','--out',root,'--site','g'+grade],{env:{...process.env,G5_URL:'https://g5a.pages.dev/',G6_URL:'https://g6f.pages.dev/'}});
  const catalog=JSON.parse(fs.readFileSync(path.join(root,'app/family/catalog.json'))),reward=JSON.parse(fs.readFileSync(path.join(root,'app/family/reward-catalog.json')));assert.equal(reward.version,1);let n=0;
  for(const [rel,definition] of Object.entries(catalog.scored)){
   const html=fs.readFileSync(path.join(root,rel),'utf8'),allowed=reward.scored[rel];const marker=[...html.matchAll(/\/\*BGB_REWARD_IDS_V1\*\/([^\n]*?\])\.includes\(/g)];
   if(!allowed){assert.equal(marker.length,0,rel);continue;}
   assert.equal(marker.length,1,rel);const ids=JSON.parse(marker[0][1]);assert.equal(new Set(ids).size,ids.length,rel);
   const expected=definition.type==='basic'?Object.keys(allowed).map(id=>definition.questions[id].index):Object.keys(allowed);
   assert.deepEqual(ids,expected,rel);
   let questions;
   if(definition.type==='explained'){const d=JSON.parse(html.match(/var DATA=(.+);\r?\n/)[1]);questions=d.tabs.flatMap(t=>t.quiz);assert.match(html,/store\.first\[q\.id\]=\{c:chosen,ok:right,rewardV:/);}
   else if(definition.type==='revision'){const d=JSON.parse(html.match(/<script[^>]*id="sheet-data"[^>]*>([\s\S]*?)<\/script>/)[1]);questions=d.parts.flatMap(t=>t.items);assert.match(html,/firstChoice:prev\.first===undefined\?choice:prev\.firstChoice/);}
   else if(definition.type==='basic'){questions=JSON.parse(html.match(/const items=(.+);\r?\n/)[1]).map((q,i)=>({...q,id:i+'-'+createHash('sha256').update(q.prompt).digest('hex').slice(0,16)}));assert.match(html,/choice:Number\(e\.target\.dataset\.answer\),rewardV:/);}
   else throw Error('Unknown renderer '+definition.type);
   const map=new Map(questions.map(q=>[q.id,q]));for(const [id,[count,answer]] of Object.entries(allowed)){
    const q=map.get(id);assert(q&&['mcq','tf'].includes(q.type),rel+' '+id);assert.equal(answer,q.answer,rel+' '+id);assert.equal(count,q.type==='tf'&&definition.type!=='explained'?2:q.options?.length,rel+' '+id);assert(answer>=0&&answer<count);assert(Object.hasOwn(definition.questions,id));n++;
   }
  }
  // No payload with reward markers on any unsupported page, no duplicated or other-grade IDs.
  for(const [rel,allowed] of Object.entries(reward.scored))assert(rel.startsWith('grade-'+grade+'/')&&Object.hasOwn(catalog.scored,rel)&&Object.keys(allowed).length>0,rel);
  console.log('Grade',grade,'checked',Object.keys(reward.scored).length,'actual eligible pages and',n,'exact marked IDs/options/answers');
 }
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
