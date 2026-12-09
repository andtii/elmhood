// Streets have no holes at tile seams: every 2 m along each drivable street of the town centre
// (town/roads.gen.json), points on its carriageway and pavements must be covered by a road piece
// of the tile they lie in. A tile that only got the pieces whose centre line is inside it lost a
// street's far half and pavement, with a kerb across the road (Södra Parkgatan at the
// +0_+0 / +0_-1 seam; pipeline build.ts, SEAM_REACH).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

type XZ = [number, number];
type Piece = { edge: string; width: number; pts: XZ[]; h?: number[] };
type Edge = { id: string; drivable: boolean; tunnel?: boolean; bridge?: boolean; width: number; pts: XZ[]; name?: string };

const town = path.resolve(import.meta.dirname, '../../town');
const sgn = (n: number) => (n < 0 ? '-' : '+') + Math.abs(n);
const tiles = new Map<string, Piece[] | null>();
const piecesOf = (tx: number, ty: number) => {
    const id = `${sgn(tx)}_${sgn(ty)}`;
    if (!tiles.has(id)) {
        const f = path.join(town, 'tiles', id, 'tile.gen.json');
        tiles.set(id, fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')).roads as Piece[]) : null);
    }
    return tiles.get(id);
};
const distSeg = (p: XZ, a: XZ, b: XZ) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
    const s = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2));
    return Math.hypot(p[0] - a[0] - dx * s, p[1] - a[1] - dz * s);
};

test('town centre streets have no holes at tile seams', () => {
    const roads = JSON.parse(fs.readFileSync(path.join(town, 'roads.gen.json'), 'utf8')) as { edges: Edge[] };
    const holes: string[] = [];
    // graded pieces (ramps, bridges) are drawn whole by the client, past the seam: skip their streets
    const graded = new Set<string>();
    for (let tx = -2; tx <= 2; tx++) for (let ty = -2; ty <= 3; ty++)
        for (const r of piecesOf(tx, ty) ?? []) if (r.h) graded.add(r.edge.split(':')[0]);
    for (const e of roads.edges) {
        if (!e.drivable || e.tunnel || e.bridge || e.pts.length < 2) continue;
        const way = e.id.split(':')[0];
        if (graded.has(way)) continue;
        for (let i = 0; i + 1 < e.pts.length; i++) {
            const [ax, az] = e.pts[i], [bx, bz] = e.pts[i + 1], L = Math.hypot(bx - ax, bz - az);
            if (!L) continue;
            const ux = (bx - ax) / L, uz = (bz - az) / L;
            for (let s = 1; s < L - 1; s += 2) for (const off of [-(e.width / 2 + 1.5), e.width / 2 + 1.5]) {
                const p: XZ = [ax + ux * s - uz * off, az + uz * s + ux * off];
                const tx = Math.floor(p[0] / 250), ty = Math.floor(-p[1] / 250);
                if (tx < -2 || tx > 2 || ty < -2 || ty > 3) continue;
                const pieces = piecesOf(tx, ty);
                if (!pieces) continue;
                const mine = pieces.filter((r) => r.edge.split(':')[0] === way);
                if (!mine.some((r) => r.pts.some((q, k) => k + 1 < r.pts.length && distSeg(p, q, r.pts[k + 1]) <= r.width / 2 + 2.3)))
                    holes.push(`${e.name ?? way} at ${p[0].toFixed(0)},${p[1].toFixed(0)}`);
            }
        }
    }
    assert.deepEqual(holes.slice(0, 10), [], `${holes.length} street points not drawn by their tile`);
});
