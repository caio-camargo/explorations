import {reader} from '../workshop-tools.mjs';
const read=reader(import.meta.url);
import referenceData from './extract.mjs';
const lib=read('../docking/' + 'geometry.js');
const common=lib.slice(lib.indexOf("'use strict'"),lib.indexOf('  const ice=id')).replace('function hardware({id,mode,hatch}){','function hardware({id,ship}){');
let shader=read('../docking/' + 'render.js')
 .replace('let nodes=[],radius=5;', 'let nodes=[],radius=5,pose;')
 .replace('nodes=hardware(design).nodes;', '({nodes,pose}=hardware(design));')
 .replace('if(!g.count)continue;', 'g.hidden=g.visible&&!g.visible(cam.t);if(!g.count||g.hidden)continue;')
 .replace('if(g.count){','if(g.count&&!g.hidden){')
 .replace('const view=chain','pose(cam.t);const view=chain')
 .replace('const span=Math.max((x1-x0)*h/w/.87,(y1-y0)/.86,cam.pair?1.96:1.6)*.5/cam.zoom;', 'const span=cam.span/cam.zoom;')
 .replace('const crop=[(x1+x0)*.5+cam.dx*span,(y1+y0)*.5+span*cam.dy,h/w/span,1/span];', 'const pivot=point(view,cam.focus);const crop=[pivot[0]+cam.dx*span,pivot[1]+span*cam.dy,h/w/span,1/span];')
 .replace('for(let i=0;i<v.length;i+=36)','for(let i=0;i<v.length;i+=144)')
 .replace('radius=Math.sqrt(extent)*1.04','radius=Math.sqrt(extent)*1.16')
 .replace('2400000','1500000')
 .replaceAll('1536','1280');
const models=common+read('gear.js');
const geometry=referenceData+'\n'+models;
export {geometry,shader};
