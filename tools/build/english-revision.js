'use strict';
const writeOutput = require('./output.cjs');
const fs=require('fs');
const path=require('path');
const root=path.resolve(__dirname,'../..');
const shared=path.join(root,'app/activities/shared/english-revision');
const template=fs.readFileSync(path.join(shared,'app.html'),'utf8');
const css=fs.readFileSync(path.join(shared,'app.css'),'utf8');
const js=fs.readFileSync(path.join(shared,'app.js'),'utf8');
const safeJSON=x=>JSON.stringify(x).replace(/</g,'\u003c');
const parseDataUri=uri=>{
  const m=String(uri).match(/^data:image\/([a-z0-9+.-]+);base64,([A-Za-z0-9+/=]+)$/i);
  if(!m) throw Error('Expected base64 image data URI');
  return {ext:m[1]==='jpeg'?'jpg':m[1].toLowerCase(), buf:Buffer.from(m[2],'base64')};
};
for(const [slug,folder] of [['grade-5','grade-5'],['grade-6','grade-6']]){
  const bank=JSON.parse(fs.readFileSync(path.join(root,'app/activities',folder,'english-revision/data.json'),'utf8'));
  const pages=JSON.parse(fs.readFileSync([path.join(root,folder,'english/assessment-pages.json'),path.join(root,folder,'english/sources/assessment-pages.json')].find(p=>fs.existsSync(p)),'utf8'));
  const pageRefs={};
  for(const [k,uri] of Object.entries(pages)){
    const {ext,buf}=parseDataUri(uri);
    const name='page-'+String(k).padStart(2,'0')+'.'+ext;
    writeOutput(path.join(root,folder,'english/packs/images',name),buf);
    pageRefs[k]='images/'+name;
  }
  const html=template.replaceAll('__CHILD__',bank.child).replaceAll('__GRADE__',bank.grade).replace('/*__STYLE__*/',css).replace('/*__DATA__*/',safeJSON(bank)).replace('/*__ASSETS__*/',safeJSON(pageRefs)).replace('/*__APP__*/',js);
  const out=path.join(root,folder,'english/packs/october-revision.html');
  writeOutput(out,html);
  console.log(JSON.stringify({child:bank.child,file:path.relative(root,out),bytes:Buffer.byteLength(html),images:Object.keys(pageRefs).length,sections:bank.sections.length,items:bank.sections.reduce((n,s)=>n+s.items.length,0),models:bank.sections.filter(s=>s.kind==='model').length}));
}
