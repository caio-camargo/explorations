import {reader} from '../workshop-tools.mjs';
import {common} from '../station/library.mjs';
import {shader as flight} from '../airspace/build.mjs';
const read=reader(import.meta.url);
const geometry=read('../airspace/fleet.js')+'\n'+read('catalog.js')+'\n'+
  common.replace('school,kind,stock','school,parts,solo=-1')+read('models.js');
// The assembly can separate along the mounts. Reframe when that gap changes.
const shader=flight.replace('g.local(cam.t,cam.phase)','g.local(cam.t,cam.phase,cam.gap)')
  .replace('g.local(1)','g.local(1,0,cam.gap)')
  .replace('cam.roll,w,h','cam.roll,cam.gap,w,h')
  .replace('highlight*.72','highlight*.46');
export {geometry,shader};
