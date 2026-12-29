// Generate local SQL files only. Never calls Cloudflare or any production DB.
// Apply additive migration, seed both disabled manifests before activation.
// Pass exact confirmed canonical deployment epoch for newly published packs.
import fs from 'node:fs';
import path from 'node:path';
import {examManifestVersion} from './exam-manifest-source.mjs';
const manifest=JSON.parse(fs.readFileSync(new URL('./exam-manifest.json',import.meta.url)));
const version=examManifestVersion(manifest);
const [out,cutoffArg,g5SinceArg,g6SinceArg=g5SinceArg]=process.argv.slice(2);
const captureUntil=1798667999,acceptUntil=1798927199;
const cutoff=Number(cutoffArg),sinceByGrade={5:Number(g5SinceArg),6:Number(g6SinceArg)};
if(!out||!Number.isSafeInteger(cutoff)||Object.values(sinceByGrade).some(s=>!Number.isSafeInteger(s)||cutoff<s||s<1798397340)||cutoff>Math.floor(Date.now()/1000)||cutoff>captureUntil)throw Error('Usage: node generate-exam-seed.mjs OUT HISTORICAL_CUTOFF_EPOCH VERIFIED_G5_NEW_PACK_DEPLOYMENT_EPOCH [VERIFIED_G6_NEW_PACK_DEPLOYMENT_EPOCH]');
const lit=x=>x===null||x===undefined?'NULL':typeof x==='number'?String(x):"'"+String(x).replaceAll("'","''")+"'";
const arr=v=>'('+v.map(lit).join(',')+')';
fs.mkdirSync(out,{recursive:true});
const ins='INSERT INTO family_exam_tasks(exam,task,kind,choices,answer,label,history_path,history_question,history_since,history_ref) VALUES\n';
for(const [grade,g] of Object.entries(manifest.grades)){
 const base='grade'+grade;
 const header='INSERT INTO family_exam_manifests(exam,grade,version,expected_study,expected_lesson,expected_game,expected_parent,history_cutoff,capture_until,accept_until) VALUES '+arr([g.exam,Number(grade),version,g.counts.study,g.counts.lesson,g.counts.game,g.counts.parent,cutoff,captureUntil,acceptUntil])+';\n';
 fs.writeFileSync(path.join(out,base+'-00-manifest-disabled.sql'),header);
 let batch=[];
 const emit=(i)=>{fs.writeFileSync(path.join(out,base+'-'+String(i).padStart(2,'0')+'-tasks.sql'),ins+batch.join(',\n')+';\n');batch=[];};
 let n=1;
 for(const t of g.tasks){
  const since=t.kind==='study'?(t.historySince??sinceByGrade[grade]):null;
  batch.push(arr([g.exam,t.task,t.kind,t.choices,t.answer,t.label,t.historyPath,t.historyQuestion,since,t.historyRef]));
  if(batch.length===35)emit(n++);
 }
 if(batch.length)emit(n++);
 fs.writeFileSync(path.join(out,base+'-90-seal-disabled.sql'),"UPDATE family_exam_manifests SET sealed=1 WHERE exam="+lit(g.exam)+" AND version="+lit(version)+" AND enabled=0 AND sealed=0;\n");
 fs.writeFileSync(path.join(out,base+'-91-freeze-disabled.sql'),"UPDATE family_exam_manifests SET history_frozen=1 WHERE exam="+lit(g.exam)+" AND version="+lit(version)+" AND sealed=1 AND enabled=0 AND history_frozen=0;\n");
}
console.log('Generated DISABLED manifest seed and atomic freeze scripts for',version,'cutoff',cutoff,'new pack deployments',sinceByGrade);
console.log('No activation statement generated. After exact compatible readers and independent review, authorized operator separately sets enabled=1 for exact sealed/frozen version.');
