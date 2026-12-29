import assert from 'node:assert/strict';
import fs from 'node:fs';
import {testDb,testEnv,call} from './test-api.mjs';
import {handleFamily} from './backend.mjs';
import {validWritingJpeg} from './writing-submission.mjs';
const {sqlite,wrapper}=testDb(),env=testEnv(wrapper),parent='begoodboy.pages.dev',g5='g5a.pages.dev',g6='g6f.pages.dev',credential='a'.repeat(64);
sqlite.exec(fs.readFileSync(new URL('./writing-submission-migration.sql',import.meta.url),'utf8'));
const j='/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCABAAEADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigD//2Q=='; // synthetic blank white 64×64 JPEG
assert(validWritingJpeg(j));
assert(!validWritingJpeg(Buffer.from('ffd8ffc00011080040004003012200021101031101ffd9','hex').toString('base64')));
const jpg=Buffer.from(j,'base64');
assert(!validWritingJpeg(jpg.subarray(0,-2).toString('base64')));
const sos=jpg.indexOf(Buffer.from([255,218])),len=jpg.readUInt16BE(sos+2);
assert(!validWritingJpeg(Buffer.concat([jpg.subarray(0,sos+2+len),Buffer.from([255,217])]).toString('base64')));
const req=(host,route,b,cookie,ip='192.0.2.45',origin)=>call(env,host,route,b,cookie,ip,origin);
async function expect(status,...args){const x=await req(...args);assert.equal(x.status,status,JSON.stringify(x));return x;}
const owner=await expect(200,parent,'setup',{credential,setup:env.FAMILY_SETUP_SECRET});
for(const grade of [5,6])await expect(200,parent,'parent/password',{grade,credential},owner.cookie);
const jim=await expect(200,g5,'login',{name:'Jimmy',credential}),mur=await expect(200,g6,'login',{name:'Murad',credential}),friend=await expect(200,g5,'register',{name:'Writing Test Friend',credential});
const id='1'.repeat(32),id2='2'.repeat(32),submission={requestId:id,expectedPreviousId:null,photos:[j,j]};
await expect(401,g5,'writing/status');
await expect(403,g5,'writing/status',undefined,friend.cookie);
await expect(403,g6,'writing/status',undefined,mur.cookie);
await expect(403,g5,'writing/submit',submission,jim.cookie,'192.0.2.46','https://evil.example');
assert.equal((await expect(200,g5,'writing/status',undefined,jim.cookie)).body.submission,null);
await expect(400,g5,'writing/submit',{requestId:id,expectedPreviousId:null,photos:['invalid']},jim.cookie);
await expect(413,g5,'writing/submit',{requestId:id,expectedPreviousId:null,photos:['A'.repeat(614404)]},jim.cookie);
await expect(400,g5,'writing/submit',{requestId:id,expectedPreviousId:null,photos:[j,j,j,j]},jim.cookie);
await expect(400,g5,'writing/submit',{...submission,profile:'child-6'},jim.cookie);
const out=await expect(200,g5,'writing/submit',submission,jim.cookie);
assert.equal(out.body.submission.status,'pending');assert.equal(out.body.submission.pageCount,2);assert(!JSON.stringify(out.body).includes(j));
assert.deepEqual((await expect(200,g5,'writing/submit',submission,jim.cookie)).body,out.body);
await expect(409,g5,'writing/submit',{requestId:id2,expectedPreviousId:id,photos:[j]},jim.cookie);
assert.equal((await expect(200,parent,'parent/writing/status',undefined,owner.cookie)).body.submission.id,id);
async function photo(host,route,cookie,status){
 const response=await handleFamily({request:new Request('https://'+host+'/api/family/'+route,{headers:{Cookie:cookie||'','CF-Connecting-IP':'192.0.2.45'}}),env});
 assert.equal(response.status,status);
 if(status===200){assert.equal(response.headers.get('Content-Type'),'image/jpeg');assert.equal(response.headers.get('Cache-Control'),'private, no-store');assert.equal(response.headers.get('Cross-Origin-Resource-Policy'),'same-origin');assert.equal(Buffer.from(await response.arrayBuffer()).toString('base64'),j);}
}
await photo(g5,'writing/photo?id='+id+'&page=2',jim.cookie,200);
await photo(parent,'parent/writing/photo?id='+id+'&page=1',owner.cookie,200);
await photo(g5,'writing/photo?id='+id+'&page=1',friend.cookie,403);
await photo(g6,'writing/photo?id='+id+'&page=1',mur.cookie,403);
await photo(g5,'writing/photo?id='+id+'&page=1',null,401);
await photo(g5,'writing/photo?id='+id+'&page=3',jim.cookie,404);
await expect(404,g5,'writing/review',{id,feedback:'fake'},jim.cookie);
await expect(404,g5,'parent/writing/review',{id,feedback:'fake'},jim.cookie);
await expect(400,parent,'parent/writing/review',{id,feedback:'valid',rubric:true},owner.cookie);
await expect(409,parent,'parent/writing/review',{id:id2,feedback:'wrong id'},owner.cookie);
const feedback='<script>alert(1)</script> Text feedback only.';
await expect(200,parent,'parent/writing/review',{id,feedback},owner.cookie);
assert.equal((await expect(200,g5,'writing/status',undefined,jim.cookie)).body.submission.feedback,feedback);
await expect(409,parent,'parent/writing/review',{id,feedback:'duplicate'},owner.cookie);
const replaced=await expect(200,g5,'writing/submit',{requestId:id2,expectedPreviousId:id,photos:[j]},jim.cookie);
assert.equal(replaced.body.submission.status,'pending');assert.equal(replaced.body.submission.id,id2);
await photo(g5,'writing/photo?id='+id+'&page=1',jim.cookie,404);
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_writing_photos').get().n,1);
// Dot operator uses same exact conditional update and cannot review wrong/nonpending id.
const operator=sqlite.prepare("UPDATE family_writing_submissions SET status='reviewed',reviewed_at=?,feedback=? WHERE id=? AND profile_id='child-5' AND status='pending'");
assert.equal(operator.run(Math.floor(Date.now()/1000),'Correction note',id).changes,0);
assert.throws(()=>operator.run(null,'Correction note',id2));
assert.throws(()=>operator.run(Math.floor(Date.now()/1000),null,id2));
assert.equal(operator.run(Math.floor(Date.now()/1000),'Correction note',id2).changes,1);
assert.equal(operator.run(Math.floor(Date.now()/1000),'Duplicate',id2).changes,0);
assert.equal((await expect(200,g5,'writing/status',undefined,jim.cookie)).body.submission.feedback,'Correction note');
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_study_rewards').get().n,0);
// Delayed A after B reviewed (including maliciously rebased old id) must not replace B.
await expect(409,g5,'writing/submit',submission,jim.cookie,'192.0.2.47');
await expect(409,g5,'writing/submit',{...submission,expectedPreviousId:id2},jim.cookie,'192.0.2.47');
assert.equal((await expect(200,g5,'writing/status',undefined,jim.cookie)).body.submission.id,id2);
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_writing_photos').get().n,1);
// Inject a concurrent actual D submission+review just before C's guarded batch.
// Even though C saw B reviewed, D reviewed now, and the whole C batch must roll back.
const c='3'.repeat(32),d='4'.repeat(32),original=wrapper.batch.bind(wrapper);
wrapper.batch=async statements=>{
 wrapper.batch=original;
 await expect(200,g5,'writing/submit',{requestId:d,expectedPreviousId:id2,photos:[j,j]},jim.cookie,'192.0.2.48');
 await expect(200,parent,'parent/writing/review',{id:d,feedback:'D reviewed'},owner.cookie);
 return original(statements);
};
await expect(409,g5,'writing/submit',{requestId:c,expectedPreviousId:id2,photos:[j]},jim.cookie,'192.0.2.49');
let latest=(await expect(200,g5,'writing/status',undefined,jim.cookie)).body.submission;
assert.equal(latest.id,d);assert.equal(latest.feedback,'D reviewed');assert.equal(latest.pageCount,2);
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_writing_photos').get().n,2);
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_writing_requests WHERE id=?').get(c).n,0);
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_writing_requests').get().n,3);
// Revoke session immediately before the next batch; no photo or tombstone may change.
const e='5'.repeat(32);
wrapper.batch=async statements=>{
 wrapper.batch=original;
 await expect(200,parent,'parent/password',{grade:5,credential:'b'.repeat(64)},owner.cookie);
 return original(statements);
};
const revoked=await req(g5,'writing/submit',{requestId:e,expectedPreviousId:d,photos:[j]},jim.cookie,'192.0.2.50');
assert([401,409].includes(revoked.status));
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_writing_requests WHERE id=?').get(e).n,0);
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_writing_photos').get().n,2);
assert.equal(sqlite.prepare('SELECT id FROM family_writing_submissions').get().id,d);
await expect(401,g5,'writing/status',undefined,jim.cookie);
console.log('PASS private G5 writing: authenticated role/site, JPEG SOS/entropy/EOI, size/type/page limits, same-origin, private photo, review/re-submit, delayed A replay and stale predecessor, concurrent D wins, NULL review denied, SQL operator guard, no reward, revoked session atomic rollback.');
