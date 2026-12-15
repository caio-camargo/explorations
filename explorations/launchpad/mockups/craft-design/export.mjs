// node export.mjs <output.html> [tanks|parts|families] — single, local file, with only the ship renderer.
// Anchor to declarations so edits in terrain and sky don't change the selection.
import {readFileSync,writeFileSync} from 'node:fs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const src=read('../../app/gl.js');
function section(from,to){
  const a=src.indexOf('\n'+from),b=to?src.indexOf('\n'+to,a+1):src.length;
  if(a<0||b<=a)throw Error('Review app/gl.js at '+from);
  return src.slice(a,b);
}
const mesh=[
  section('const cv=document','const SUN='),
  section('const MESH_VS=', 'const LINE_VS='),
  section('function mkProg(', '// city texture:'),
  section('let SHIP_SHADOW=', '// ---- the moons'),
  section('function makeMesh(', '// ---- flight marks'),
  section('const MARKS=', '// the skin'),
  section('let HULL_FX=', '// (Q640, PLAYTEST'),
  section('function tube(', '// an open lattice tower'),
  src.split('\n').find(l=>l.startsWith('const FONT57=')),
  section('function mat4(')
].join('\n');
const html=read('index.html').replace(/<script src="([^"]+)"><\/script>/g,(_,file)=>{
  if(file.includes('sim/')&&!/\/(core|vessel|flight|power)\.js$/.test(file))return '';
  const code=file.endsWith('/gl.js')?mesh:read(file);
  return '<script>\n'+code.replace(/<\/script/gi,'<\\/script')+'\n</script>';
});
if(!process.argv[2])throw Error('Supply the output path');
const study=process.argv[3];
if(study&&!['parts','tanks','families'].includes(study))throw Error('Unknown study');
writeFileSync(process.argv[2],study?html.replace('<html lang="en">','<html lang="en" data-study="'+study+'">'):html);
