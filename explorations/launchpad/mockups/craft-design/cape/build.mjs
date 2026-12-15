import {readFileSync, writeFileSync} from 'node:fs';
const read=f=>readFileSync(new URL(f, import.meta.url),'utf8');
const src=['scenery.js','grounds.js','renderer.js','controls.js'].map(read).join('\n');
new Function(src);
writeFileSync(new URL('cape.html',import.meta.url),read('layout.html')+src+'\n</script></body></html>');
