// Measure equivalent passing PR browser tests; never skip validation.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const call = (cmd,args) => execFileSync(cmd,args,{
  encoding:'utf8',timeout:10000,stdio:['ignore','pipe','pipe'],
}).trim();
const git = (...args) => call('git',args);

function canonical(value) {
  if(Array.isArray(value))return value.map(canonical);
  if(value && typeof value==='object'){
    return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
  }
  return value;
}
export function matchesProof(current,recorded) {
  return recorded?.version===1 && current.scope?.browser===true &&
    current.tree===recorded.tree && current.base===recorded.base &&
    JSON.stringify(canonical(current.scope))===JSON.stringify(canonical(recorded.scope));
}
function summary(result) {
  const line='Browser test reuse measurement: '+result;
  console.log(line);
  if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,line+'\n');
}
function measure() {
  const mode=process.argv[2],repo=process.env.GITHUB_REPOSITORY;
  if(!['record','check'].includes(mode))throw Error('Expected record or check');
  const scope=JSON.parse(call(process.execPath,['tools/check/ci-changes.mjs','--json']));
  const parents=git('show','-s','--format=%P','HEAD').split(' ');
  const [base,head]=parents;
  if(!scope.browser || parents.length!==2 || (mode==='check' && base!==process.env.BASE)){
    if(mode==='check')summary('Not an eligible browser merge.');
    return;
  }
  delete scope.skills;
  const proof={version:1,tree:git('rev-parse','HEAD^{tree}'),base,scope};
  if(mode==='record'){
    fs.writeFileSync(process.argv[3],JSON.stringify(proof)+'\n');
    return;
  }
  if(!/^[0-9a-z_.-]+\/[0-9a-z_.-]+$/i.test(repo||'') || !/^[0-9a-f]{40}$/.test(head))throw Error('Invalid metadata');
  const response=JSON.parse(call('gh',['api',
    'repos/'+repo+'/actions/workflows/ci-pipeline.yml/runs?event=pull_request&status=success&per_page=4&head_sha='+head]));
  for(const run of response.workflow_runs??[]){
    if(run.event!=='pull_request'||run.status!=='completed'||run.conclusion!=='success'||
       run.head_sha!==head||run.head_repository?.full_name!==repo||
       !Number.isSafeInteger(run.id)||!Number.isSafeInteger(run.run_attempt))continue;
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'browser-scope-'));
    try{
      call('gh',['run','download',String(run.id),'--repo',repo,
        '--name','browser-scope-attempt-'+run.run_attempt,'--dir',dir]);
      const file=path.join(dir,'browser-scope.json'),st=fs.lstatSync(file);
      if(!st.isFile()||st.size>65536)continue;
      if(matchesProof(proof,JSON.parse(fs.readFileSync(file,'utf8')))){
        summary('Matching passing PR run: '+run.id+' (same tree, base and browser scope). No checks skipped.');
        return;
      }
    }catch{ /* Missing, expired or invalid evidence cannot prove equivalence. */ }
    finally{fs.rmSync(dir,{recursive:true,force:true});}
  }
  summary('No matching passing PR evidence; no checks skipped.');
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  try{measure();}catch{summary('Evidence unavailable; no checks skipped.');}
}
