// node workshops.mjs <output-directory> [--check] [gear control station fleet radial interstage selene airspace airframe]
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {reader} from './workshop-tools.mjs';
const read=reader(import.meta.url);
const all=['gear','control','station','fleet','radial','interstage','selene','airspace','airframe'];
const args=process.argv.slice(2),check=args.includes('--check');
const [output,...selected]=args.filter(a=>a!=='--check');
if(!output||output.startsWith('-')||selected.some(a=>!all.includes(a)))
  throw Error('Use node workshops.mjs <output-directory> [--check] ['+all.join(' ')+']');
const dir=resolve(output);
mkdirSync(dir,{recursive:true});
for(const name of selected.length?selected:all){
  const {geometry,shader}=await import('./'+name+'/build.mjs');
  const script=[geometry,shader,read(name+'/controls.js')].join('\n');
  new Function(script);
  if(check){
    const kit=new Function(geometry+'\nreturn {hardware,reference,chain,point,dot,cross}')();
    const {check:verify}=await import('./'+name+'/check.mjs');
    verify(kit);
  }
  const file=join(dir,name+'.html');
  writeFileSync(file,read(name+'/layout.html')+'\n<script>\n'+script+'\n</script></body></html>\n');
  console.log(file);
}
