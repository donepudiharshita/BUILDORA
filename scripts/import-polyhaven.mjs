import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';

const ids = process.argv.slice(2);
if (!ids.length || ids.some(id => !/^[A-Za-z0-9_]+$/.test(id))) throw new Error('Provide Poly Haven model IDs.');
const headers = { 'User-Agent': 'BuildoraAssetBrowser/1.0' };
const folder = new URL('../public/models/', import.meta.url);
await mkdir(folder, { recursive: true });

async function get(url) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(35_000) });
  if (!response.ok) throw new Error(response.status + ' ' + url);
  return response;
}
async function checked(file) {
  const bytes = Buffer.from(await (await get(file.url)).arrayBuffer());
  if (bytes.length !== file.size || (file.md5 && createHash('md5').update(bytes).digest('hex') !== file.md5))
    throw new Error('Invalid download: ' + file.url);
  return bytes;
}
function padded(bytes, fill = 0) {
  return Buffer.concat([bytes, Buffer.alloc((4-bytes.length%4)%4, fill)]);
}
async function pack(id) {
  const files = await (await get('https://api.polyhaven.com/files/' + id)).json();
  const entry = files.gltf?.['1k']?.gltf;
  if (!entry) throw new Error('No 1K glTF: ' + id);
  const json = JSON.parse((await checked(entry)).toString('utf8'));
  const parts = [];
  let offset = 0;
  const append = bytes => {
    const start = offset;
    const block = padded(bytes);
    parts.push(block);
    offset += block.length;
    return start;
  };
  for (const [index, source] of json.buffers.entries()) {
    const details = entry.include[source.uri];
    if (!details) throw new Error('Missing buffer ' + source.uri);
    const bytes = await checked(details);
    if (bytes.length < source.byteLength) throw new Error('Truncated buffer ' + source.uri);
    const start = append(bytes);
    for (const view of json.bufferViews) if (view.buffer === index) {
      view.byteOffset = start + (view.byteOffset ?? 0);
      // Leave the original buffer index intact until all offsets have been assigned.
    }
  }
  for (const view of json.bufferViews) view.buffer = 0;
  for (const image of json.images ?? []) {
    if (!image.uri) continue;
    const details = entry.include[image.uri];
    if (!details) throw new Error('Missing texture ' + image.uri);
    const bytes = await checked(details);
    const mimeType = /\.png$/i.test(image.uri) ? 'image/png' : /\.jpe?g$/i.test(image.uri) ? 'image/jpeg' : null;
    if (!mimeType) throw new Error('Unsupported texture ' + image.uri);
    image.bufferView = json.bufferViews.length;
    json.bufferViews.push({ buffer: 0, byteOffset: append(bytes), byteLength: bytes.length });
    image.mimeType = mimeType;
    delete image.uri;
  }
  json.buffers = [{ byteLength: offset }];
  const manifest = padded(Buffer.from(JSON.stringify(json)), 32);
  const header = Buffer.alloc(20);
  header.write('glTF',0); header.writeUInt32LE(2,4);
  header.writeUInt32LE(28+manifest.length+offset,8);
  header.writeUInt32LE(manifest.length,12); header.write('JSON',16);
  const binaryHeader = Buffer.alloc(8);
  binaryHeader.writeUInt32LE(offset,0); binaryHeader.writeUInt32LE(0x004e4942,4);
  const glb = Buffer.concat([header,manifest,binaryHeader,...parts]);
  await writeFile(new URL('ph-' + id + '.glb',folder),glb);
  console.log(id + ': ' + (glb.length/1e6).toFixed(2) + ' MB');
}
let failed = false;
for (let index=0; index<ids.length; index+=3) {
  const results = await Promise.allSettled(ids.slice(index,index+3).map(pack));
  for (const result of results) if (result.status === 'rejected') {
    console.error(result.reason.message);
    failed = true;
  }
}
if (failed) process.exitCode = 1;
