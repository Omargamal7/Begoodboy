'use strict';
const writeOutput = require('./output.cjs');
const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),bank=JSON.parse(read('app/activities/grade-5/german-revision/data.json')),lessons=JSON.parse(read('app/activities/grade-5/german-revision/lessons.json'));
const template=read('app/activities/shared/german-revision/template.html'),css=read('app/activities/shared/german-revision/style.css')+'\n'+read('app/activities/shared/german-revision/german.css')+'\n[hidden]{display:none!important}',js=read('app/activities/shared/german-revision/app.js'),pages=JSON.parse(read('app/assets/grade-5/german/assessment-pages.json'));
const json=x=>JSON.stringify(x).replace(/</g,'\u003c');
const names={};
for(const [k,uri] of Object.entries(pages)){
 const m=String(uri).match(/^data:image\/([a-z0-9+.-]+);base64,([A-Za-z0-9+/=]+)$/i);
 if(!m) throw Error('Expected base64 image data URI for '+k);
 const ext=m[1]==='jpeg'?'jpg':m[1].toLowerCase();
 const safe=k.replace(/[^a-z0-9]+/gi,'-').toLowerCase()+'.'+ext;
 writeOutput(path.join(root,'grade-5/german/packs/images',safe),Buffer.from(m[2],'base64'));
 names[k]=safe;
}
for(const [edition,title,classEdition,file,prefix] of [['grade5','Grade 5 (2026–2027)',false,'grade-5/german/packs/october-revision.html','images/'],['class-grade5','Primary 5 · class edition',true,'grade-5/german/packs/class/october-arabic-help.html','../images/']]){
 const data={...bank,lessons,edition,title,classEdition};delete data.student;
 const pageRefs=Object.fromEntries(Object.entries(names).map(([k,v])=>[k,prefix+v]));
 const html=template.replaceAll('__TITLE__',title).replace('/*__STYLE__*/',css).replace('/*__DATA__*/',json(data)).replace('/*__PAGES__*/',json(pageRefs)).replace('/*__APP__*/',js);
 writeOutput(path.join(root,file),html);console.log(JSON.stringify({file,bytes:Buffer.byteLength(html),images:Object.keys(pageRefs).length,groups:data.groups.length,questions:data.groups.reduce((n,g)=>n+g.questions.length,0)}));
}
