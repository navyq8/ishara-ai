// Keep the lesson separate from any local samples, outputs or research tools.
import {copyFile, mkdir} from 'node:fs/promises';
import {dirname} from 'node:path';

const files = [
  'index.html', 'classroom.mjs', 'assets/mark.svg',
  'avatar/counting.mjs', 'avatar/rig.mjs', 'tutor/lessons.mjs',
];
const copies = files.map(name => ['web/' + name, name]);
copies.push(['LICENSE', 'LICENSE'], ['node_modules/three/LICENSE', 'three/LICENSE']);
for (const name of ['three.module.min.js', 'three.core.min.js']) {
  copies.push(['node_modules/three/build/' + name, 'three/' + name]);
}
for (const [source, name] of copies) {
  await mkdir(dirname('dist/' + name), {recursive: true});
  await copyFile(source, 'dist/' + name);
}
console.log('Classroom built in dist/');
