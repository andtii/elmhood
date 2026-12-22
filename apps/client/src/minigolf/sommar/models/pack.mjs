// Makes the .glb the game fetches out of Sculta's own: places as 16-bit numbers, normals and colours as
// bytes, points that are the same shared. A thin leaf (`sheet`) loses its underside and its edge, which
// nobody sees: the game draws leaves from both sides. node pack.mjs raw.glb out.glb '{"palm": 0.012}'
// (the thickness of the leaves of the parts whose names begin so). Where faces meet nearly flat (within `soft`
// degrees, the fourth argument) their corners become one: the same shape, far fewer points. A shape that is there
// many times (a palm's leaves, a wheel) is kept once, with a node for each place it stands in. Names and materials stay.
import { readFileSync, writeFileSync } from 'node:fs';
const [, , from, to, thin = '{}', soft = '12'] = process.argv, near = Math.cos((Number(soft) * Math.PI) / 180), sheets = Object.entries(JSON.parse(thin));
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
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = len(a); return a.map((v) => v / l); };
/** The loose pieces of a part: for each its triangles, its points in the order they come, and how they are joined. */
function loose(pos, idx) {
    const ids = new Map(), id = Array.from({ length: pos.length / 3 }, (_, i) => { const k = [0, 1, 2].map((q) => pos[i * 3 + q].toFixed(5)).join(); if (!ids.has(k)) ids.set(k, ids.size); return ids.get(k); });
    const up = [...ids.values()], top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, by = new Map();
    for (let i = 0; i < idx.length; i += 3) { const a = top(id[idx[i]]); up[top(id[idx[i + 1]])] = a; up[top(id[idx[i + 2]])] = a; }
    for (let i = 0; i < idx.length; i += 3) { const a = top(id[idx[i]]); if (!by.has(a)) by.set(a, []); by.get(a).push(idx[i], idx[i + 1], idx[i + 2]); }
    return [...by.values()].map((use) => { const mine = new Map(), pts = [], join = use.map((i) => { if (!mine.has(id[i])) { mine.set(id[i], pts.length); pts.push(pos.slice(i * 3, i * 3 + 3)); } return mine.get(id[i]); }); return { use, pts, join: join.join() }; });
}
/** How piece b is piece a turned, moved and made larger or smaller (`x -> size * turn * x + move`), or null. */
function same(a, b, slack) {
    const far = (pts, from) => pts.reduce((m, p, i) => (from(p) > from(pts[m]) ? i : m), 0), o = a.pts[0], i = far(a.pts, (p) => len(sub(p, o))), e = unit(sub(a.pts[i], o)), j = far(a.pts, (p) => len(cross(sub(p, o), e)));
    const axes = (q) => { const x = unit(sub(q.pts[i], q.pts[0])), z = unit(cross(x, sub(q.pts[j], q.pts[0]))); return [x, cross(z, x), z]; }, A = axes(a), B = axes(b), size = len(sub(b.pts[i], b.pts[0])) / len(sub(a.pts[i], o));
    const R = [0, 1, 2].map((k) => [0, 1, 2].map((q) => A.reduce((t, _, m) => t + B[m][k] * A[m][q], 0))), turn = (p) => R.map((l) => dot(l, p) * size), move = sub(b.pts[0], turn(o));
    return a.pts.every((p, k) => len(sub(turn(p).map((v, q) => v + move[q]), b.pts[k])) < slack) ? { R, size, move, turn } : null;
}
/** A turn as a quaternion. */
function quat(R) {
    const t = R[0][0] + R[1][1] + R[2][2]; if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(R[2][1] - R[1][2]) / s, (R[0][2] - R[2][0]) / s, (R[1][0] - R[0][1]) / s, s / 4]; }
    const i = R[0][0] > R[1][1] ? (R[0][0] > R[2][2] ? 0 : 2) : R[1][1] > R[2][2] ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3, s = Math.sqrt(1 + R[i][i] - R[j][j] - R[k][k]) * 2, q = [0, 0, 0, (R[k][j] - R[j][k]) / s]; q[i] = s / 4; q[j] = (R[i][j] + R[j][i]) / s; q[k] = (R[i][k] + R[k][i]) / s; return q;
}
/** All of a kind lies in one view, one part after another: a part needs no view of its own. */
const byKind = new Map(), put = (a, target, stride) => {
    const key = target + ':' + (stride ?? a.BYTES_PER_ELEMENT); if (!byKind.has(key)) byKind.set(key, { id: byKind.size, target, stride, parts: [], size: 0 });
    const k = byKind.get(key), b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), c = Buffer.alloc(Math.ceil(b.length / 4) * 4), byteOffset = k.size; b.copy(c); k.parts.push(c); k.size += c.length; return { bufferView: k.id, byteOffset };
};
const out = [], views = [], acc = [], meshes = [], nodes = []; let at = 0, was = 0, now = 0;
const small = (v) => Number(v.toPrecision(7));
/** One shape written down; gives what a node needs to put it where it was. */
function write(name, material, pos, nor, use) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const i of use) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], pos[i * 3 + k]); hi[k] = Math.max(hi[k], pos[i * 3 + k]); }
    const mid = lo.map((v, k) => (v + hi[k]) / 2), half = Math.max(...lo.map((v, k) => (hi[k] - v) / 2)), P = [], M = [], I = [], seen = new Map();
    for (const i of use) {
        const a = [0, 1, 2].map((k) => Math.round(((pos[i * 3 + k] - mid[k]) / half) * 32767)), b = nor.slice(i * 3, i * 3 + 3), k = a.join(); if (!seen.has(k)) seen.set(k, []);
        let v = seen.get(k).find((o) => dot(o.first, b) >= near);
        if (!v) { v = { at: P.length / 4, first: b, sum: [0, 0, 0] }; seen.get(k).push(v); P.push(...a, 0); M.push(v); } b.forEach((x, q) => { v.sum[q] += x; }); I.push(v.at);
    }
    const normals = new Int8Array(M.flatMap(({ sum }) => [...unit(sum).map((x) => Math.round((x || 0) * 127)), 0])), c = P.length / 4, big = c > 65535, k = acc.length, edge = (f, s) => [0, 1, 2].map((q) => P.reduce((m, v, i) => (i % 4 === q ? f(m, v) : m), s));
    acc.push({ ...put(new Int16Array(P), 34962, 8), componentType: 5122, normalized: true, count: c, type: 'VEC3', min: edge(Math.min, 1e9), max: edge(Math.max, -1e9) },
        { ...put(normals, 34962, 4), componentType: 5120, normalized: true, count: c, type: 'VEC3' }, { ...put(big ? new Uint32Array(I) : new Uint16Array(I), 34963), componentType: big ? 5125 : 5123, count: I.length, type: 'SCALAR' });
    meshes.push({ name, primitives: [{ attributes: { POSITION: k, NORMAL: k + 1 }, indices: k + 2, material }] }); return { mesh: meshes.length - 1, mid, half };
}
const looks = [], look = (i) => { if (i === undefined) return i; const m = JSON.stringify({ ...js.materials[i], name: '' }); const k = looks.findIndex((o) => o.m === m); if (k >= 0) return k; looks.push({ m, of: js.materials[i] }); return looks.length - 1; };
const kinds = [], parts = [];
for (const n of js.nodes) {
    if (n.mesh === undefined) continue;
    const name = n.name ?? js.meshes[n.mesh].name, t = sheets.find(([k]) => name.startsWith(k))?.[1], sc = n.scale ?? [1, 1, 1], tr = n.translation ?? [0, 0, 0];
    // where the part stands is worked into its points; the copies are found again from the shapes
    const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], T = n.matrix ? [0, 1, 2].map((k) => [n.matrix[k], n.matrix[4 + k], n.matrix[8 + k]]) : [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]].map((l) => l.map((v, k) => v * sc[k])), to0 = n.matrix ? n.matrix.slice(12, 15) : tr;
    // normals go by the cofactors, so that a stretched part keeps its own
    const K = [cross(T[1], T[2]), cross(T[2], T[0]), cross(T[0], T[1])]; if (dot(T[0], K[0]) <= 0) throw new Error(name + ' is mirrored: not made for that');
    const all3 = (a, f) => { const o = []; for (let i = 0; i < a.length; i += 3) o.push(...f([a[i], a[i + 1], a[i + 2]])); return o; };
    for (const p of js.meshes[n.mesh].primitives) {
        const pos = all3(read(p.attributes.POSITION), (v) => T.map((l, k) => dot(l, v) + to0[k])), nor = all3(read(p.attributes.NORMAL), (v) => unit(K.map((l) => dot(l, v)))), idx = read(p.indices), use = t ? upper(pos, idx, t) : idx; was += idx.length / 3; now += use.length / 3;
        const reach = use.reduce((m, i) => Math.max(m, Math.abs(pos[i * 3]), Math.abs(pos[i * 3 + 1]), Math.abs(pos[i * 3 + 2])), 0), part = { name, material: look(p.material), pos, nor, rest: [] }; parts.push(part);
        for (const q of loose(pos, use)) { q.part = part; const k = kinds.find((o) => o.q.join === q.join && o.q.part.material === part.material && (q.how = same(o.q, q, reach * 6e-5))); if (k) k.more.push(q); else kinds.push({ q, more: [] }); }
    }
}
for (const { q, more } of kinds) {
    // worth it only where the points saved weigh more than the nodes
    if (more.length * (q.pts.length * 12 + q.use.length * 2 - 190) < 400) { for (const o of [q, ...more]) for (const i of o.use) o.part.rest.push(i); continue; }
    const { name, material, pos, nor } = q.part, w = write(name, material, pos, nor, q.use); nodes.push({ name, mesh: w.mesh, translation: w.mid.map(small), scale: [w.half, w.half, w.half].map(small) });
    for (const { how, part } of more) nodes.push({ name: part.name, mesh: w.mesh, translation: how.turn(w.mid).map((v, k) => small(v + how.move[k])), rotation: quat(how.R).map((v) => Number(v.toFixed(7))), scale: [1, 1, 1].map(() => small(w.half * how.size)) });
}
for (const { name, material, pos, nor, rest } of parts) if (rest.length) { const w = write(name, material, pos, nor, rest); nodes.push({ name, mesh: w.mesh, translation: w.mid.map(small), scale: [1, 1, 1].map(() => small(w.half)) }); }
for (const k of byKind.values()) { views.push({ buffer: 0, byteOffset: at, byteLength: k.size, target: k.target, ...(k.stride ? { byteStride: k.stride } : {}) }); out.push(...k.parts); at += k.size; }
const j = Buffer.from(JSON.stringify({ asset: { version: '2.0', generator: 'elmhood' }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials: looks.map((o) => o.of), accessors: acc, bufferViews: views, buffers: [{ byteLength: at }] }));
const J = Buffer.alloc(Math.ceil(j.length / 4) * 4, 32); j.copy(J); const h = Buffer.alloc(20), g = Buffer.alloc(8);
h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + J.length + at, 8); h.writeUInt32LE(J.length, 12); h.writeUInt32LE(0x4e4f534a, 16); g.writeUInt32LE(at, 0); g.writeUInt32LE(0x004e4942, 4);
writeFileSync(to, Buffer.concat([h, J, g, ...out]));
console.log(`${to.split('/').pop()}: ${was} -> ${now} triangles, ${Math.round(f.length / 1000)} -> ${Math.round((28 + J.length + at) / 1000)} kB`);
