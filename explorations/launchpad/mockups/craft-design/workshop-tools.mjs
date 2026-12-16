import {readFileSync} from 'node:fs';

// These studies share shader and geometry snippets with the docking workshop.
// Normalise line endings so the same sections match on Linux and Windows.
export function reader(base){
  return file=>readFileSync(new URL(file,base),'utf8').replaceAll('\r','');
}
