/**
 * Bake Rift Titan clips and write a GLB for Unity (glTFast).
 *
 * Usage: node scripts/export-glb.js
 */
import { Blob } from 'node:buffer';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { exportTitanGlb } from '../src/exportGltf.js';

if (typeof globalThis.Blob === 'undefined') globalThis.Blob = Blob;

if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReader {
    result = null;
    onloadend = null;
    readAsArrayBuffer(blob) {
      Promise.resolve(blob.arrayBuffer()).then((buf) => {
        this.result = buf;
        if (typeof this.onloadend === 'function') this.onloadend({ target: this });
      });
    }
  };
}

const OUT = '/cursor/stores/self/media/aot-titan/rift-titan.glb';

const glb = await exportTitanGlb();
await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, Buffer.from(glb.arrayBuffer));

const loader = new GLTFLoader();
const parsed = await new Promise((resolve, reject) => {
  loader.parse(
    glb.arrayBuffer,
    pathToFileURL(path.dirname(OUT)).href + '/',
    resolve,
    reject,
  );
});

const clipNames = (parsed.animations || []).map((a) => a.name);
const nodeCount = (() => {
  let n = 0;
  parsed.scene.traverse(() => {
    n += 1;
  });
  return n;
})();

console.log(JSON.stringify({
  out: OUT,
  bytes: glb.arrayBuffer.byteLength,
  parsedNodes: nodeCount,
  parsedClips: clipNames,
  baked: glb.baked,
  failed: glb.failed,
  includedHair: glb.includedHair,
  includedMap: glb.includedMap,
}, null, 2));

if (glb.failed.length) {
  console.error('Some clips failed to bake');
  process.exitCode = 1;
}
if (clipNames.length !== glb.baked.length) {
  console.error('Parsed clip count does not match baked count');
  process.exitCode = 1;
}
