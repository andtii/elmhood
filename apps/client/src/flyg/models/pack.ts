// (From the mountain, berget/models/pack.ts in andtii/elmhood#1208: one of them goes when both are on main.)
// Makes Sculta's .glb files half as big: places as 16-bit numbers over each part's own box, normals as
// bytes (KHR_mesh_quantization, which three.js reads by itself). Names and materials stay as they are.
// Run by build.sh: node pack.ts ship.glb …
import { readFileSync, writeFileSync } from 'node:fs';

type Acc = { bufferView: number; byteOffset?: number; componentType: number; normalized?: boolean; count: number; type: string; min?: number[]; max?: number[] };
type View = { buffer: number; byteOffset?: number; byteLength: number; byteStride?: number; target?: number };
type Node = { name?: string; mesh?: number; children?: number[]; translation?: number[]; rotation?: number[]; scale?: number[]; matrix?: number[] };
type Gltf = { accessors: Acc[]; bufferViews: View[]; buffers: { byteLength: number }[]; meshes: { primitives: { attributes: Record<string, number>; indices?: number }[] }[]; nodes: Node[]; extensionsUsed?: string[]; extensionsRequired?: string[] };
const EXT = 'KHR_mesh_quantization';

export function pack(file: Uint8Array): Uint8Array {
    const d = new DataView(file.buffer, file.byteOffset, file.byteLength), n = d.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(file.subarray(20, 20 + n))) as Gltf, bin = file.subarray(28 + n);
    if (j.extensionsUsed?.includes(EXT)) return file;
    if (j.nodes.some((o) => o.children || o.translation || o.rotation || o.scale || o.matrix)) throw new Error('pack: only flat scenes without places of their own');
    const views: View[] = [], bins: Uint8Array[] = []; let at = 0;
    const put = (a: ArrayBufferView, target: number, stride?: number) => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), c = new Uint8Array(Math.ceil(b.length / 4) * 4); c.set(b); views.push({ buffer: 0, byteOffset: at, byteLength: b.length, target, ...(stride && { byteStride: stride }) }); bins.push(c); at += c.length; return views.length - 1; };
    const bytes = (a: Acc, size: number) => { const v = j.bufferViews[a.bufferView]!; if (v.byteStride && v.byteStride !== size) throw new Error('pack: woven points'); const o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return new Uint8Array(bin.subarray(o, o + a.count * size)).buffer; };
    const done = new Set<number>();
    j.meshes.forEach((m, mi) => {
        if (m.primitives.length !== 1) throw new Error('pack: one part a mesh');
        const p = m.primitives[0]!, P = j.accessors[p.attributes.POSITION!]!, N = j.accessors[p.attributes.NORMAL!]!, I = j.accessors[p.indices!]!;
        if (Object.keys(p.attributes).length !== 2 || P.componentType !== 5126) throw new Error('pack: places and normals only');
        if ([p.attributes.POSITION!, p.attributes.NORMAL!, p.indices!].some((a) => done.has(a))) throw new Error('pack: points shared by meshes');
        for (const a of [p.attributes.POSITION!, p.attributes.NORMAL!, p.indices!]) done.add(a);
        const q = new Float32Array(bytes(P, 12)), nor = new Float32Array(bytes(N, 12)), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
        q.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3]!, v); hi[i % 3] = Math.max(hi[i % 3]!, v); });
        const mid = lo.map((v, k) => (v + hi[k]!) / 2), half = Math.max(...lo.map((v, k) => (hi[k]! - v) / 2)) || 1, A = new Int16Array(P.count * 4), B = new Int8Array(P.count * 4);
        for (let i = 0; i < P.count; i++) for (let k = 0; k < 3; k++) { A[i * 4 + k] = Math.round(((q[i * 3 + k]! - mid[k]!) / half) * 32767); B[i * 4 + k] = Math.round(nor[i * 3 + k]! * 127); }
        const ends = (f: (...a: number[]) => number) => [0, 1, 2].map((k) => f(...[lo, hi].map((e) => Math.round(((e[k]! - mid[k]!) / half) * 32767))));
        Object.assign(P, { bufferView: put(A, 34962, 8), byteOffset: 0, componentType: 5122, normalized: true, min: ends(Math.min), max: ends(Math.max) });
        Object.assign(N, { bufferView: put(B, 34962, 4), byteOffset: 0, componentType: 5120, normalized: true }); delete N.min; delete N.max;
        const size = I.componentType === 5125 ? 4 : 2; Object.assign(I, { bufferView: put(new Uint8Array(bytes(I, size)), 34963), byteOffset: 0 });
        for (const o of j.nodes) if (o.mesh === mi) { o.translation = mid; o.scale = [half, half, half]; }
    });
    if (done.size !== j.accessors.length) throw new Error('pack: something else in the file');
    j.bufferViews = views; j.buffers = [{ byteLength: at }]; j.extensionsUsed = [...(j.extensionsUsed ?? []), EXT]; j.extensionsRequired = [...(j.extensionsRequired ?? []), EXT];
    const json = new TextEncoder().encode(JSON.stringify(j)), jl = Math.ceil(json.length / 4) * 4, out = new Uint8Array(28 + jl + at), w = new DataView(out.buffer);
    [0x46546c67, 2, out.length, jl, 0x4e4f534a].forEach((v, i) => w.setUint32(i * 4, v, true)); out.fill(32, 20, 20 + jl); out.set(json, 20);
    w.setUint32(20 + jl, at, true); w.setUint32(24 + jl, 0x004e4942, true); let o = 28 + jl; for (const b of bins) { out.set(b, o); o += b.length; }
    return out;
}

for (const f of process.argv[1]?.endsWith('pack.ts') ? process.argv.slice(2) : []) writeFileSync(f, pack(readFileSync(f)));
