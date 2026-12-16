import assert from 'node:assert/strict';
import test from 'node:test';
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
