/**
 * Sculpts the barista and saves the mesh to public/barista.bin. Run `npm run sculpt` after
 * changing src/scene/figure.ts. Doing it here saves every visitor a few seconds of work.
 *
 * File: header length (uint32), JSON header, then each part's arrays, 4-byte aligned.
 * Positions are 16-bit steps within the part's bounds; normals and colours are 8-bit.
 */
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true }, logLevel: 'error' });
const { buildFigure } = await server.ssrLoadModule('/src/scene/figure.ts');
const figure = buildFigure();
await server.close();

const chunks = [];
let offset = 0;
const add = (array) => {
  const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
  const at = offset;
  const padding = (4 - (bytes.length % 4)) % 4;
  chunks.push(bytes, Buffer.alloc(padding));
  offset += bytes.length + padding;
  return [at, array.length];
};

const header = {};
for (const [name, { position, normal, color, index }] of Object.entries(figure)) {
  let limit = 0;
  for (const x of position) limit = Math.max(limit, Math.abs(x));
  header[name] = {
    limit,
    position: add(Int16Array.from(position, (x) => Math.round((x / limit) * 32767))),
    normal: add(Int8Array.from(normal, (x) => Math.round(x * 127))),
    color: color && add(Uint8Array.from(color, (x) => Math.round(Math.min(1, x) * 255))),
    index: add(Uint16Array.from(index)),
  };
  if (index.some((i) => i >= position.length / 3)) throw new Error(`${name} has a hole in it`);
  if (position.length / 3 > 65535) throw new Error(`${name} has too many points for 16-bit indices`);
}
const json = Buffer.from(JSON.stringify(header).padEnd(Math.ceil(JSON.stringify(header).length / 4) * 4));
const size = Buffer.alloc(4);
size.writeUInt32LE(json.length);
writeFileSync('public/barista.bin', Buffer.concat([size, json, ...chunks]));
console.log(`public/barista.bin: ${Math.round((offset + json.length) / 1024)} kB`);
process.exit(0);
