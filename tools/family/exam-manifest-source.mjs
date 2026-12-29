import {createHash} from 'node:crypto';
export const sha256=s=>createHash('sha256').update(s).digest('hex');
// A semantic fingerprint deliberately ignores layout, theme and source link
// rewrites while binding the actual authored question, choices and answer.
export function studyQuestionFingerprint(q){
 return sha256(JSON.stringify({type:q.type,prompt:q.q??q.prompt??q.stem,options:q.options,answer:q.answer}));
}
export function examStudyRows(rel,html){
 const explained=html.match(/var DATA=(.+);\r?\n/),revision=html.match(/<script[^>]*id="sheet-data"[^>]*>([\s\S]*?)<\/script>/),basic=html.match(/const items=(.+);\r?\nconst key=/);
 const rows={};
 if(explained){
  for(const t of JSON.parse(explained[1]).tabs)for(const q of t.quiz||[])rows[q.id]=q;
  return {type:'explained',rows};
 }
 if(revision){
  for(const t of JSON.parse(revision[1]).parts)for(const q of t.items||[])rows[q.id]=q;
  return {type:'revision',rows};
 }
 if(basic){
  for(const [i,q] of JSON.parse(basic[1]).entries())if(typeof q.prompt==='string')rows[i+'-'+sha256(q.prompt).slice(0,16)]=q;
  return {type:'basic',rows};
 }
 throw Error('Unknown exam renderer '+rel);
}
export function examManifestVersion(manifest){
 return 'v1-'+sha256(JSON.stringify(manifest));
}
