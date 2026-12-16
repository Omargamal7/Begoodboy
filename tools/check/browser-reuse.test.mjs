import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { matchesProof } from './browser-reuse.mjs';

const proof={version:1,tree:'tree',base:'base',scope:{browser:true,grades:['grade5'],grade5_pages:['x.html']}};
test('proof requires the same tree, base and exact browser scope',()=>{
  assert.equal(matchesProof(proof,structuredClone(proof)),true);
  for(const field of ['tree','base','scope','version'])
    assert.equal(matchesProof(proof,{...proof,[field]:null}),false,field);
  assert.equal(matchesProof(proof,{...proof,scope:{...proof.scope,grade5_pages:['y.html']}}),false);
  assert.equal(matchesProof(proof,{...proof,scope:{...proof.scope,grade5_mode:'full'}}),false);
});
test('key order is immaterial; no evidence or no browser tests cannot match',()=>{
  assert.equal(matchesProof(proof,{...proof,scope:{grades:['grade5'],grade5_pages:['x.html'],browser:true}}),true);
  assert.equal(matchesProof(proof,null),false);
  const empty={...proof,scope:{browser:false,grades:[]}};
  assert.equal(matchesProof(empty,empty),false);
});

test('recording a PR checkout produces a proof from its tested merge tree', (t)=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'browser-reuse-test-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:dir,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
  const commands=path.join(dir,'tools/check');
  fs.mkdirSync(commands,{recursive:true});
  for(const script of ['browser-reuse.mjs','ci-changes.mjs']) {
    fs.copyFileSync(fileURLToPath(new URL(script,import.meta.url)),path.join(commands,script));
  }
  git('init','-qb','main');
  git('config','user.name','Fixture');
  git('config','user.email','fixture@example.invalid');
  git('add','.');
  git('commit','-qm','base');
  const base=git('rev-parse','HEAD');
  git('checkout','-qb','topic');
  fs.writeFileSync(path.join(dir,'index.html'),'<html>updated</html>');
  git('add','index.html');
  git('commit','-qm','homepage change');
  git('checkout','-q','main');
  git('merge','--no-ff','-qm','fixture merge','topic');
  const node=(mode,extra)=>execFileSync(process.execPath,
    ['tools/check/browser-reuse.mjs',mode,'proof.json'],
    {cwd:dir,encoding:'utf8',env:{...process.env,GITHUB_STEP_SUMMARY:'',...extra}});
  node('record',{GITHUB_EVENT_NAME:'pull_request'});
  const proof=JSON.parse(fs.readFileSync(path.join(dir,'proof.json'),'utf8'));
  assert.equal(proof.base,base);
  assert.equal(proof.tree,git('rev-parse','HEAD^{tree}'));
  assert.deepEqual(proof.scope.grades,['homepage']);
  assert.match(node('check',{GITHUB_EVENT_NAME:'push',BASE:base,GITHUB_REPOSITORY:''}),/Evidence unavailable/);
  assert.match(node('check',{GITHUB_EVENT_NAME:'push',BASE:'0000000000000000000000000000000000000000'}),/Not an eligible browser merge/);
});
