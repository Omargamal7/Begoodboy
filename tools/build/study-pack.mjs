// Build source-grounded revision cards and independent practice for an assessment.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import writeOutput from './output.cjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
if(process.argv[2]==='--init'){
  const [, , ,grade,subject,assessment,slug]=process.argv;
  if(!/^grade-[56]$/.test(grade)||!/^\d{4}-\d{2}-\d{2}$/.test(assessment)||
     ![subject,slug].every(s=>typeof s==='string' && /^[a-z0-9-]+$/.test(s)))throw Error('Usage: --init grade-5|grade-6 subject YYYY-MM-DD slug');
  const scope=JSON.parse(fs.readFileSync(path.join(root,'docs/indexes/overrides.json'),'utf8'))[grade].find(x=>x.date===assessment&&x.subject===subject);
  if(!scope)throw Error('Unknown assessment');
  const spec={grade,subject,assessment,slug,title:'',lang:['arabic','religion','social-studies'].includes(subject)?'ar':'en',
    scope:scope.scopeSummary,source:scope.sources?.[0]?.source||'',warmup:[],cards:[],items:[]};
  const out=path.join(root,'tools/source/revision',grade+'-'+subject+'-'+assessment+'-'+slug+'.json');
  fs.writeFileSync(out,JSON.stringify(spec,null,2)+'\n',{flag:'wx'});console.log(out);process.exit(0);
}
const input=process.argv.slice(2).find(a=>!a.startsWith('--'));
if(!input)throw Error('Usage: node tools/build/study-pack.mjs <revision.json> [--audit|--check]');
const d=JSON.parse(fs.readFileSync(path.resolve(input),'utf8'));
const slug=/^[a-z0-9-]+$/;
if(!/^grade-[56]$/.test(d.grade)||!slug.test(d.subject)||!slug.test(d.slug)||!/^\d{4}-\d{2}-\d{2}$/.test(d.assessment))throw Error('Invalid grade, subject, assessment or slug');
const folder=d.grade+'/'+d.subject;
const source=path.resolve(root,d.source);
if(!source.startsWith(path.resolve(root,folder,'sources')+path.sep)||!fs.statSync(source).isFile())throw Error('Expected canonical subject source');
const exams=JSON.parse(fs.readFileSync(path.join(root,'docs/indexes/overrides.json'),'utf8'));
if(!exams[d.grade].some(x=>x.subject===d.subject && x.date===d.assessment))throw Error('Assessment missing from scope index');
if(!d.cards?.length||!d.items?.length)throw Error('Supply teaching cards and independent practice');
const text=v=>typeof v==='string'&&v.trim().length>0;
const manifestPath=path.join(root,'docs/text/manifest.json');
const pages=JSON.parse(fs.readFileSync(manifestPath,'utf8'))[d.source]?.pages.length;
if(!pages)throw Error('Canonical source is missing from the page index');
for(const c of [...d.cards,...d.items,...(d.warmup||[])]){
  if(!text(c.prompt)||!Number.isInteger(c.pdf)||c.pdf<1||c.pdf>pages||!Number.isInteger(c.printed)||c.printed<1||c.verifiedBy!=='image')throw Error('Missing question text or verified page citation');
}
for(const card of [...d.cards,...(d.warmup||[])])if(!text(card.answer))throw Error('Missing teaching answer');
if(!text(d.title)||!text(d.scope)||!text(d.lang))throw Error('Missing title, scope or language');
for(const q of d.items){
  if(q.type==='recall' && text(q.answer))continue;
  if(!['mcq','tf'].includes(q.type)||!Array.isArray(q.options)||q.options.length<2||q.options.some(o=>!text(o))||new Set(q.options).size!==q.options.length||
      !Number.isInteger(q.answer)||q.answer<0||q.answer>=q.options.length||q.type==='tf'&&q.options.length!==2)throw Error('Expected single-correct options or spoken recall');
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const out=path.join(root,folder,'assessments',d.assessment+'-'+d.slug+'.html');
const ref=path.relative(path.dirname(out),source).split(path.sep).map(encodeURIComponent).join('/');
const cite=c=>'<small><a href="'+ref+'#page='+c.pdf+'">'+esc(path.basename(source))+' · PDF '+c.pdf+' · printed '+c.printed+'</a></small>';
const card=c=>'<details><summary>'+esc(c.prompt)+'</summary><p>'+esc(c.answer)+'</p>'+cite(c)+'</details>';
const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(d.title)}</title><style>body{font:1.12rem/1.6 system-ui;color:#153344;background:#f6f9f9;max-width:44rem;margin:auto;padding:1rem}section,details,fieldset{background:white;border:1px solid #a6b9bd;border-radius:.6rem;margin:1rem 0;padding:1rem}summary,button{cursor:pointer}button{font:inherit;padding:.6rem;margin:.2rem}small{display:block;overflow-wrap:anywhere}textarea{width:96%;height:7rem}</style>
<a href="../../../index.html">Study hub</a><main><h1 dir="auto">${esc(d.title)}</h1><p dir="auto">${esc(d.scope)}</p>
${d.warmup?.length?'<h2>Remember earlier lessons</h2>'+d.warmup.map(card).join(''):''}
<h2>Study with a parent</h2><section dir="auto" lang="${esc(d.lang)}">${d.cards.map(card).join('')}</section>
<h2>Try it yourself</h2>${d.items.map((q,i)=>q.type==='recall'?'<p>Spoken practice · unscored</p><div dir="auto">'+card(q)+'</div>':'<fieldset data-item="'+i+'"><legend dir="auto">'+esc(q.prompt)+'</legend>'+q.options.map((o,k)=>'<button data-answer="'+k+'">'+esc(o)+'</button>').join('')+'<p aria-live="polite"></p>'+cite(q)+'</fieldset>').join('')}
<p id="score" role="status"></p><p><button id="read">Read the lesson aloud</button><button id="stop">Stop reading</button></p><p role="status" id="speech"></p><details><summary>Missed items</summary><textarea readonly aria-label="Copy missed items"></textarea></details></main>
<script>
const items=${JSON.stringify(d.items).replaceAll('<','\\u003c')};
const key=${JSON.stringify('revision:'+folder+'/'+d.assessment+'/'+d.slug)};
let first={};try{first=JSON.parse(localStorage.getItem(key))||{};}catch{}
function refresh(){
 const ids=Object.keys(first).filter(i=>items[i] && items[i].prompt===first[i].prompt && items[i].type!=='recall');
 document.querySelector('#score').textContent='First try: '+ids.filter(i=>first[i].right).length+' of '+ids.length;
 document.querySelector('textarea').value=JSON.stringify(ids.filter(i=>!first[i].right).map(i=>({prompt:items[i].prompt,pdf:items[i].pdf,source:${JSON.stringify(d.source)}})),null,2);
}
for(const group of document.querySelectorAll('fieldset')){
 const i=group.dataset.item,q=items[i];group.onclick=e=>{
 if(!e.target.matches('button'))return;
 const right=Number(e.target.dataset.answer)===q.answer;
 if(first[i]?.prompt!==q.prompt){first[i]={prompt:q.prompt,right};try{localStorage.setItem(key,JSON.stringify(first));}catch{}}
 group.querySelector('p').textContent=right?'Correct.':'Check the source page and try again.';
 refresh();
 };
}
document.querySelector('#read').onclick=()=>{
 const synth=window.speechSynthesis, lang=${JSON.stringify(d.lang)};
 const voice=synth?.getVoices().find(v=>v.localService && v.lang.split('-')[0]===lang);
 if(!voice){document.querySelector('#speech').textContent='No offline voice is available for this language.';return;}
 synth.cancel();
 const message=new SpeechSynthesisUtterance(Array.from(document.querySelectorAll('h1, summary, legend')).map(e=>e.textContent).join('. '));
 message.lang=lang;message.voice=voice;synth.speak(message);
};
document.querySelector('#stop').onclick=()=>window.speechSynthesis?.cancel();
refresh();
</script></html>\n`;
if(!process.argv.includes('--audit'))writeOutput(out,html);
console.log(path.relative(root,out));
