(() => {
'use strict';
const script=document.currentScript,hosts={'g5a.pages.dev':'g5','g6f.pages.dev':'g6','begoodboy.pages.dev':'all'},mode=hosts[location.hostname]===script.dataset.familyMode?script.dataset.familyMode:'github',grade=mode==='g5'?5:mode==='g6'?6:0,child=!!grade,parent=mode==='all';
const atHome=/^(?:\/(?:Begoodboy\/)?(?:index\.html|g5\.html|g6\.html|all\.html)?)$/.test(location.pathname);
const path=location.pathname.replace(/^\/(?:Begoodboy\/)?/,'');
const native=window.localStorage,activeKey='bgb-family:active-v1',logoutKey='bgb-family:logout-pending';
const read=(s,f=null)=>{try{return JSON.parse(s)}catch(e){return f}}, raw=k=>{try{return native.getItem(k)}catch(e){return null}}, put=(k,v)=>{try{native.setItem(k,v);return true}catch(e){return false}}, del=k=>{try{native.removeItem(k)}catch(e){}}, keys=()=>{try{return Array.from({length:native.length},(_,i)=>native.key(i)).filter(Boolean)}catch(e){return []}}, pref=id=>'bgb-family:profile:'+id+':';
let familyLabel='Family profile';
let cached=child&&!raw(logoutKey)?read(raw(activeKey)):null,profile=null,catalog=null,ui,auth,status,tasks,timer,busy=false,isolated=true;
const sent=new Set(),rewardHeld=new Map();
let rewardSummary=null,lastStudyRewardTotal=null,lastStudyRewardPolicy=null;
function showStudyRewards(total,policy){if(!Number.isSafeInteger(total)||total<0)return;lastStudyRewardTotal=total;
 if(policy!==undefined)lastStudyRewardPolicy=policy&&Number.isSafeInteger(policy.firstAttempt)&&policy.firstAttempt>0&&Number.isSafeInteger(policy.correctBonus)&&policy.correctBonus>=0?{firstAttempt:policy.firstAttempt,correctBonus:policy.correctBonus}:null;
 if(rewardSummary){const p=lastStudyRewardPolicy;rewardSummary.textContent=total+' Study Hub coins earned for Nile City (lifetime, including spent coins).'+(p?' New scored first attempts earn +'+p.firstAttempt+' coins, plus +'+p.correctBonus+' if correct.':'');rewardSummary.hidden=false;}}
if(cached&&(!/^(?:child-[56]|[a-f0-9]{32})$/.test(cached.id)||cached.grade!==grade))cached=null;
// The original guest keys are untouched. Install before lesson JS executes.
if(cached){
 const ns=pref(cached.id),proxy=new Proxy({},{
  get(_o,k){
   if(k==='getItem')return key=>raw(ns+key);
   if(k==='setItem')return (key,value)=>{if(!put(ns+key,String(value)))throw Error('Local storage unavailable');dirty(cached.id,String(key));schedule();};
   if(k==='removeItem')return key=>del(ns+key);
   if(k==='clear')return ()=>keys().filter(x=>x.startsWith(ns)).forEach(del);
   if(k==='length')return keys().filter(x=>x.startsWith(ns)).length;
   if(k==='key')return i=>keys().filter(x=>x.startsWith(ns))[i]?.slice(ns.length)||null;
   return typeof k==='string'?raw(ns+k)??undefined:undefined;
  },set(_o,k,v){if(typeof k!=='string')return false;const ok=put(ns+k,String(v));dirty(cached.id,k);schedule();return ok;}
 });
 try{Object.defineProperty(window,'localStorage',{value:proxy,configurable:true});if(window.localStorage!==proxy)throw Error('Isolation failed');}catch(e){isolated=false;}
}
function h(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function row(...items){const n=h('div',undefined,'bgb-row');n.append(...items);return n;}
function msg(s,bad=false){status.textContent=s;status.classList.toggle('bgb-error',bad);}
function btn(s,fn,cls){const b=h('button',s,cls);b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){msg(e.message||'Please try again.',true)}finally{b.disabled=false;}};return b;}
function f(label,type='text',value=''){const w=h('label',label),i=h('input');i.type=type;i.value=value;i.required=true;if(type==='password')i.autocomplete='current-password';w.append(i);return {w,i};}
function form(label,fn,...fields){const el=h('form'),b=h('button',label,'primary');b.type='submit';el.append(...fields,b);el.onsubmit=async e=>{e.preventDefault();b.disabled=true;try{await fn()}catch(err){msg(err.message||'Please try again.',true)}finally{b.disabled=false;}};return el;}
function a(text,url){const n=h('a',text,'bgb-btn');n.href=url;return n;}
async function api(route,body){const opt={method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}};if(body!==undefined){opt.headers['Content-Type']='application/json';opt.body=JSON.stringify(body);}let r,j;try{r=await fetch('/api/family/'+route,opt);j=await r.json()}catch(e){throw Error('Cloud profiles are unavailable. Local study still works.');}if(!r.ok)throw Object.assign(Error(j.error||'Cloud request failed.'),{status:r.status,code:j.code,invalidIndices:j.invalidIndices});return j;}
// Grade-scoped proof queue; server policy is disabled until exact deployment verified.
// Uses native storage, not guest or original score storage.
// Individual immutable entries avoid cross-tab read/modify/write clobber.
let examFlushing=false,examRetryAt=0,examRetryTimer=null,examEnrollment=null;
function examQueuePrefix(id){return 'bgb-family:exam-attempt:'+id+':';}
function queueExamChoice(exam,version,task,choice){
 if(!examVersion||version!==examVersion||!examEnrollment||examEnrollment.profile!==cached?.id||examEnrollment.exam!==exam||!examEnrollment.captureAllowed||Math.floor(Date.now()/1000)>examEnrollment.captureUntil||!child||!isolated||!cached||cached.grade!==grade||cached.role!=='child'||raw(logoutKey)||!Number.isInteger(choice))return;
 const p=cached,attemptId=crypto.randomUUID();
 const record={profile:p.id,exam,version,task,attemptId,choice};
 const k=examQueuePrefix(p.id)+attemptId;
 // Only send proof that was durably journalled. Normal learning/score saves are
 // independent even when local storage is full or this feature is unavailable.
 if(put(k,JSON.stringify(record))){flushExamChoices();schedule();}
}
window.bgbExamChoice=queueExamChoice;
async function refreshExamEnrollment(){
 if(!examVersion||!child||!profile||!cached||profile.id!==cached.id||profile.role!=='child'||raw(logoutKey)||!isolated)return false;
 const id=profile.id;
 try{
  const r=await api('exam/enrollment?profile='+encodeURIComponent(id));
  if(profile?.id!==id||cached?.id!==id||raw(logoutKey))return false;
  examEnrollment=r?.available&&r.profile===id&&r.grade===grade&&r.exam===examFor(grade)&&r.version===examVersion&&Number.isSafeInteger(r.captureUntil)&&Number.isSafeInteger(r.acceptUntil)&&typeof r.captureAllowed==='boolean'?r:null;
 }catch(e){if(e.status)examEnrollment=null;}
 if(examEnrollment)flushExamChoices();
 return !!examEnrollment;
}

async function flushExamChoices(){
 if(!examVersion||!examEnrollment||examEnrollment.profile!==profile?.id||Math.floor(Date.now()/1000)>examEnrollment.acceptUntil||examFlushing||Date.now()<examRetryAt||!profile||!cached||profile.id!==cached.id||profile.role!=='child'||raw(logoutKey)||!isolated||!navigator.onLine)return;
 examFlushing=true;const id=profile.id,queue=examQueuePrefix(id);let acknowledged=0,blocked=false;
 try{
  for(const k of keys().filter(k=>k.startsWith(queue)).slice(0,150)){
   if(profile?.id!==id||cached?.id!==id||read(raw(activeKey))?.id!==id||raw(logoutKey)||!navigator.onLine)break;
   const entry=raw(k),b=read(entry);
   if(!b||b.profile!==id||b.version!==examVersion||k!==queue+b.attemptId)continue;
   try{
    const r=await api('exam/answer',b);
    if(r?.ok===true&&typeof r.solved==='boolean'&&raw(k)===entry){del(k);acknowledged++;}
   }catch(e){
    // Preserve unacknowledged events. Do not convert guest/imported records,
    // retry stale credential/profile errors against another account, or send
    // guessed choices. Server-disabled version returns 503, so pause.
    if(e.code==='EXAM_PREREQUISITE')continue;
    if(e.status===429){
     examRetryAt=Date.now()+65000;clearTimeout(examRetryTimer);
     examRetryTimer=setTimeout(()=>{if(profile?.id===id&&cached?.id===id&&!raw(logoutKey))flushExamChoices();},66000);
    }
    blocked=true;break;
   }
  }
 }finally{examFlushing=false;if(!blocked&&acknowledged&&keys().some(k=>k.startsWith(queue)&&read(raw(k))?.version===examVersion))setTimeout(flushExamChoices,1000);}
}
// Version is injected only by the canonical grade/family staging build.
const examVersion=script.dataset.examVersion||null;
const examFor=g=>g===5?'en-2026-12-30-g5-p2':'en-2026-12-30-g6-p1';
const proofLabels={study:'Study Hub scored questions',lesson:'Nile City marked lesson choices',game:'Nile City game questions',parent:'Parent-confirmed reading, recall or writing'};
function examParams(g,id){return {exam:examFor(g),version:examVersion,profile:id};}
function examCounts(data){
 const box=h('div',undefined,'bgb-row');
 for(const [kind,c] of Object.entries(data.counts||{}))box.append(h('p',proofLabels[kind]+': '+c.done+' / '+c.total+(c.priorVerified?' · '+c.priorVerified+' earlier verified':'')+(c.priorAttested?' · '+c.priorAttested+' earlier parent-attested':'')));
 return box;
}
function childExamPanel(container){
 const checklist='grade-'+grade+'/english/packs/exam-eve-paper-'+(grade===5?2:1);
 if(!examVersion||!profile||profile.role!=='child'||(path!==checklist&&path!==checklist+'.html'))return;
 const panel=h('section',undefined,'bgb-card');panel.id='bgb-exam-proof';container.append(panel);
 const update=async()=>{
  panel.replaceChildren(h('h3','Verified completion · +2,000 coins'),h('p','Checklist ticks are planning only. Answer questions correctly in the study and game pages; a parent confirms unscored tasks.'));
  try{
   await refreshExamEnrollment();await flushExamChoices();
   const b=examParams(grade,profile.id),data=await api('exam/status',b);
   panel.append(examCounts(data),h('p',data.awarded?'Bonus already earned.':data.remaining?data.remaining+' verified steps remaining.':'All verified steps complete.'));
   if(!data.awarded&&!data.remaining&&examEnrollment&&Math.floor(Date.now()/1000)<=examEnrollment.acceptUntil)panel.append(btn('Claim one-time +2,000 coins',async()=>{const r=await api('exam/claim',b);if(r.remaining)msg('Some required tasks are still missing.');else showStudyRewards(r.receipt?.total);await update();},'primary'));
  }catch(e){panel.append(h('p','Verification unavailable or updating. Your normal learning and local answers are unchanged.'));}
  if(examEnrollment&&!examEnrollment.captureAllowed)panel.append(h('small','New exam bonus evidence is closed; already queued answers can sync until the replay deadline.'));
   const pending=keys().filter(k=>k.startsWith(examQueuePrefix(profile?.id||''))&&read(raw(k))?.version===examVersion).length;
   if(pending)panel.append(h('small',pending+' answer attempts waiting for cloud sync. Your ordinary study progress is saved separately.'));
   panel.append(btn('Refresh verified completion',update));
 };
 update();
}
// The real narrative is written and corrected privately; only the parent's
// explicit observed criteria are sent, never text, images or personal details.
const writingCriteria=[
 ['independentFourParagraphs','Personally observed an independently written, complete four-paragraph narrative (not a copied model).'],
 ['tense','Checked consistent and correct narrative tense.'],
 ['punctuationCapitals','Checked sentence boundaries, punctuation and capital letters.'],
 ['sentenceVariety','Checked varied, well-formed sentences and linking words.'],
 ['pacingDetail','Checked story sequence, pacing, sensory detail and meaningful development.'],
 ['dialogueChecked','Checked dialogue punctuation and clarity where dialogue was used (or confirmed it was not needed).'],
 ['proofreadRevised','Personally observed proofreading and a genuine corrected/revised draft.'],
 ['correctionPractice8Stages','Personally observed all eight Narrative Repair Studio correction stages completed, including the independent writing and revision.']
];
function parentWritingRubric(b,x,update){
 const field=h('fieldset');field.id='bgb-writing-rubric';field.append(h('legend','Required narrative writing correction'));
 field.append(h('p','Confirm only after personally observing the child actually complete the correction training and independently revise the narrative. A checklist tick, opened page, model answer or photo feedback does not count as parent approval.'));
 const studio=a('Open Narrative Repair Studio','https://g5a.pages.dev/grade-5/english/packs/narrative-repair-studio.html?theme=dark');studio.target='_blank';studio.rel='noopener';field.append(studio);
 const checks=writingCriteria.map(([key,label])=>{
  const line=h('label',undefined,'bgb-task'),input=h('input');input.type='checkbox';input.style.width='24px';input.style.minHeight='24px';line.style.minHeight='44px';line.style.cursor='pointer';
  line.append(input,h('span',label));field.append(line);return [key,input];
 });
 const submit=btn('Confirm observed writing correction',async()=>{
  if(!checks.every(([,i])=>i.checked))throw Error('Confirm every actual observed criterion.');
  if(!confirm('Confirm you personally observed the independent narrative, all eight correction stages and the corrected draft?'))return;
  await api('parent/exam/observe',{...b,task:x.task,rubric:Object.fromEntries(checks.map(([k,i])=>[k,i.checked]))});await update();
 },'primary');
 submit.disabled=true;for(const [,i] of checks)i.addEventListener('change',()=>submit.disabled=!checks.every(([,x])=>x.checked));
 field.append(submit);return field;
}
function parentExamPanel(container,v){
 if(!examVersion)return;
 const panel=h('section',undefined,'bgb-card');panel.id='bgb-exam-proof-'+v.grade;container.append(panel);
 let controlsOpen=false;
 const update=async()=>{
  panel.replaceChildren(h('h3','Exam completion proof · Grade '+v.grade),h('p','Only personally observed unscored tasks can be confirmed here. Scored questions and digital lesson choices must be completed by the child. Local checklist ticks are not cloud proof.'));
  const b=examParams(v.grade,'child-'+v.grade);
  try{
   const data=await api('parent/exam/status',b);const total=Object.values(data.counts||{}).reduce((n,x)=>n+x.total,0),done=total-data.remaining;
   if(total){const progress=h('progress');progress.max=total;progress.value=done;progress.setAttribute('aria-label','Exam required proof steps completed');panel.append(h('p',done+' / '+total+' required proof steps','bgb-stat'),progress);}
   if(data.routeCompletion){const r=data.routeCompletion;panel.append(h('p',r.lesson.done+' / '+r.lesson.total+' exam lesson routes · '+r.game.done+' / '+r.game.total+' exam game routes fully recorded'),h('small','A route counts only when all required marked tasks or eligible parent-confirmed earlier evidence are complete.'));}
   panel.append(examCounts(data),h('p',data.awarded?'One-time bonus earned.':data.remaining+' proof steps remaining.'));
   if(data.historical?.length){
    const details=h('details');details.append(h('summary',data.historical.length+' prior recorded tasks awaiting parent confirmation'),h('p','Only confirm exact work you personally observed before the cutoff. These earlier records are not server-verified correct choices. Cutoff: '+new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Cairo',dateStyle:'medium',timeStyle:'short'}).format(new Date(data.historyCutoff*1000))+'.'));
    for(const x of data.historical){
     const label=x.label||x.task,line=h('div',undefined,'bgb-task');
     line.append(h('span',label+' · '+x.evidence.replace(/-/g,' ')),btn('Confirm actual prior work',async()=>{
      if(!confirm('Did you personally observe correct completion of this exact task before the historical cutoff? '+label))return;
      await api('parent/exam/attest-history',{...b,task:x.task});await update();
     }));
     details.append(line);
    }panel.append(details);
   }
   const observations=h('details',undefined,'bgb-dashboard-section');observations.open=controlsOpen;
   observations.addEventListener('toggle',()=>controlsOpen=observations.open);
   const parentTasks=data.parentOnly||[],unconfirmed=parentTasks.filter(x=>!x.done).length;
   observations.append(h('summary','Parent observations · '+unconfirmed+' remaining'));
   panel.append(observations);
   for(const x of parentTasks){
    if(v.grade===5&&x.task==='parent:final-paper'){
     if(x.done)observations.append(h('p','Narrative writing correction · full parent rubric confirmed'));
     else observations.append(parentWritingRubric(b,x,update));
     continue;
    }
    const task=x.label||x.task.slice('parent:'.length).replace(/-/g,' ');
    const line=h('div',undefined,'bgb-task');line.append(h('span',task+(x.done?' · confirmed':'')));
    if(!x.done)line.append(btn('Confirm observed task',async()=>{if(!confirm('Confirm you personally observed: '+task+'?'))return;await api('parent/exam/observe',{...b,task:x.task});await update();}));observations.append(line);
   }
  }catch(e){panel.append(h('p','Exam verification is not available yet.'));}
  panel.append(btn('Refresh exam proof',update));
 };update();
}

function validate(p,c){if([...p].length<2||p.length>128)throw Error('Use 2–128 characters.');if(c!==undefined&&p!==c)throw Error('Passwords do not match.');}
const passwordWarning=()=>h('small','Two-character passwords are accepted, but very easy to guess. A longer password is safer.');
async function cred(p,name,target){
 validate(p); if(!crypto?.subtle)throw Error('Use a secure HTTPS browser.');const d=await api('challenge?'+(target?'grade='+target:'name='+encodeURIComponent(name||'parent')));
 if(d.version!==1||d.iterations!==600000||!/^[a-f0-9]{32}$/.test(d.salt))throw Error('Secure sign-in unavailable.');
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(p),'PBKDF2',false,['deriveBits']);
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:d.iterations,salt:new Uint8Array(d.salt.match(/../g).map(x=>parseInt(x,16)))},key,256);
 return [...new Uint8Array(bits)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
async function cat(){if(catalog)return catalog;const r=await fetch(new URL('catalog.json',script.src));if(!r.ok)throw Error('Study catalog unavailable.');const d=await r.json();if(d.version!==1)throw Error('Study catalog unavailable.');return catalog=d;}
const allowed=(p,g=grade)=>typeof p==='string'&&new RegExp('^grade-'+g+'/[a-z0-9-]+/(?:packs|assessments)/[a-zA-Z0-9_./-]+\\.html$').test(p)&&!p.split('/').some(x=>x==='..'||x==='.'||!x);
function records(c,ns='',g=grade){
 const result=[];
 for(const [p,d] of Object.entries(c.scored)){
  if(g&&!allowed(p,g))continue;
  const s=read(raw(ns+d.key),{});
  for(const [id,q] of Object.entries(d.questions)){
   const x=d.type==='explained'?s?.first?.[id]:d.type==='basic'?s?.[q.index]:s?.answers?.[id];
   // Retain an explicit marker exactly, even when damaged/unknown. Do not send a
   // marked revision's last retry as its original first choice if missing.
   const marked=!!(ns&&g===grade&&x&&Object.hasOwn(x,'rewardV'));
   const choice=d.type==='explained'?x?.c:d.type==='basic'?x?.choice??-1:marked?x?.firstChoice:x?.firstChoice??x?.choice;
   const correct=d.type==='explained'?x?.ok:d.type==='basic'&&x?.prompt===q.prompt?x.right:x?.first;
   if(marked||Number.isInteger(choice)&&choice>=-1&&choice<=100&&typeof correct==='boolean')result.push({path:p,question:id,choice,correct,topic:q.topic,...(marked?{rewardVersion:x.rewardV}:{})});
  }
 }return result;
}
const key=s=>s.path+'\n'+s.question;
function validImport(c,s){const d=c.scored[s?.path],q=d?.questions?.[s?.question];return q&&Object.hasOwn(d.questions,s.question)&&allowed(s.path)&&Number.isInteger(s.choice)&&s.choice>=(d.type==='basic'?-1:0)&&s.choice<=100&&typeof s.correct==='boolean'?{path:s.path,question:s.question,choice:s.choice,correct:s.correct,topic:q.topic}:null;}
async function loadCloud(id){let offset=0,out=[];do{const d=await api('state?profile='+encodeURIComponent(id)+'&offset='+offset);out.push(...d.scores);offset=d.next;}while(offset!==null&&out.length<20000);return out;}
function hydrate(c,id,rows){
 const map=new Map();
 for(const r of rows){const d=c.scored[r.path],q=d?.questions?.[r.question];if(!d||!q||!Object.hasOwn(d.questions,r.question)||!allowed(r.path))continue;const k=pref(id)+d.key;if(!map.has(k))map.set(k,read(raw(k),{})||{});const s=map.get(k),ok=r.correct===1||r.correct===true;
  if(d.type==='explained'){s.first??={};s.first[r.question]={c:r.choice,ok};}
  else if(d.type==='basic'){s[q.index]={prompt:q.prompt,right:ok};}
  else{s.answers??={};if(!s.answers[r.question])s.answers[r.question]={choice:r.choice,correct:r.choice===q.answer,first:ok,retry:false};else s.answers[r.question].first=ok;}
  sent.add(key(r));
 }
 for(const [k,s] of map)put(k,JSON.stringify(s));
}
const eligibleUnsent=x=>!sent.has(key(x))&&rewardHeld.get(key(x))!==JSON.stringify(x);
const rewardHoldMessage='Some practice answers remain saved on this device because the reward catalogue changed. Reload this page to retry. Other valid answers can sync.';
async function upload(rows,id){
 let held=0;
 for(let i=0;i<rows.length;i+=40){let batch=rows.slice(i,i+40);
  while(batch.length){try{
   const result=await api('sync',{profile:id,scores:batch});if(profile?.id===id)showStudyRewards(result.studyRewardTotal,result.rewardPolicy??null);batch.forEach(x=>{sent.add(key(x));rewardHeld.delete(key(x));});break;
  }catch(e){
   // Server rejected the ENTIRE batch before any writes. Retry only the valid
   // subset, preserving each rejected exact first-attempt record locally. Never
   // remove its marker, reinterpret the choice, or mark it sent.
   const indices=Array.isArray(e.invalidIndices)?new Set(e.invalidIndices):null;
   if(e.status!==422||e.code!=='INVALID_STUDY_REWARD'||!indices?.size||[...indices].some(n=>!Number.isInteger(n)||n<0||n>=batch.length))throw e;
   for(const n of indices){const x=batch[n];rewardHeld.set(key(x),JSON.stringify(x));held++;}
   batch=batch.filter((_,n)=>!indices.has(n));
  }}
 }return held;
}
// Only sync structured progress fields. Private notes and other unverified game
// data remain local inside the account namespace.
const progressKey=k=>k==='begoodboy_hub_bookmarks_v1'||k==='begoodboy_hub_recent_v1'||grade===5&&/^science-en-2026:\d{1,2}-\d{1,2}:done$/.test(k)||new RegExp('^begoodboy:grade'+grade+'-[a-z0-9-]{2,100}$').test(k);
const dirtyKey=id=>'bgb-family:dirty:'+id;
function dirty(id,k){if(!progressKey(k))return;const a=read(raw(dirtyKey(id)),[])||[];if(!a.includes(k))put(dirtyKey(id),JSON.stringify([...a,k]));}
function progressValue(id,k){
 const v=read(raw(pref(id)+k));if(k==='begoodboy_hub_bookmarks_v1')return Array.isArray(v)?v.filter(x=>typeof x==='string'&&allowed(x.split('#')[0])).slice(0,150):[];
 if(k==='begoodboy_hub_recent_v1'){const p=v?.['grade-'+grade];return typeof p==='string'&&allowed(p.split('#')[0])?{['grade-'+grade]:p}:{};}
 if(k.startsWith('science-en-2026:'))return v===true;
 if(k.startsWith('begoodboy:grade'))return {done:v?.done||{},stats:v?.stats||{}};
}
async function pushProgress(id){
 const ks=(read(raw(dirtyKey(id)),[])||[]).filter(progressKey);
 for(let i=0;i<ks.length;i+=10){const part=ks.slice(i,i+10),records=part.map(k=>({key:k,value:progressValue(id,k)}));await api('progress',{profile:id,records});const changed=(read(raw(dirtyKey(id)),[])||[]).filter(k=>!part.includes(k)||JSON.stringify(progressValue(id,k))!==JSON.stringify(records.find(x=>x.key===k)?.value));put(dirtyKey(id),JSON.stringify(changed));}
}
async function pullProgress(id){
 const d=await api('progress?profile='+encodeURIComponent(id)),pending=new Set(read(raw(dirtyKey(id)),[])||[]);
 for(const x of d.records||[]){if(!progressKey(x.key)||pending.has(x.key))continue;const k=pref(id)+x.key;let v=x.value;if(x.key.startsWith('begoodboy:grade'))v={...(read(raw(k),{})||{}),...v};put(k,JSON.stringify(v));
  if(cached?.id===id)dispatchEvent(new StorageEvent('storage',{key:x.key}));
 }
}
function schedule(){clearTimeout(timer);timer=setTimeout(()=>{sync();flushExamChoices()},850);}
async function sync(){if(!profile||!child||!cached||profile.id!==cached.id||!isolated||busy||!navigator.onLine)return;busy=true;try{const rows=records(await cat(),pref(profile.id)).filter(eligibleUnsent);if(rows.length){const held=await upload(rows,profile.id);msg(held||rewardHeld.size?rewardHoldMessage:'Saved to your cloud profile.',!!(held||rewardHeld.size));}await pushProgress(profile.id);}catch(e){msg('Saved locally. Cloud sync will retry when online.',true);}finally{busy=false;}}
async function begin(p){if(!p||p.grade!==grade||!put(activeKey,JSON.stringify(p)))throw Error('This browser cannot safely save profiles.');del(logoutKey);try{hydrate(await cat(),p.id,await loadCloud(p.id));await pullProgress(p.id);}catch(e){}location.reload();}
async function logout(){if(child)await sync();examEnrollment=null;put(logoutKey,'1');del(activeKey);profile=null;cached=null;try{await api('logout',{});del(logoutKey);}catch(e){}location.reload();}
function exportScores(){return btn('Export local study scores',async()=>{const rows=records(await cat(),'',0),file=new Blob([JSON.stringify({format:'begoodboy-study-scores-v1',scores:rows})],{type:'application/json'}),el=h('a');el.href=URL.createObjectURL(file);el.download='begoodboy-study-scores.json';el.click();setTimeout(()=>URL.revokeObjectURL(el.href),3000);msg(rows.length+' supported scores exported; original data unchanged.');});}
function imports(){
 const area=h('div'),file=h('input'),preview=h('div');file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label','Choose a study score export');
 function show(rows){rows=[...new Map(rows.map(x=>[key(x),x])).values()];preview.replaceChildren(h('p',rows.length+' eligible Grade '+grade+' first-attempt records. Import only your own scores. Existing cloud scores are not replaced.'));if(rows.length)preview.append(btn('Import into '+profile.name,async()=>{await upload(rows,profile.id);hydrate(await cat(),profile.id,await loadCloud(profile.id));preview.replaceChildren(h('p','Import complete. Original guest scores remain untouched.'));},'primary'));}
 area.append(h('small','Optional migration for scores from this browser or a previous hub.'),row(btn('Preview local scores',async()=>show(records(await cat()))),btn('Preview export',async()=>{const v=file.files?.[0];if(!v||v.size>3000000)throw Error('Choose a score file under 3 MB.');const j=read(await v.text());if(j?.format!=='begoodboy-study-scores-v1'||!Array.isArray(j.scores)||j.scores.length>20000)throw Error('Invalid score export.');const c=await cat();show(j.scores.map(x=>validImport(c,x)).filter(Boolean));})),file,preview);return area;
}
function passwordChange(){
 const area=h('div');area.append(btn('Change password',()=>{const old=f('Current password','password'),p=f('New password','password'),c=f('Confirm new password','password');p.i.autocomplete=c.i.autocomplete='new-password';area.replaceChildren(form('Save new password',async()=>{validate(p.i.value,c.i.value);const name=profile.role==='parent'?'parent':profile.name;msg('Changing password…');const result=await api('password',{profile:profile.id,current:await cred(old.i.value,name),credential:await cred(p.i.value,name)});old.i.value=p.i.value=c.i.value='';msg('Password changed; other sessions signed out.');area.replaceChildren(passwordChange());},old.w,p.w,c.w,passwordWarning()));}));return area;
}
function childAuth(){
 auth.replaceChildren();const name=familyLabel;
 if(profile){rewardSummary=h('p',undefined,'bgb-stat');rewardSummary.hidden=true;if(lastStudyRewardTotal!==null)showStudyRewards(lastStudyRewardTotal);auth.append(h('p','Signed in as '+profile.name+'. Supported scores, bookmarks and verified reading/Binder completion sync privately. Personal notes and unsupported game progress stay on this device.'),rewardSummary,btn('Guest / sign out',logout));if(atHome){auth.append(passwordChange(),imports());if(profile.role==='friend')auth.append(h('small','For permanent account removal or a forgotten password, ask the person who shared the hub to arrange a verified request with the site owner. No email or other recovery details are collected.'));}return;}
 const entry=h('div');auth.append(h('p','Guest study works now. Create a password profile to save your supported scores across devices.'));
 function sign(fixed){const n=f('Name','text',fixed||''),p=f('Password','password');n.i.autocomplete='username';n.i.readOnly=!!fixed;entry.replaceChildren(form('Sign in',async()=>{msg('Signing in…');const d=await api('login',{name:n.i.value,credential:await cred(p.i.value,n.i.value)});p.i.value='';await begin(d.profile);},n.w,p.w));p.i.focus();}
 function register(){const n=f('Enter your name'),p=f('Choose password (2+ characters)','password'),c=f('Confirm password','password');n.i.autocomplete='username';p.i.autocomplete=c.i.autocomplete='new-password';entry.replaceChildren(h('p','Use a nickname, not a full legal name. Your progress is stored privately and is not visible in the family dashboard.'),form('Create user',async()=>{validate(p.i.value,c.i.value);msg('Creating profile…');const d=await api('register',{name:n.i.value,credential:await cred(p.i.value,n.i.value)});p.i.value=c.i.value='';await begin(d.profile);},n.w,p.w,c.w,passwordWarning()));n.i.focus();}
 auth.append(row(...(name!=='Family profile'?[btn(name+' · sign in',()=>sign(name),'primary')]:[]),btn('Create user',register),btn('Sign in to another profile',()=>sign('')),btn('Guest',()=>{entry.replaceChildren();msg('Guest mode. No personal scores sent.');})),entry);
}
function taskView(d){tasks.replaceChildren();if(!d.tasks?.length&&!d.target)return;tasks.append(h('h3','Your study plan'));if(d.target)tasks.append(h('p',Math.floor(d.seconds/60)+' / '+d.target+' minutes today (estimated)'));for(const t of d.tasks){const line=h('div',undefined,'bgb-task'+(t.priority&&!t.done_at?' bgb-urgent':'')),link=h('a',t.title+' · due '+t.due);link.href=allowed(t.path)?'/'+t.path:'#';line.append(link,btn(t.done_at?'Reopen':'Mark done',async()=>{await api('task-done',{profile:profile.id,id:t.id,done:!t.done_at});taskView(await api('tasks?profile='+encodeURIComponent(profile.id)));}));tasks.append(line);}}
const nicePath=p=>p.split('/').at(-1).replace(/\.html$/,'').replace(/[-_]/g,' ');
const childUrl=p=>allowed(p,5)?'https://g5a.pages.dev/'+p:allowed(p,6)?'https://g6f.pages.dev/'+p:'#';
const nileUrl=grade=>Number(grade)===5?'https://nilecity.pages.dev/':Number(grade)===6?'https://nilecity.pages.dev/g6t1/':null;
 const formatNileTime=sec=>new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Cairo',dateStyle:'medium',timeStyle:'short'}).format(new Date(sec*1000));
// Private dashboard presentation. No child save or reward state is changed.
let dashboardGrade=0,dashboardPeriod='all',dashboardRun=0;
const dashboardSections=new Map();
function dashboardSection(grade,key,title,defaultOpen=false){
 const d=h('details',undefined,'bgb-dashboard-section'),id=grade+':'+key;
 d.open=dashboardSections.has(id)?dashboardSections.get(id):defaultOpen;
 d.append(h('summary',title));
 d.addEventListener('toggle',()=>dashboardSections.set(id,d.open));
 return d;
}
function parentWritingPanel(card){
 const panel=h('section',undefined,'bgb-dashboard-panel');panel.id='bgb-writing-review';card.append(panel);
 let run=0;
 const update=async()=>{
  const n=++run;panel.replaceChildren(h('h3','Private narrative writing'),h('p','Checking submission status…'));
  try{
   const d=await api('parent/writing/status');if(n!==run||!panel.isConnected||profile?.role!=='parent')return;
   panel.replaceChildren(h('h3','Private narrative writing'));
   const w=d.submission;
   if(!w)panel.append(h('p','No submitted writing photo yet.'));
   else{
    panel.append(h('p',w.status==='pending'?'Submitted · waiting for writing feedback':'Writing feedback ready','bgb-stat'),h('small',w.pageCount+' page'+(w.pageCount===1?'':'s')+' · submitted '+formatNileTime(w.submittedAt)));
    if(w.status==='reviewed')panel.append(h('h4','Writing feedback (not parent approval)'),h('p',w.feedback,'bgb-feedback'));
    const photos=h('div',undefined,'bgb-writing-photos');
    panel.append(btn('View submitted photos',async()=>{
     if(photos.childNodes.length){photos.replaceChildren();return;}
     for(let page=1;page<=w.pageCount;page++){const img=h('img');img.alt='Private submitted writing, page '+page;img.referrerPolicy='no-referrer';img.loading='lazy';img.src='/api/family/parent/writing/photo?id='+encodeURIComponent(w.id)+'&page='+page;img.addEventListener('error',()=>{img.replaceWith(h('p','Photo unavailable. Refresh status before viewing again.'));});photos.append(img);}
    }),photos);
   }
   panel.append(h('small','Writing feedback does not earn coins or confirm the parent rubric.'),btn('Refresh writing status',update));
  }catch(e){if(n!==run||!panel.isConnected)return;panel.replaceChildren(h('h3','Private narrative writing'),h('p','Writing status unavailable. Refresh to check again.'),btn('Refresh writing status',update));}
 };
 update();
}
async function dashboard(){
 const n=++dashboardRun,selected=dashboardPeriod;
 const d=await api('parent/dashboard?period='+encodeURIComponent(selected)),c=await cat();
 if(n!==dashboardRun||profile?.role!=='parent')return;
 auth.replaceChildren(row(h('span','Private family dashboard · '+d.day),btn('Refresh dashboard',dashboard,'primary'),btn('Sign out',logout)));
 auth.append(h('small','Cloud checked '+formatNileTime(d.asOf||Math.floor(Date.now()/1000))+'. Offline, guest and unsupported work are not shown.','bgb-dashboard-note'));
 const nav=h('nav',undefined,'bgb-dashboard-nav');nav.setAttribute('aria-label','Child and score period filters');
 const grid=h('div',undefined,'bgb-grid');
 const showGrade=g=>{dashboardGrade=g;for(const card of grid.children)card.hidden=!!g&&Number(card.dataset.childGrade)!==g;for(const b of nav.querySelectorAll('[data-child-filter]'))b.setAttribute('aria-pressed',String(Number(b.dataset.childFilter)===g));grid.classList.toggle('bgb-single-child',!!g);};
 for(const [g,label] of [[0,'Both children'],[5,'Grade 5 only'],[6,'Grade 6 only']]){const b=btn(label,()=>showGrade(g));b.dataset.childFilter=String(g);nav.append(b);}
 const periodLabel=h('label','First-attempt score period'),period=h('select');period.dataset.dashboardPeriod='true';
 for(const [key,label] of [['all','All recorded time'],['today','Today (Cairo)'],['week','Last 7 Cairo days']]){const opt=h('option',label);opt.value=key;period.append(opt);}period.value=selected;
 period.addEventListener('change',async()=>{const old=dashboardPeriod;dashboardPeriod=period.value;period.disabled=true;try{await dashboard();}catch(e){dashboardPeriod=old;period.value=old;msg(e.message,true);}finally{period.disabled=false;}});
 periodLabel.append(period);nav.append(periodLabel);auth.append(nav,grid);const parentAccount=dashboardSection(0,'account','Parent account controls');parentAccount.append(passwordChange());auth.append(parentAccount);
 const periodText=selected==='today'?'Today (Cairo)':selected==='week'?'Last 7 Cairo days':'All recorded time';
 for(const v of d.children){
  const card=h('section',undefined,'bgb-card bgb-child-dashboard'),passwordForm=h('div');card.id='bgb-child-'+v.grade;card.dataset.childGrade=String(v.grade);grid.append(card);
  card.append(h('h3',v.name+' · Grade '+v.grade),a('Open Grade '+v.grade+' Study Hub',v.grade===5?'https://g5a.pages.dev/':'https://g6f.pages.dev/'));
  if(!v.configured){card.append(btn('Set '+v.name+'’s password',()=>passwordEditor()),passwordForm,h('p','Set a password to activate this family profile.'));continue;}
  function passwordEditor(){const p=f('New password (2+ characters)','password'),c2=f('Confirm password','password');p.i.autocomplete=c2.i.autocomplete='new-password';passwordForm.replaceChildren(form('Save password',async()=>{validate(p.i.value,c2.i.value);msg('Saving password…');await api('parent/password',{grade:v.grade,credential:await cred(p.i.value,v.name,v.grade)});p.i.value=c2.i.value='';msg('Password saved.');await dashboard();},p.w,c2.w,passwordWarning()));}
  const overview=h('div',undefined,'bgb-dashboard-overview');card.append(overview);
  overview.append(h('small',periodText+' · supported Study Hub first attempts'));
  const accuracy=v.score.total?Math.round(100*v.score.correct/v.score.total):null;
  overview.append(h('p',v.score.total?v.score.correct+' / '+v.score.total+' first recorded answers correct':'No scored answers recorded in this period','bgb-stat'));
  if(accuracy!==null)overview.append(h('p',v.score.total+' first recorded answers · '+accuracy+'% first-attempt accuracy'));
  const minutes=Math.floor(v.seconds/60),targetMinutes=v.target||0;
  overview.append(h('p',v.seconds?minutes+' minutes active study today (estimated)'+(targetMinutes?' / '+targetMinutes+' target':''):'No active time recorded today'+(targetMinutes?' · '+targetMinutes+' minute target':''),'bgb-stat'));
  if(targetMinutes&&v.seconds){const progress=h('progress');progress.max=targetMinutes*60;progress.value=Math.min(v.seconds,progress.max);progress.setAttribute('aria-label','Estimated active time toward daily target');overview.append(progress);}
  const fresh=v.freshness||{},last=Math.max(fresh.lastScoreAt||0,fresh.lastActivityAt||0,fresh.lastProgressAt||0);
  if(!v.seconds)overview.append(h('small','Zero recorded time does not mean no study occurred.'));
  overview.append(h('small',last?'Latest Study Hub cloud record: '+formatNileTime(last):'No Study Hub cloud record yet. This does not measure offline activity.'),h('p',(v.reading||0)+' reading checkmarks · '+(v.binder||0)+' Binder sittings recorded'));
  overview.append(h('small','Reading and Binder counts are lifetime recorded checkmarks, not verified exam proof.'));
  const counts=v.assignmentCounts||{open:v.assignments.filter(x=>!x.done_at).length,urgent:v.assignments.filter(x=>!x.done_at&&x.priority).length,overdue:0,total:v.assignments.length};
  overview.append(h('p',counts.open+' open assignments · '+counts.urgent+' priority · '+counts.overdue+' overdue'));
  if(v.grade===5)parentWritingPanel(card);
  parentExamPanel(card,v);
  const mistakes=dashboardSection(v.grade,'mistakes','Mistakes & recent questions · '+(v.score.total-v.score.correct)+' missed');
  mistakes.append(h('h3','Topics needing another look'));
  if(!v.topics.length)mistakes.append(h('p','No recorded first-attempt mistakes in this period. Missing records are not a perfect score.'));
  else{const ul=h('ul');for(const t of v.topics){const li=h('li'),link=h('a',t.topic||nicePath(t.path));link.href=childUrl(t.path);li.append(link,h('span',' · '+t.mistakes+' of '+t.total+' missed'));ul.append(li);}mistakes.append(ul);}
  if(v.mistakes?.length){const list=h('ol');for(const m of v.mistakes){const li=h('li'),q=c.scored?.[m.path]?.questions?.[m.question],link=h('a',nicePath(m.path));link.href=childUrl(m.path);li.append(h('p',q?.prompt||'Question '+m.question),link,h('small',' · '+formatNileTime(m.recorded_at)));list.append(li);}mistakes.append(h('h4','Latest missed first attempts (up to 30)'),list);}
  if(v.recent.length){const ul=h('ul');for(const r of v.recent){const li=h('li'),link=h('a',nicePath(r.path));link.href=childUrl(r.path);li.append(link,h('span',' · '+r.correct+'/'+r.answered));ul.append(li);}mistakes.append(h('h3','Recent scored study'),ul);}
  mistakes.append(h('small','First-attempt correctness is recorded by supported Study Hub packs; exact exam proof is shown separately.'));card.append(mistakes);
  const nile=dashboardSection(v.grade,'nile','Nile City activity & study coins');if(Number.isSafeInteger(v.studyRewardTotal))nile.append(h('p',v.studyRewardTotal+' Study Hub and exam reward coins issued (lifetime, including spent coins). This is not the clubhouse balance.'));
  const gameUrl=nileUrl(v.grade);if(gameUrl)nile.append(a('Open Nile City · Grade '+v.grade,gameUrl));
  if(!v.nile?.available)nile.append(h('p','Nile City cloud reporting is not yet available.'));
  else if(!v.nile.save&&!v.nile.recent.length)nile.append(h('p','No signed-in Nile City activity yet.'));
  else{
   const labels={lesson:'Learning events',game:'Game events',clubhouse:'Clubhouse events'},summary=h('div',undefined,'bgb-row');
   for(const kind of ['lesson','game','clubhouse']){const box=h('div');box.append(h('strong',labels[kind]),h('p',String(v.nile.today[kind])+' today · '+v.nile.totals[kind]+' recorded'));summary.append(box);}
   nile.append(summary);
   if(v.nile.save)nile.append(h('small','Last saved: '+formatNileTime(v.nile.save.updatedAt)+' · revision '+v.nile.save.revision));
   if(v.nile.recent.length){const ul=h('ul');for(const e of v.nile.recent){const li=h('li');li.append(h('strong',e.label),h('span',' · '+labels[e.kind]+' / '+e.action.replace(/-/g,' ')+(e.correct!==null&&e.total!==null?' · '+e.correct+'/'+e.total:'')+' · '+formatNileTime(e.recordedAt)));ul.append(li);}nile.append(h('h4','Recent Nile City activity'),ul);}
   nile.append(h('small','These are recorded actions, not distinct completed lessons or games. Verified exam tasks are shown separately above.'));
  }card.append(nile);
  const plan=dashboardSection(v.grade,'plan','Study plan · '+counts.open+' open tasks',false);
  const target=f('Daily study target, minutes','number',String(v.target||0));target.i.min='0';target.i.max='240';target.i.step='1';
  plan.append(form('Save daily target',async()=>{await api('parent/target',{grade:v.grade,minutes:Number(target.i.value)});msg('Daily target saved.');await dashboard();},target.w));
  const title=f('Task name'),due=f('Due date','date',d.day),pick=h('label','Lesson'),sel=h('select'),prio=h('label','Priority task'),chk=h('input');chk.type='checkbox';chk.style.width='auto';chk.style.minHeight='24px';prio.append(chk);pick.append(sel);
  for(const p of c.routes.filter(x=>allowed(x,v.grade))){const o=h('option',p.replace(/^grade-\d\//,'').replace(/\.html$/,''));o.value=p;sel.append(o);}
  plan.append(h('h3','Assign revision'),form('Assign',async()=>{await api('parent/assign',{grade:v.grade,title:title.i.value,path:sel.value,due:due.i.value,priority:chk.checked});msg('Task assigned.');await dashboard();},title.w,pick,due.w,prio));
  const assigned=h('div');for(const t of v.assignments){const line=h('div',undefined,'bgb-task'+(t.priority&&!t.done_at?' bgb-urgent':'')),link=h('a',t.title+' · '+(t.done_at?'Done':'Open')+' · '+t.due);link.href=childUrl(t.path);line.append(link,btn('Remove',async()=>{if(!confirm('Remove this assignment?'))return;await api('parent/remove-assignment',{id:t.id});msg('Task removed.');await dashboard();}));assigned.append(line);}
  plan.append(assigned);if(counts.total>v.assignments.length)plan.append(h('small','Showing '+v.assignments.length+' of '+counts.total+' assignments.'));
  card.append(plan);
  const account=dashboardSection(v.grade,'account','Account controls');account.append(btn('Reset password',passwordEditor),passwordForm);card.append(account);
 }
 showGrade(dashboardGrade);
}

async function parentAuth(){
 auth.replaceChildren(h('p','Sign in to monitor and assign study privately. Friends and guests are not included.'));
 const cfg=await api('setup-status'),pass=f(cfg.configured?'Parent password':'Choose parent password (2+ characters)','password');let code,confirm;
 if(!cfg.configured){code=f('Private one-time setup code','password');confirm=f('Confirm password','password');pass.i.autocomplete=confirm.i.autocomplete='new-password';}
 auth.append(form(cfg.configured?'Parent sign in':'Set up private dashboard',async()=>{if(!cfg.configured)validate(pass.i.value,confirm.i.value);msg('Signing in…');const credential=await cred(pass.i.value,'parent'),d=await api(cfg.configured?'login':'setup',cfg.configured?{credential}:{credential,setup:code.i.value});pass.i.value='';if(code)code.i.value=confirm.i.value='';profile=d.profile;msg('Signed in.');await dashboard();},...(cfg.configured?[pass.w]:[code.w,pass.w,confirm.w,passwordWarning()])));
}
function mount(){
 ui=h('section',undefined,'bgb-family'+(!atHome?' bgb-compact':''));ui.id='bgb-family';ui.setAttribute('aria-label','Study profiles');ui.append(h('h2',parent?'Family study dashboard':child?'Study profile · Grade '+grade:'Study progress backup'));auth=h('div');status=h('p',undefined,'bgb-status');status.setAttribute('role','status');tasks=h('div');ui.append(auth,status,tasks);document.body.prepend(ui);
 if(mode==='github'){if(!atHome){ui.remove();return;}auth.append(h('p','Save supported local first-attempt scores before switching to the new study hubs.'),exportScores());return;}
 if(parent){if(!atHome){ui.remove();return;}if(raw(logoutKey)){api('logout',{}).then(()=>{del(logoutKey);return parentAuth()}).catch(e=>msg(e.message,true));return;}
  api('me').then(async d=>{profile=d.profile;if(profile?.role==='parent')await dashboard();else await parentAuth();}).catch(e=>{msg(e.message,true);auth.append(btn('Try again',()=>location.reload()));});return;}
 if(!isolated){auth.append(h('p','Profile isolation is unavailable. Continue with guest study.'));msg('Cloud sync disabled.',true);return;}
 if(!cached)childAuth();else auth.append(h('p','Connecting to your study profile…'));
 if(raw(logoutKey)){api('logout',{}).then(()=>del(logoutKey)).catch(()=>{});return;}
 Promise.all([api('me'),api('profile-label').catch(()=>({name:'Family profile'}))]).then(async ([d,label])=>{
  if(typeof label.name==='string')familyLabel=label.name;
  if(!d.profile){if(cached){del(activeKey);location.reload();return;}childAuth();return;}
  if(!cached||d.profile.id!==cached.id){await begin(d.profile);return;}
  profile=d.profile;childAuth();await refreshExamEnrollment();childExamPanel(auth);
  try{const c=await cat(),prior=records(c,pref(profile.id)),remote=await loadCloud(profile.id);hydrate(c,profile.id,remote);await pullProgress(profile.id);const unsent=prior.filter(eligibleUnsent);if(unsent.length)await upload(unsent,profile.id);if(atHome)taskView(await api('tasks?profile='+encodeURIComponent(profile.id)));try{const r=await api('rewards?profile='+encodeURIComponent(profile.id));if(r.available)showStudyRewards(r.total,r.rewardPolicy??null);}catch{}msg(rewardHeld.size?rewardHoldMessage:'Cloud profile ready.',!!rewardHeld.size);}catch(e){msg('Local study available; cloud sync will retry.',true);}schedule();
 }).catch(e=>{if(cached)auth.replaceChildren(h('p',cached.name+' · offline local profile'),btn('Guest / sign out',logout));msg(e.message,true);});
}
function activityPath(){
 const x=location.hash.slice(1);
 if(atHome&&new RegExp('^grade'+grade+'-[a-z0-9-]+$').test(x))return 'binder:'+x;
 if(allowed(path))return path;
 // Cloudflare Pages serves the study document under its extensionless URL.
 // Normalize only a known same-grade catalog route; keep the API and scores
 // on their existing canonical .html paths.
 const clean=path+'.html';
 return allowed(clean)&&catalog?.routes?.includes(clean)?clean:'';
}
let inputAt=0,lastActivity=0;
for(const name of ['pointerdown','keydown','touchstart','scroll'])addEventListener(name,()=>inputAt=Date.now(),{passive:true});
setInterval(async()=>{if(!profile||!child||profile.role!=='child'||!activityPath()||document.hidden||!navigator.onLine||Date.now()-inputAt>60000||Date.now()-lastActivity<27000)return;lastActivity=Date.now();try{await api('activity',{profile:profile.id,path:activityPath()});}catch(e){}},30000);
addEventListener('online',()=>{if(raw(logoutKey))api('logout',{}).then(()=>del(logoutKey)).catch(()=>{});if(cached&&!profile)location.reload();else {schedule();refreshExamEnrollment();}});
addEventListener('focus',()=>{if(child&&navigator.onLine)refreshExamEnrollment();});
addEventListener('storage',e=>{if(child&&(e.key===activeKey||e.key===logoutKey))location.reload();});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();
