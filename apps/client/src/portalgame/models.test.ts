import { describe, expect, test } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { pack } from './pack.ts';

/** One triangle as Sculta writes it: whole metres, not packed. */
function plain(at: number[]): Uint8Array {
    const bin = new Uint8Array(80), json = new TextEncoder().encode(JSON.stringify({ asset: { version: '2.0' }, nodes: [{ name: 'a', mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2 }] }], accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' }, { bufferView: 1, componentType: 5126, count: 3, type: 'VEC3' }, { bufferView: 2, componentType: 5123, count: 3, type: 'SCALAR' }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 36 }, { buffer: 0, byteOffset: 72, byteLength: 6 }], buffers: [{ byteLength: 80 }] }).padEnd(1200));
    bin.set(new Uint8Array(new Float32Array([...at, 0, 0, 1, 0, 0, 1, 0, 0, 1]).buffer)); bin.set(new Uint8Array(new Uint16Array([0, 1, 2]).buffer), 72);
    // (inside a bigger buffer, as node hands small files out)
    const all = new Uint8Array(64 + 28 + json.length + 80), out = all.subarray(64), w = new DataView(all.buffer, 64); [0x46546c67, 2, out.length, json.length, 0x4e4f534a].forEach((v, i) => w.setUint32(i * 4, v, true)); out.set(json, 20); w.setUint32(20 + json.length, 80, true); out.set(bin, 28 + json.length); return out;
}
test('a packed part is where it was, to a tenth of a millimetre on a metre', () => {
    const at = [1, 2, 3, 2.5, 2, 3, 1, 4.25, 3], b = pack(plain(at)), d = new DataView(b.buffer, b.byteOffset), n = d.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + n))), o = j.nodes[0];
    at.forEach((v, i) => { const k = i % 3, got = (d.getInt16(28 + n + Math.floor(i / 3) * 8 + k * 2, true) / 32767) * o.scale[k] + o.translation[k]; expect(Math.abs(got - v)).toBeLessThan(1e-4); });
    expect(j.buffers[0].byteLength).toBe(24 + 12 + 8);
});

for (const game of ['berget', 'flyg', 'bmx']) describe(game, () => {
const DIR = `src/${game}/models/`, files = readdirSync(DIR).filter((f) => f.endsWith('.glb'));
test('the models are as small as agreed: 1.5 MB a file, 4 MB together, nothing that needs a decoder of its own', () => {
    const size = files.map((f) => statSync(DIR + f).size);
    expect(Math.max(...size)).toBeLessThan(1.5e6);
    expect(size.reduce((a, b) => a + b, 0)).toBeLessThan(4e6);
    for (const f of files) { const b = readFileSync(DIR + f), j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))); expect(j.extensionsRequired, f).toEqual(['KHR_mesh_quantization']); }
});
test('each part says how large it is as the format wants it, or the game leaves it out when its middle is out of sight', () => {
    for (const f of files) {
        const b = readFileSync(DIR + f), n = b.readUInt32LE(12), j = JSON.parse(b.toString('utf8', 20, 20 + n));
        for (const m of j.meshes) { const a = j.accessors[m.primitives[0].attributes.POSITION], v = j.bufferViews[a.bufferView], top = [0, 0, 0]; for (let i = 0; i < a.count; i++) for (let k = 0; k < 3; k++) top[k] = Math.max(top[k]!, b.readInt16LE(28 + n + v.byteOffset + i * 8 + k * 2)); expect(Math.max(...a.max), f).toBeGreaterThan(32000); a.max.forEach((x: number, k: number) => expect(Math.abs(x - top[k]!), f).toBeLessThan(2)); }
    }
});
test('packed once, a file stays as it is', () => { const b = new Uint8Array(readFileSync(DIR + files[0])); expect(pack(b)).toBe(b); });
});
