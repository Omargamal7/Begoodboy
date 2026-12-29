import {writingAction} from './writing-submission.mjs';
import {examAction,examEnrollment} from './exam-bonus.mjs';
import {activeRewardMultiplier,studyRewardPolicy,rewardCatalog,rewardValue,rewardReceipt} from './study-rewards.mjs';
import { NILE_ORIGIN,nileCors,handleNile,nileDashboard,nileRevoke } from './nile.mjs';
const HOSTS = {'begoodboy.pages.dev':0,'g5a.pages.dev':5,'g6f.pages.dev':6};
const cookieName = '__Host-bgb-family';
const DAY = 86400;
const te = new TextEncoder();
const now = () => Math.floor(Date.now()/1000);
const hex = b => [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const random = (n=32) => hex(crypto.getRandomValues(new Uint8Array(n)));
const digest = async s => hex(await crypto.subtle.digest('SHA-256',te.encode(s)));
async function keyed(pepper, s) {
  const key = await crypto.subtle.importKey('raw', te.encode(pepper), {name:'HMAC',hash:'SHA-256'}, false,['sign']);
  return hex(await crypto.subtle.sign('HMAC',key,te.encode(s)));
}
function equal(a,b) {
  // Use same-length digests for comparisons, with no early secret-dependent return.
  if (typeof a!=='string'||typeof b!=='string'||a.length!==b.length) return false;
  let n=0; for(let i=0;i<a.length;i++) n|=a.charCodeAt(i)^b.charCodeAt(i); return n===0;
}
function error(status,message,code){throw {status,message,code};}
const validCredential = x => typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const norm = name => typeof name==='string' ? name.normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase('en-US') : '';
const reserved = new Set(['jimmy','gamal','jimmygamal','gamalgamal','murad','morad','mourad','muradgamal','moradgamal','mouradgamal','parent','omar','omargamal','guest','admin','administrator','جيمي','جمال','مراد','عمر','وليالامر']);
const canonical = name => {
  const n=norm(name);
  if(n.length<2||n.length>40||!/^\p{L}[\p{L}\p{N}\p{M} '\-]*$/u.test(n)) error(400,'Enter a name of 2–40 letters or numbers.');
  return n;
};
const isReserved = n => reserved.has(n.replace(/[^\p{L}\p{N}]/gu,''));
const family = grade=>grade===5?{id:'child-5',username:'jimmy',display_name:'Jimmy'}:{id:'child-6',username:'murad',display_name:'Murad'};
const profilePublic = p => p&&({id:p.id,grade:p.grade,name:p.display_name,role:p.role});
const cairoDayFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'});
const isoDay=sec=>cairoDayFormatter.format(new Date(sec*1000));
// Find the first instant of the Cairo calendar day, including DST transitions.
const cairoStart=day=>{const utc=Date.parse(day+'T00:00:00Z')/1000;let lo=utc-86400,hi=utc+86400;while(lo<hi){const mid=Math.floor((lo+hi)/2);if(isoDay(mid)<day)lo=mid+1;else hi=mid;}return lo;};
const dashboardPeriod=(period,t)=>{const day=isoDay(t);if(period==='all')return 0;if(period==='today')return cairoStart(day);if(period==='week'){const start=new Date(Date.parse(day+'T00:00:00Z')-6*DAY*1000).toISOString().slice(0,10);return cairoStart(start);}error(400,'Invalid dashboard score period.');};
const safePath = (path,grade) => typeof path==='string'&&path.length<=220&&new RegExp('^grade-'+grade+'/[a-z0-9-]+/(?:packs|assessments)/[a-zA-Z0-9_./-]+\\.html$').test(path)&&!path.split('/').some(x=>x==='..'||x==='.'||x==='');
function cleanProgress(k,v,g){
  const route=x=>typeof x==='string'&&safePath(x.split('#')[0],g)&&x.length<=240&&(!x.includes('#')||/^[\w-]+$/.test(x.split('#')[1]||''));
  if(k==='begoodboy_hub_bookmarks_v1'&&Array.isArray(v)&&v.length<=150&&v.every(route))return [...new Set(v)];
  if(k==='begoodboy_hub_recent_v1'&&v&&typeof v==='object'&&!Array.isArray(v)){
    const h=v['grade-'+g];if(h!==undefined&&!route(h))error(400,'Invalid recent study route.');return h?{['grade-'+g]:h}:{};
  }
  if(g===5&&/^science-en-2026:\d{1,2}-\d{1,2}:done$/.test(k)&&typeof v==='boolean')return v;
  if(new RegExp('^begoodboy:grade'+g+'-[a-z0-9-]{2,100}$').test(k)&&v&&typeof v==='object'&&!Array.isArray(v)){
    const done={},stats={};for(const [n,x] of Object.entries(v.done||{})){if(/^\d{1,3}$/.test(n)&&typeof x==='boolean')done[n]=x;}
    for(const [n,x] of Object.entries(v.stats||{})){
      if(!/^sitting\d{1,3}$/.test(n)||!x||typeof x!=='object')continue;const obj={};
      if(Number.isInteger(x.right)&&Number.isInteger(x.total)&&x.right>=0&&x.total>=x.right&&x.total<=200){obj.right=x.right;obj.total=x.total;}
      if(Number.isInteger(x.minutes)&&x.minutes>=0&&x.minutes<=1440)obj.minutes=x.minutes;
      if(typeof x.date==='string'&&/^20\d\d-\d\d-\d\d$/.test(x.date))obj.date=x.date;
      stats[n]=obj;
    }
    return {done,stats};
  }
  error(400,'Unsupported progress record.');
}
const safeTopic = x => typeof x==='string' ? x.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,90) : '';
const response = (data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin',...extra}});
function cookie(token, max){return cookieName+'='+token+'; Path=/; Max-Age='+max+'; Secure; HttpOnly; SameSite=Strict';}
function tokenFrom(req){const raw=req.headers.get('Cookie')||''; return raw.split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1)||'';}
async function jsonBody(req,limit=32768){const len=Number(req.headers.get('Content-Length')||0);if(len>limit)error(413,'Request too large.');if(!req.headers.get('Content-Type')?.startsWith('application/json'))error(415,'JSON required.');const reader=req.body?.getReader(); if(!reader)error(400,'Missing data.');let size=0;const chunks=[];while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();error(413,'Request too large.');}chunks.push(value);}const b=new Uint8Array(size);let i=0;for(const v of chunks){b.set(v,i);i+=v.byteLength;}try{const j=JSON.parse(new TextDecoder().decode(b));if(!j||typeof j!=='object'||Array.isArray(j))error(400,'Invalid data.');return j;}catch(e){error(400,'Invalid data.');}}
function dbFns(db){const stmt=(sql,...a)=>db.prepare(sql).bind(...a);return{first:(sql,...a)=>stmt(sql,...a).first(),all:async(sql,...a)=>(await stmt(sql,...a).all()).results,run:(sql,...a)=>stmt(sql,...a).run(),stmt,batch:a=>db.batch(a)};}
export async function handleFamily({request:req,env}){
  const url=new URL(req.url),site=HOSTS[url.hostname],route=url.pathname.replace(/^\/api\/family\/?/,'').replace(/\/$/,'');
  const isNile=route==='nile'||route.startsWith('nile/'),nileAllowed=isNile&&(site===5||site===6)&&req.headers.get('Origin')===NILE_ORIGIN;
  const respond=(data,status=200,extra={})=>response(data,status,{...(nileAllowed?nileCors:{}),...extra});
  try{
    if(isNile&&!nileAllowed)error(403,'Nile City origin is not authorized.');
    if(nileAllowed&&req.method==='OPTIONS')return new Response(null,{status:204,headers:{'Cache-Control':'private, no-store',...nileCors}});
    if(site===undefined||!env.FAMILY_DB||typeof env.FAMILY_AUTH_PEPPER!=='string'||env.FAMILY_AUTH_PEPPER.length<32) return respond({error:'Cloud study profiles are not available here. Guest study still works.'},503);
    if(!['GET','POST'].includes(req.method))error(405,'Method not allowed.');
    if(!isNile&&req.method==='POST'&&req.headers.get('Origin')!==url.origin)error(403,'This request must come from this Study Hub.');
    if(!isNile&&req.headers.get('Sec-Fetch-Site')==='cross-site')error(403,'Cross-site request denied.');
    const db=dbFns(env.FAMILY_DB),pepper=env.FAMILY_AUTH_PEPPER,t=now();
    const sign=s=>keyed(pepper,s);
    const ip=await keyed(pepper,'ip:'+String(req.headers.get('CF-Connecting-IP')||'local').slice(0,80));
    const rate=async(key,max,span=900)=>{
      const bucket=Math.floor(t/span), k=await keyed(pepper,'rate:'+key+':'+bucket);
      const row=await db.first('INSERT INTO family_rate(key,count,expires) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count',k,(bucket+1)*span);
      if(row.count>max)error(429,'Too many attempts. Please wait a little and try again.');
    };
    // Salt is pseudorandom, profile-specific, stable, and equally sized for unknown users.
    const salt=(grade,name)=>keyed(pepper,'salt-v1:'+grade+':'+name).then(x=>x.slice(0,32));
    const verifier=(grade,name,cred)=>keyed(pepper,'credential-v1:'+grade+':'+name+':'+cred);
    const makeSession=async p=>{
      const tok=random(), ttl=site===0?12*3600:7*DAY;
      const old=tokenFrom(req);
      const q=[];
      if(/^[a-f0-9]{64}$/.test(old))q.push(db.stmt('DELETE FROM family_sessions WHERE digest=?',await digest(old)));
      q.push(db.stmt('DELETE FROM family_sessions WHERE expires<=?',t),db.stmt('DELETE FROM family_rate WHERE expires<=?',t),db.stmt('INSERT INTO family_sessions(digest,profile_id,site,expires) VALUES(?,?,?,?)',await digest(tok),p.id,site,t+ttl));
      await db.batch(q);return response({profile:profilePublic(p)},200,{'Set-Cookie':cookie(tok,ttl)});
    };
    const active=async()=>{
      const token=tokenFrom(req);if(!/^[a-f0-9]{64}$/.test(token))return null;
      return db.first('SELECT p.* FROM family_sessions s JOIN family_profiles p ON p.id=s.profile_id WHERE s.digest=? AND s.site=? AND s.expires>? AND p.grade=?',await digest(token),site,t,site);
    };
    const requireProfile=async(role)=>{const p=await active();if(!p||role&&p.role!==role)error(401,'Sign in to continue.');return p;};
    const parent=async()=>{if(site!==0)error(404,'Not found.');return requireProfile('parent');};
    const childSite=()=>{if(site===0)error(404,'Not found.');};
    const own=(p,id)=>{if(p.id!==id)error(409,'The signed-in profile changed. Refresh before syncing.');};
    const childProfile=async g=>{if(g!==5&&g!==6)error(400,'Choose Grade 5 or Grade 6.');const p=await db.first('SELECT * FROM family_profiles WHERE id=? AND role=\'child\'',family(g).id);if(!p)error(409,'Set a password for this child first.');return p;};
    const authenticate=async b=>{
      const name=site===0?'parent':canonical(b.name);
      await rate('login-ip:'+ip,50);await rate('login:'+site+':'+name+':'+ip,8);
      if(!validCredential(b.credential))error(401,'Name or password is incorrect.');
      const p=await db.first('SELECT * FROM family_profiles WHERE grade=? AND username=?',site,name),v=await verifier(site,name,b.credential),dummy=await keyed(pepper,'unknown-v1:'+site+':'+name);
      const ok=equal(v,p?.verifier||dummy);
      if(!p||!ok)error(401,'Name or password is incorrect.');
      return p;
    };
    const registerFriend=async b=>{
      childSite();await rate('register:'+site+':'+ip,5,3600);
      const name=canonical(b.name);
      if(isReserved(name))error(400,'Choose a different name. Family profiles are managed by the parent.');
      if(!validCredential(b.credential))error(400,'Set a valid password.');
      const id=random(16),display=String(b.name).normalize('NFKC').trim().replace(/\s+/g,' ');
      const ins=await db.run('INSERT OR IGNORE INTO family_profiles(id,grade,username,display_name,role,verifier,created_at) VALUES(?,?,?,?,\'friend\',?,?)',id,site,name,display,await verifier(site,name,b.credential),t);
      if(ins.meta.changes!==1)error(409,'Choose a different name or sign in to your account.');
      return db.first('SELECT * FROM family_profiles WHERE id=?',id);
    };
    if(isNile)return await handleNile({req,url,route,site,db,t,ip,env,rate,salt,canonical,authenticate,registerFriend,profilePublic,random,digest,jsonBody,respond,error,own,isoDay,sign,equal});
    if(route.startsWith('writing/')||route.startsWith('parent/writing/')){
      const isParent=route.startsWith('parent/'),p=isParent?await parent():(childSite(),await requireProfile());
      return await writingAction({req,url,route,p,site,db,t,rate,ip,error,jsonBody,response,sessionHash:await digest(tokenFrom(req))});
    }
    if(req.method==='GET'&&route==='exam/enrollment'){
      childSite();const p=await requireProfile();
      return response(await examEnrollment({db,env,p,site,profile:url.searchParams.get('profile'),error,t}));
    }
    if(req.method==='POST'&&['exam/answer','exam/claim','exam/status','parent/exam/observe','parent/exam/status','parent/exam/attest-history'].includes(route)){
      const isParent=route.startsWith('parent/'),p=isParent?await parent():(childSite(),await requireProfile());
      return response(await examAction({db,env,p,b:await jsonBody(req),action:route.split('/').at(-1),channel:isParent?'parent':'study',sessionHash:await digest(tokenFrom(req)),site,t,error,sign,rate,receipt:rewardReceipt}));
    }
    if(req.method==='GET'&&route==='challenge'){
      await rate('challenge:'+ip,90);
      let g=site,n=site===0?'parent':canonical(url.searchParams.get('name'));
      if(site===0&&url.searchParams.has('grade')){
        await parent();g=Number(url.searchParams.get('grade'));if(g!==5&&g!==6)error(400,'Invalid grade.');n=family(g).username;
      }
      return response({salt:await salt(g,n),iterations:600000,version:1});
    }
    if(req.method==='GET'&&route==='profile-label'&&site!==0)return response({name:family(site).display_name});
    if(req.method==='GET'&&route==='me')return response({profile:profilePublic(await active())||null});
    if(req.method==='GET'&&route==='setup-status'&&site===0)return response({configured:!!await db.first('SELECT id FROM family_profiles WHERE id=\'parent\'')});
    if(req.method==='POST'&&route==='setup'&&site===0){
      const b=await jsonBody(req);await rate('setup:'+ip,5,3600);
      if(typeof env.FAMILY_SETUP_SECRET!=='string'||env.FAMILY_SETUP_SECRET.length<24||typeof b.setup!=='string'||b.setup.length>200||!equal(await digest(b.setup),await digest(env.FAMILY_SETUP_SECRET)))error(403,'Setup code is not valid.');
      if(!validCredential(b.credential))error(400,'Set a valid password first.');
      const ins=await db.run('INSERT OR IGNORE INTO family_profiles(id,grade,username,display_name,role,verifier,created_at) VALUES(\'parent\',0,\'parent\',\'Parent\',\'parent\',?,?)',await verifier(0,'parent',b.credential),t);
      if(ins.meta.changes!==1)error(409,'Parent has already been configured. Sign in.');
      return makeSession(await db.first('SELECT * FROM family_profiles WHERE id=\'parent\''));
    }
    if(req.method==='POST'&&route==='login')return await makeSession(await authenticate(await jsonBody(req)));
    if(req.method==='POST'&&route==='register')return await makeSession(await registerFriend(await jsonBody(req)));
    if(req.method==='POST'&&route==='password'){
      const p=await requireProfile(),b=await jsonBody(req);own(p,b.profile);
      await rate('password:'+p.id+':'+ip,5);
      if(!validCredential(b.current)||!validCredential(b.credential)||!equal(await verifier(site,p.username,b.current),p.verifier))error(401,'Current password is incorrect.');
      await db.batch([db.stmt('UPDATE family_profiles SET verifier=? WHERE id=?',await verifier(site,p.username,b.credential),p.id),db.stmt('DELETE FROM family_sessions WHERE profile_id=?',p.id),...await nileRevoke(db,p.id)]);
      return makeSession(p);
    }
    if(req.method==='POST'&&route==='logout'){
      const token=tokenFrom(req);
      if(/^[a-f0-9]{64}$/.test(token))await db.run('DELETE FROM family_sessions WHERE digest=? AND site=?',await digest(token),site);
      return response({ok:true},200,{'Set-Cookie':cookie('',0)});
    }
    if(req.method==='POST'&&route==='parent/password'){
      await parent();const b=await jsonBody(req),g=Number(b.grade);if(g!==5&&g!==6||!validCredential(b.credential))error(400,'Choose a child and set a password.');
      const f=family(g);
      await db.batch([db.stmt('INSERT INTO family_profiles(id,grade,username,display_name,role,verifier,created_at) VALUES(?,?,?,?,\'child\',?,?) ON CONFLICT(id) DO UPDATE SET verifier=excluded.verifier',f.id,g,f.username,f.display_name,await verifier(g,f.username,b.credential),t),db.stmt('DELETE FROM family_sessions WHERE profile_id=?',f.id),...await nileRevoke(db,f.id)]);
      return response({ok:true});
    }
    if(req.method==='POST'&&route==='parent/target'){
      await parent();const b=await jsonBody(req),p=await childProfile(Number(b.grade)),m=Number(b.minutes);if(!Number.isInteger(m)||m<0||m>240)error(400,'Set a target of 0–240 minutes.');
      await db.run('INSERT INTO family_targets(profile_id,minutes) VALUES(?,?) ON CONFLICT(profile_id) DO UPDATE SET minutes=excluded.minutes',p.id,m);return response({ok:true});
    }
    if(req.method==='POST'&&route==='parent/assign'){
      await parent();const b=await jsonBody(req),p=await childProfile(Number(b.grade));
      const title=typeof b.title==='string'?b.title.trim():'',due=String(b.due||'');
      if(!title||title.length>120||!safePath(b.path,p.grade)||!/^(?:20\d\d)-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/.test(due))error(400,'Choose a lesson, title and due date.');
      const id=random(16);await db.run('INSERT INTO family_assignments(id,profile_id,title,path,due,priority,created_at) VALUES(?,?,?,?,?,?,?)',id,p.id,title,b.path,due,b.priority===true?1:0,t);return response({ok:true,id});
    }
    if(req.method==='POST'&&route==='parent/remove-assignment'){
      await parent();const b=await jsonBody(req);if(typeof b.id!=='string'||!/^[a-f0-9]{32}$/.test(b.id))error(400,'Invalid task.');
      await db.run('DELETE FROM family_assignments WHERE id=? AND profile_id IN (\'child-5\',\'child-6\')',b.id);return response({ok:true});
    }
    if(req.method==='GET'&&route==='parent/dashboard'){
      await parent();const day=isoDay(t),period=url.searchParams.get('period')||'all',since=dashboardPeriod(period,t),children=[];
      for(const grade of [5,6]){
        const f=family(grade),p=await db.first('SELECT id FROM family_profiles WHERE id=?',f.id);
        if(!p){children.push({grade,name:f.display_name,configured:false});continue;}
        const [score,topics,activity,assignments,target,recent,progress,mistakes,freshness,assignmentCounts]=await Promise.all([
          db.first('SELECT COUNT(*) AS total, COALESCE(SUM(correct),0) AS correct FROM family_scores WHERE profile_id=? AND recorded_at>=?',f.id,since),
          db.all('SELECT path,topic,COUNT(*) AS total,SUM(1-correct) AS mistakes FROM family_scores WHERE profile_id=? AND recorded_at>=? GROUP BY path,topic HAVING SUM(1-correct)>0 ORDER BY mistakes DESC,total DESC LIMIT 12',f.id,since),
          db.first('SELECT COUNT(*)*30 AS seconds FROM family_activity WHERE profile_id=? AND day=?',f.id,day),
          db.all('SELECT id,title,path,due,priority,done_at FROM family_assignments WHERE profile_id=? ORDER BY done_at IS NOT NULL,priority DESC,due,created_at DESC LIMIT 100',f.id),
          db.first('SELECT minutes FROM family_targets WHERE profile_id=?',f.id),
          db.all('SELECT path,COUNT(*) AS answered,SUM(correct) AS correct,MAX(recorded_at) AS last_recorded FROM family_scores WHERE profile_id=? AND recorded_at>=? GROUP BY path ORDER BY last_recorded DESC LIMIT 8',f.id,since),
          db.all("SELECT key,value FROM family_progress WHERE profile_id=? AND (key LIKE 'science-en-2026:%:done' OR key LIKE 'begoodboy:grade%') LIMIT 300",f.id),
          db.all('SELECT path,question,topic,recorded_at FROM family_scores WHERE profile_id=? AND recorded_at>=? AND correct=0 ORDER BY recorded_at DESC,path,question LIMIT 30',f.id,since),
          db.first('SELECT (SELECT MAX(recorded_at) FROM family_scores WHERE profile_id=?) AS lastScoreAt,(SELECT MAX(bucket)*30 FROM family_activity WHERE profile_id=?) AS lastActivityAt,(SELECT MAX(updated_at) FROM family_progress WHERE profile_id=?) AS lastProgressAt',f.id,f.id,f.id),
          db.first('SELECT COUNT(*) AS total,COALESCE(SUM(done_at IS NULL),0) AS open,COALESCE(SUM(done_at IS NULL AND priority=1),0) AS urgent,COALESCE(SUM(done_at IS NULL AND due<?),0) AS overdue FROM family_assignments WHERE profile_id=?',day,f.id)
        ]);
        const reading=progress.filter(x=>x.key.startsWith('science-en-2026:')&&x.value==='true').length;
        const binder=progress.filter(x=>x.key.startsWith('begoodboy:grade')).reduce((n,x)=>n+Object.values(JSON.parse(x.value).done||{}).filter(Boolean).length,0);
        children.push({grade,name:f.display_name,configured:true,score,topics,seconds:activity.seconds||0,assignments,assignmentCounts,target:target?.minutes||0,recent,mistakes,freshness,reading,binder,studyRewardTotal:(await rewardReceipt(db,{id:f.id,grade},sign))?.total??null,nile:await nileDashboard(db,f.id,day)});
      }
      return response({day,period,asOf:t,children});
    }
    if(req.method==='GET'&&route==='progress'){
      childSite();const p=await requireProfile();own(p,url.searchParams.get('profile'));
      const rows=await db.all('SELECT key,value FROM family_progress WHERE profile_id=? LIMIT 500',p.id);
      return response({records:rows.map(x=>({key:x.key,value:JSON.parse(x.value)}))});
    }
    if(req.method==='POST'&&route==='progress'){
      childSite();const p=await requireProfile(),b=await jsonBody(req);own(p,b.profile);
      if(!Array.isArray(b.records)||b.records.length>30)error(400,'Invalid progress batch.');
      const q=[];for(const r of b.records){
        if(typeof r?.key!=='string'||r.key.length>150)error(400,'Invalid progress key.');
        const value=cleanProgress(r.key,r.value,p.grade),encoded=JSON.stringify(value);
        if(encoded.length>10000)error(400,'Progress data too large.');
        q.push(db.stmt('INSERT INTO family_progress(profile_id,key,value,updated_at) VALUES(?,?,?,?) ON CONFLICT(profile_id,key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at',p.id,r.key,encoded,t));
      }
      if(q.length)await db.batch(q);return response({ok:true});
    }
    if(req.method==='GET'&&route==='state'){
      childSite();const p=await requireProfile();own(p,url.searchParams.get('profile'));const raw=Number(url.searchParams.get('offset')||0),offset=Number.isInteger(raw)&&raw>=0&&raw<=100000?raw:0;
      const scores=await db.all('SELECT path,question,choice,correct,topic FROM family_scores WHERE profile_id=? ORDER BY path,question LIMIT 500 OFFSET ?',p.id,offset);
      return response({scores,next:scores.length===500?offset+500:null});
    }
    if(req.method==='GET'&&route==='rewards'){
      childSite();const p=await requireProfile();own(p,url.searchParams.get('profile'));const receipt=await rewardReceipt(db,p,sign);return response({available:!!receipt,total:receipt?.total??null,rewardPolicy:await studyRewardPolicy(db)});
    }
    if(req.method==='POST'&&route==='sync'){
      childSite();const p=await requireProfile(),b=await jsonBody(req);own(p,b.profile);
      if(!Array.isArray(b.scores)||b.scores.length>40)error(400,'Invalid score batch.');
      const marked=s=>s!==null&&typeof s==='object'&&Object.hasOwn(s,'rewardVersion');
      const wantsRewards=b.scores.some(marked),invalid=[];
      const invalidReply=()=>respond({error:'Some study reward records do not match the current scored practice catalogue. They remain saved on your device.',code:'INVALID_STUDY_REWARD',invalidIndices:invalid},422);
      for(const [i,s] of b.scores.entries()){
        const good=s&&safePath(s.path,p.grade)&&typeof s.question==='string'&&/^[-\w]{1,120}$/.test(s.question)&&!['__proto__','constructor','prototype'].includes(s.question)&&Number.isInteger(s.choice)&&s.choice>=-1&&s.choice<=100&&typeof s.correct==='boolean';
        if(marked(s)){if(!good||s.rewardVersion!==1)invalid.push(i);}
        else if(!good)error(400,'Invalid study record.');
      }
      if(invalid.length)return invalidReply();
      if(wantsRewards){const keys=new Map();for(const [i,s] of b.scores.entries()){const k=s.path+'\n'+s.question,old=keys.get(k)??[];old.push(i);keys.set(k,old);}
        for(const indices of keys.values())if(indices.length>1&&indices.some(i=>marked(b.scores[i])))invalid.push(...indices);
        if(invalid.length)return invalidReply();}
      let catalogue=null,multiplier=null;
      if(wantsRewards){multiplier=await activeRewardMultiplier(db);if(!multiplier)error(503,'Study rewards are updating. Your answers remain saved locally.');catalogue=await rewardCatalog(env,url,error);}
      const values=b.scores.map(s=>marked(s)?rewardValue(catalogue,s,multiplier):null);
      for(const [i,s] of b.scores.entries())if(marked(s)&&!values[i])invalid.push(i);
      // All marked records must pass. Never downgrade an invalid reward record to
      // a legacy score: it would occupy the permanent first-score key forever.
      if(invalid.length)return invalidReply();
      const statements=[],grants=[];const sessionHash=await digest(tokenFrom(req));
      for(const [i,s] of b.scores.entries()){
        const grant=values[i];
        if(grant){grants.push(statements.length);statements.push(db.stmt('INSERT OR IGNORE INTO family_study_rewards(profile_id,path,question,choice,coins,multiplier,earned_at) SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM family_scores WHERE profile_id=? AND path=? AND question=?) AND EXISTS(SELECT 1 FROM family_sessions WHERE digest=? AND profile_id=? AND site=? AND expires>?)',p.id,s.path,s.question,s.choice,grant.coins,grant.multiplier,t,p.id,s.path,s.question,sessionHash,p.id,site,t));}
        statements.push(db.stmt('INSERT OR IGNORE INTO family_scores(profile_id,path,question,choice,correct,topic,recorded_at) SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM family_sessions WHERE digest=? AND profile_id=? AND site=? AND expires>?)',p.id,s.path,s.question,s.choice,(grant?grant.correct:s.correct)?1:0,safeTopic(s.topic),t,sessionHash,p.id,site,t));
      }
      // If activation raced this request, the D1 insert trigger aborts the whole
      // batch (including first scores). The generic 503 is retryable; never
      // downgrade the marked attempt or mint at the previous rate.
      const results=statements.length?await db.batch(statements):[];
      if(!await db.first('SELECT digest FROM family_sessions WHERE digest=? AND profile_id=? AND site=? AND expires>?',sessionHash,p.id,site,t))error(401,'Sign in to continue.');
      if(wantsRewards){const receipt=await rewardReceipt(db,p,sign);return response({ok:true,accepted:b.scores.length,studyRewardTotal:receipt?.total??null,rewardPolicy:await studyRewardPolicy(db),newGrants:grants.reduce((n,i)=>n+(results[i]?.meta?.changes||0),0)});}
      return response({ok:true,accepted:b.scores.length});
    }
    if(req.method==='GET'&&route==='tasks'){
      childSite();const p=await requireProfile();own(p,url.searchParams.get('profile'));
      if(p.role!=='child')return response({tasks:[],target:0,seconds:0});
      const [tasks,target,activity]=await Promise.all([
       db.all('SELECT id,title,path,due,priority,done_at FROM family_assignments WHERE profile_id=? ORDER BY done_at IS NOT NULL,priority DESC,due,created_at DESC LIMIT 100',p.id),
       db.first('SELECT minutes FROM family_targets WHERE profile_id=?',p.id),
       db.first('SELECT COUNT(*)*30 AS seconds FROM family_activity WHERE profile_id=? AND day=?',p.id,isoDay(t))
      ]);return response({tasks,target:target?.minutes||0,seconds:activity.seconds||0});
    }
    if(req.method==='POST'&&route==='task-done'){
      childSite();const p=await requireProfile(),b=await jsonBody(req);own(p,b.profile);
      if(p.role!=='child'||typeof b.id!=='string'||!/^[a-f0-9]{32}$/.test(b.id)||typeof b.done!=='boolean')error(400,'Invalid task.');
      const q=await db.run('UPDATE family_assignments SET done_at=? WHERE id=? AND profile_id=?',b.done?t:null,b.id,p.id);if(!q.meta.changes)error(404,'Task not found.');return response({ok:true});
    }
    if(req.method==='POST'&&route==='activity'){
      childSite();const p=await requireProfile(),b=await jsonBody(req);own(p,b.profile);if(!safePath(b.path,p.grade)&&!(typeof b.path==='string'&&new RegExp('^binder:grade'+p.grade+'-[a-z0-9-]{2,100}$').test(b.path)))error(400,'Invalid lesson.');
      if(p.role==='child')await db.run('INSERT OR IGNORE INTO family_activity(profile_id,bucket,path,day) VALUES(?,?,?,?)',p.id,Math.floor(t/30),b.path,isoDay(t));
      return response({ok:true});
    }
    error(404,'Not found.');
  }catch(e){
    if(e?.status)return respond({error:e.message,...(e.code?{code:e.code}:{})},e.status);
    // Never log credentials, names, tokens, score contents or database error payloads.
    return respond({error:'Study cloud is temporarily unavailable. Your local study can continue.'},503);
  }
}
