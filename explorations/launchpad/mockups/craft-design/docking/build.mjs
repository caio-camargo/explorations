import {readFileSync,writeFileSync} from 'node:fs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const src=['geometry.js','render.js','controls.js'].map(read).join('\n');
new Function(src);
writeFileSync(new URL('docking.html',import.meta.url),read('layout.html')+'\n'+src+'\n</script></body></html>');
