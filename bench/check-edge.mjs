// The WebAssembly builds must answer exactly as the native addons do.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHost } from '../apps/edge/app/engine/wasm-host.ts';

const at = (p) => new URL(`../${p}`, import.meta.url);
const require = createRequire(import.meta.url);
const plugin = (n) => `packages/nativescript-blood-${n}`;
const wasm = (n) => readFileSync(at(`${plugin(n)}/native/build/wasm/${n}.wasm`)).toString('base64');
const addon = (n) => require(at(`${plugin(n)}/platforms/macos/blood_${n}.node`).pathname);

const paths = [...JSON.parse(readFileSync(at('bench/data/paths.json'), 'utf8')), 'docs/Übersicht 🎄 näher.md', ''];
const lines = paths.map((p) => p + '\n').join('');
const host = createHost(wasm('fuzzy'), wasm('markdown'));
const fuzzy = addon('fuzzy');
const markdown = addon('markdown');
const packed = fuzzy.pack(lines, paths.length);

for (let round = 0; round < 2; round++) {
  host.load(lines, paths.length);
  for (const q of ['', 'm', 'main', 'viewts', 'listview', 'androidruntime', 'src test', 'Übersicht', 'näher', 'README', 'zzzzqqq']) {
    const out = new ArrayBuffer(400);
    const n = fuzzy.rank(q, packed, paths.length, out);
    const pairs = new Uint32Array(out);
    const want = Array.from({ length: n }, (_, i) => {
      const line = paths[pairs[i * 2]];
      const hits = new ArrayBuffer(line.length * 4);
      return { index: pairs[i * 2], positions: Array.from(new Uint32Array(hits, 0, fuzzy.positions(q, line, hits))) };
    });
    assert.deepEqual(host.search(q, 50), want, q);
  }
}
const docs = { ...JSON.parse(readFileSync(at('bench/data/markdown.json'), 'utf8')), empty: '', unicode: '# 🎄 Ünïcode\n\n**näher**', grows: '<'.repeat(5000) };
for (const [name, doc] of Object.entries(docs)) assert.equal(host.render(doc), markdown.render(doc, 2), name);
console.log('ok: WebAssembly and native agree');
