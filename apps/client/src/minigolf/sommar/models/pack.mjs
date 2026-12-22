// Makes the .glb the game fetches out of Sculta's own: places as 16-bit numbers, normals and colours as
// bytes, points that are the same shared. A thin leaf (`sheet`) loses its underside and its edge, which
// nobody sees: the game draws leaves from both sides. node pack.mjs raw.glb out.glb '{"palm": 0.012}'
// (the thickness of the leaves of the parts whose names begin so). Meshes keep their names and materials.
import { readFileSync, writeFileSync } from 'node:fs';
const [, , from, to, thin = '{}'] = process.argv, sheets = Object.entries(JSON.parse(thin));
const f = readFileSync(from), jl = f.readUInt32LE(12), js = JSON.parse(f.subarray(20, 20 + jl).toString()), bin = f.subarray(28 + jl);
const N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, C = { 5126: [4, 'readFloatLE'], 5125: [4, 'readUInt32LE'], 5123: [2, 'readUInt16LE'], 5121: [1, 'readUInt8'] };
const read = (i) => { const a = js.accessors[i], v = js.bufferViews[a.bufferView], [w, get] = C[a.componentType], n = N[a.type], step = v.byteStride ?? w * n, at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), out = []; for (let k = 0; k < a.count; k++) for (let j = 0; j < n; j++) out.push(bin[get](at + k * step + j * w) / (a.normalized ? 255 : 1)); return out; };
const sub = (a, b) => a.map((v, i) => v - b[i]), len = (a) => Math.hypot(...a), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Of a thin leaf's triangles the upper ones only: without the edge the two sides are pieces of their own, and of
 *  two pieces lying on each other the one facing down goes. */
function upper(pos, idx, t) {
    const P = (i) => pos.slice(i * 3, i * 3 + 3), id = (i) => P(i).map((v) => v.toFixed(5)).join(), tris = [], by = new Map();
    for (let i = 0; i < idx.length; i += 3) {
        const c = [P(idx[i]), P(idx[i + 1]), P(idx[i + 2])], n = cross(sub(c[1], c[0]), sub(c[2], c[0]));
        if (len(n) < 1e-10 || [0, 1, 2].filter((k) => { const e = len(sub(c[k], c[(k + 1) % 3])); return e > t * 0.5 && e < t * 1.7; }).length === 1) continue;
        const q = { i, n, m: c[0].map((v, k) => (v + c[1][k] + c[2][k]) / 3), piece: -1 }; tris.push(q);
        for (let k = 0; k < 3; k++) { const e = [id(idx[i + k]), id(idx[i + ((k + 1) % 3)])].sort().join('/'); if (!by.has(e)) by.set(e, []); by.get(e).push(q); }
        q.edges = [0, 1, 2].map((k) => [id(idx[i + k]), id(idx[i + ((k + 1) % 3)])].sort().join('/'));
    }
    const pieces = [];
    for (const q of tris) {
        if (q.piece >= 0) continue; const all = [q]; q.piece = pieces.length;
        for (let k = 0; k < all.length; k++) for (const e of all[k].edges) for (const o of by.get(e)) if (o.piece < 0) { o.piece = q.piece; all.push(o); }
        const area = all.reduce((s, o) => s + len(o.n), 0);
        pieces.push({ all, area, m: [0, 1, 2].map((k) => all.reduce((s, o) => s + o.m[k] * len(o.n), 0) / area), n: [0, 1, 2].map((k) => all.reduce((s, o) => s + o.n[k], 0)), gone: false });
    }
    for (const p of pieces) for (const o of pieces) if (o !== p && !o.gone && !p.gone && Math.abs(o.area - p.area) < 0.2 * p.area && len(sub(o.m, p.m)) < t * 2 && o.n[0] * p.n[0] + o.n[1] * p.n[1] + o.n[2] * p.n[2] < 0) (o.n[1] < p.n[1] ? o : p).gone = true;
    return pieces.filter((p) => !p.gone).flatMap((p) => p.all.flatMap((q) => [idx[q.i], idx[q.i + 1], idx[q.i + 2]]));
}
const out = [], views = [], acc = [], meshes = [], nodes = [], where = new Map(); let at = 0, was = 0, now = 0;
const put = (a, target, stride) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), c = Buffer.alloc(Math.ceil(b.length / 4) * 4); b.copy(c); out.push(c); views.push({ buffer: 0, byteOffset: at, byteLength: b.length, target, ...(stride ? { byteStride: stride } : {}) }); at += c.length; return views.length - 1; };
for (const n of js.nodes) {
    if (n.mesh === undefined) continue;
    const name = n.name ?? js.meshes[n.mesh].name, t = sheets.find(([k]) => name.startsWith(k))?.[1], key = n.mesh + ':' + t; let mesh = where.get(key);
    if (!mesh) {
        const prims = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], raw = js.meshes[n.mesh].primitives.map((p) => ({ p, pos: read(p.attributes.POSITION), nor: read(p.attributes.NORMAL), idx: read(p.indices) }));
        for (const r of raw) r.pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
        const mid = lo.map((v, k) => (v + hi[k]) / 2), half = Math.max(...lo.map((v, k) => (hi[k] - v) / 2));
        for (const { p, pos, nor, idx } of raw) {
            was += idx.length / 3; const use = t ? upper(pos, idx, t) : idx; now += use.length / 3;
            const P = [], M = [], I = [], seen = new Map();
            for (const i of use) {
                const a = [0, 1, 2].map((k) => Math.round(((pos[i * 3 + k] - mid[k]) / half) * 32767)), b = [0, 1, 2].map((k) => Math.round(nor[i * 3 + k] * 127)), k = a + '|' + b; let v = seen.get(k);
                if (v === undefined) { v = P.length / 4; seen.set(k, v); P.push(...a, 0); M.push(...b, 0); } I.push(v);
            }
            const c = P.length / 4, big = c > 65535, k = acc.length;
            acc.push({ bufferView: put(new Int16Array(P), 34962, 8), componentType: 5122, normalized: true, count: c, type: 'VEC3', min: [0, 1, 2].map((q) => P.reduce((m, v, i) => (i % 4 === q ? Math.min(m, v) : m), 1e9)), max: [0, 1, 2].map((q) => P.reduce((m, v, i) => (i % 4 === q ? Math.max(m, v) : m), -1e9)) },
                { bufferView: put(new Int8Array(M), 34962, 4), componentType: 5120, normalized: true, count: c, type: 'VEC3' }, { bufferView: put(big ? new Uint32Array(I) : new Uint16Array(I), 34963), componentType: big ? 5125 : 5123, count: I.length, type: 'SCALAR' });
            prims.push({ attributes: { POSITION: k, NORMAL: k + 1 }, indices: k + 2, material: p.material });
        }
        meshes.push({ name, primitives: prims }); mesh = { id: meshes.length - 1, mid, half }; where.set(key, mesh);
    }
    const s = n.scale ?? [1, 1, 1], tr = n.translation ?? [0, 0, 0];
    if (n.rotation || n.matrix) throw new Error(name + ' is turned: not made for that');
    nodes.push({ name, mesh: mesh.id, translation: tr.map((v, k) => v + mesh.mid[k] * s[k]), scale: s.map((v) => v * mesh.half) });
}
const j = Buffer.from(JSON.stringify({ asset: { version: '2.0', generator: 'elmhood' }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials: js.materials, accessors: acc, bufferViews: views, buffers: [{ byteLength: at }] }));
const J = Buffer.alloc(Math.ceil(j.length / 4) * 4, 32); j.copy(J); const h = Buffer.alloc(20), g = Buffer.alloc(8);
h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + J.length + at, 8); h.writeUInt32LE(J.length, 12); h.writeUInt32LE(0x4e4f534a, 16); g.writeUInt32LE(at, 0); g.writeUInt32LE(0x004e4942, 4);
writeFileSync(to, Buffer.concat([h, J, g, ...out]));
console.log(`${to.split('/').pop()}: ${was} -> ${now} triangles, ${Math.round(f.length / 1000)} -> ${Math.round((28 + J.length + at) / 1000)} kB`);
