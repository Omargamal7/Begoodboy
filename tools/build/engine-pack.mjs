// Generate learner entry points. Keep the grade folders beside app/ when copying offline.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import writeOutput from './output.cjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
let menu='<details><summary>Individual offline ICT lessons</summary><ul>\n';
for(const grade of ['grade-5','grade-6']){
  const folder='app/lessons/'+grade+'/ict';
  const scripts=fs.readdirSync(path.join(root,folder)).filter(n=>n.endsWith('.js')).sort();
  const scriptTags=scripts.map(n=>`<script src="../../../${folder}/${n}"></script>`).join('\n');
  for(const name of scripts){
    const context=vm.createContext({});
    context.window=context;
    vm.runInContext(read('app/engine/common.js'),context);
    vm.runInContext(read(folder+'/'+name),context);
    for(const lesson of Object.values(context.LESSONS)){
      const file=grade+'/computer/packs/'+lesson.id+'.html';
      const html=`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(lesson.title)}</title>
<link rel="stylesheet" href="../../../app/engine/sheet.css">
<a href="../../../index.html">Study hub</a><main id="app"></main>
<script src="../../../app/engine/sheet.js"></script>
<script src="../../../app/engine/common.js"></script>
${scriptTags}
<script>
if (!location.hash) history.replaceState(null, '', '#${lesson.id}');
SheetEngine.boot(document.getElementById('app'));
</script></html>
`;
      writeOutput(path.join(root,file),html);
      menu+='<li><a href="'+file+'">'+grade+' · '+escape(lesson.where)+' · '+escape(lesson.title)+'</a></li>\n';
    }
  }
}
const start='<!-- ICT COPIES -->', end='<!-- END ICT COPIES -->';
const hub=read('index.html');
const section=start+'\n'+menu+'</ul></details>\n'+end;
const result=hub.includes(start)?hub.slice(0,hub.indexOf(start))+section+hub.slice(hub.indexOf(end)+end.length):hub.replace('<div id="app"',section+'\n<div id="app"');
writeOutput(path.join(root,'index.html'),result);
