// Stone walls and fences along the fields, by the roads out by the villages and between them: along some of the borders of the made-up
// parcels (town-kit's open-ground.ts), in stretches with openings to walk through. Which borders, and where the openings are, goes by the
// place alone, so tiles and light cells beside each other agree. A guess: the map has hardly any. For a tile they are laid as the client
// is built (tools/scripts/edgeWays.ts, which sees the tiles round it), for a light cell in its worker. Pure.
import { boulderWall, fieldEdges, type GenTile, type MeshBuilder, type XZ } from '@elmhood/town-kit';
import { hashString } from '../../../../packages/protocol/src/hash.ts';
import { Color } from 'three';
import { addBarriers, type Barrier } from './nature/barrierGeo.ts';
import { Geo } from './nature/geo.ts';
import { sampleGrid } from './terrain.ts';

export type FieldWall = { kind: 'wall' | 'fence'; pts: XZ[]; /** cut by the box's edge at its first point, or its last: it goes on in the next one */ from?: boolean; to?: boolean };
type Box = { minX: number; maxX: number; minZ: number; maxZ: number };

/** So many borders have a wall, and so many a fence; the rest have nothing. */
const WALLS = 0.16, FENCES = 0.08;
/** No farther than this from a road (m), an opening for about every so many, no stretch shorter than this but at the box's edge, and none whose whole reach is. */
export const FROM_ROAD = 40;
const OPENING = 36, SHORT = 7, REACH = 24;

/** Those in a box. `free`: whether one may stand at a point; `nearRoad`: whether a road is within FROM_ROAD of it. Both are asked a
 *  little past the box too: a wall stands only where all of its reach leads somewhere, up to what stops it (a road, a wood, a yard,
 *  another wall) at one end at least, so both sides of an edge must see the same. */
export function fieldWalls(box: Box, free: (x: number, z: number) => boolean, nearRoad: (x: number, z: number) => boolean): FieldWall[] {
    const out: FieldWall[] = [], inside = ([x, z]: XZ) => x >= box.minX && x < box.maxX && z > box.minZ && z <= box.maxZ;
    for (const { chance, pts } of fieldEdges(box)) {
        if (chance >= WALLS + FENCES) continue;
        const kind = chance < WALLS ? 'wall' : 'fence', n = pts.length - 1, many = Math.max(1, Math.round((n * 3) / OPENING)), first = (chance * 97) % 1;
        const open = new Set(Array.from({ length: many }, (_, i) => Math.floor(((i + 0.25 + 0.5 * first) / many) * n)));
        const ok = pts.map((p) => free(...p)), goes = Array.from({ length: n }, (_, k) => ok[k]! && ok[k + 1]!);
        for (let a = 0, b = 0; a < n; a = b + 1) {
            for (b = a; b < n && goes[b]; b++);
            // its reach, from what stops it to what stops it (or to the corner of the field)
            if ((b - a) * 3 < REACH || (a === 0 && b === n) || !pts.slice(a, b + 1).some((p) => nearRoad(...p))) continue;
            let run: XZ[] = [], from = false;
            const end = (to: boolean) => {
                if (run.length > 1 && (from || to || (run.length - 1) * 3 >= SHORT)) out.push({ kind, pts: run, ...(from && { from }), ...(to && { to }) });
                run = [];
            };
            // (each piece is the box's its middle lies in; a stretch the edge cuts goes on in the next one)
            let was = false;
            for (let k = a; k < b; k++) {
                const p = pts[k]!, q = pts[k + 1]!;
                if (!inside([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2])) { end(!open.has(k)); was = !open.has(k); continue; }
                if (open.has(k)) { end(false); was = false; continue; }
                if (!run.length) { run.push(p); from = was; }
                run.push(q);
            }
            end(false);
        }
    }
    return out;
}

/** As they are sent with a tile: what it is (1 a fence, 2 and 4 cut at its first and last point), then its points in dm from the tile's north-west corner. */
export type PackedWall = number[];
/** (they bend slowly: every third point will do, 9 m apart) */
const thinned = (pts: readonly XZ[]) => pts.filter((_, i) => !i || (i % 3 === 0 && i !== pts.length - 2) || i === pts.length - 1);
export const packWalls = (l: readonly FieldWall[], { minX, minZ }: Box): PackedWall[] => l.map((w) => [(w.kind === 'wall' ? 0 : 1) + (w.from ? 2 : 0) + (w.to ? 4 : 0), ...thinned(w.pts).flatMap(([x, z]) => [Math.round((x - minX) * 10), Math.round((z - minZ) * 10)])]);
export const unpackWalls = (l: readonly PackedWall[] | undefined, { minX, minZ }: Box): FieldWall[] => (l ?? []).map(([k, ...p]) => ({ kind: k! & 1 ? 'fence' : 'wall', ...(k! & 2 && { from: true }), ...(k! & 4 && { to: true }), pts: Array.from({ length: p.length / 2 }, (_, i): XZ => [minX + p[2 * i]! / 10, minZ + p[2 * i + 1]! / 10]) }));

/** Draws them in `m`, and what is solid of them in `solid`. */
export function drawFieldWalls(l: readonly FieldWall[], m: MeshBuilder, solid: MeshBuilder, grid: GenTile['terrain'][0]): void {
    const b = { m, solid, y: (x: number, z: number) => sampleGrid(grid, x, z), month: 6 };
    for (const w of l) if (w.kind === 'wall') boulderWall(b, w.pts, w);
    const fences = l.filter((w) => w.kind === 'fence');
    if (!fences.length) return;
    // (the map's own fences of rails, in this mesh)
    const g = new Geo(), box = { v: [] as number[], i: [] as number[] }, c = new Color();
    addBarriers(grid, fences.map((w): Barrier => { const id = `field ${w.pts[0]!.map(Math.round).join()}`; return { id, kind: 'fence', type: 'rails', h: 1.1, pts: w.pts, colour: hashString(id) % 3 ? '#7d766a' : '#8d8778' }; }), new Geo(), g, box);
    const at = (a: ArrayLike<number>, k: number): [number, number, number] => [a[3 * k]!, a[3 * k + 1]!, a[3 * k + 2]!];
    for (let k = 0; k < g.idx.length; k += 3) { const [p, q, r] = [g.idx[k]!, g.idx[k + 1]!, g.idx[k + 2]!]; m.tri(at(g.pos, p), at(g.pos, q), at(g.pos, r), c.setRGB(...at(g.col, p)), at(g.nor, p)); }
    for (let k = 0; k < box.i.length; k += 3) solid.tri(at(box.v, box.i[k]!), at(box.v, box.i[k + 1]!), at(box.v, box.i[k + 2]!), c);
}
