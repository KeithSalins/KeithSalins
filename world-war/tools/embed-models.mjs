/** Rewrites every model.glb in a build folder as standard glTF JSON with its buffer embedded. Usage: node tools/embed-models.mjs <build folder> */
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(process.argv[2], 'assets', 'fighters');
let count = 0;
for (const entry of readdirSync(root, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const file = join(root, entry.name, 'model.glb'), glb = readFileSync(file);
  if (glb.toString('latin1', 0, 4) !== 'glTF') throw new Error(`${file} is not a binary glTF`);
  const jsonLength = glb.readUInt32LE(12), json = JSON.parse(glb.toString('utf8', 20, 20 + jsonLength)), start = 28 + jsonLength;
  const bin = glb.subarray(start, start + json.buffers[0].byteLength);
  json.buffers[0].uri = `data:application/octet-stream;base64,${bin.toString('base64')}`;
  writeFileSync(join(root, entry.name, 'model.json'), JSON.stringify(json));
  rmSync(file); count++;
}
console.log(`embedded ${count} models`);
