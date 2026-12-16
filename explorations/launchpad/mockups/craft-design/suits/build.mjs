import {readFileSync, writeFileSync} from 'node:fs';
const read=f=>readFileSync(new URL(f, import.meta.url),'utf8');
const src=[read('../../../app/suit-art.js'),'const {suits,suitModel,chain,X,Y,Z,O,plus,minus,times,dot,cross,unit,mix,clamp,smooth,sin,cos,PI,TAU,frame,at,rx,ry,rz,vector,point,rgb}=SUIT_ART.studio;',read('renderer.js'),read('controls.js')].join('\n');
new Function(src);
writeFileSync(new URL('suits.html',import.meta.url),read('layout.html')+src+'\n</script></body></html>');
