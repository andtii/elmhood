// Stone walls and wire fences between the fields and the roads, out by the villages and between them, as they were seen there in Street
// View (#891, 2026-12-23): a wall 1.5 m from the asphalt along some fields, wire on posts 1 m from it along more, nothing along the rest.
// Which field has what, and where the openings are, goes by the place alone (the made-up parcels, town-kit's open-ground.ts), so tiles and
// light cells beside each other agree. A guess: the map has hardly any. For a tile they are laid as the client is built
// (tools/scripts/edgeWays.ts, which sees the tiles round it), for a light cell in its worker. Pure.
import { boulderWall, fieldAt, wireFence, type GenTile, type MeshBuilder, type XZ } from '@elmhood/town-kit';
import { hashString } from '../../../../packages/protocol/src/hash.ts';
import { offsetPolyline } from './ground/roads.ts';
import { sampleGrid } from './terrain.ts';

export type FieldWall = { kind: 'wall' | 'fence'; pts: XZ[]; /** cut by the box's edge at its first point, or its last: it goes on in the next one */ from?: boolean; to?: boolean };
type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
/** A road's line and how wide its asphalt is. */
export type Way = { pts: readonly XZ[]; width: number };

/** So many fields have a wall to the road, and so many a wire fence; the rest have nothing: the grass goes to the road. */
const WALLS = 0.13, FENCES = 0.36;
/** From the asphalt to the middle of the one and the other (m). */
const OUT = { wall: 1.95, fence: 1.05 };
/** None shorter than this (m); an opening, so wide, about every so many metres; and the step it is laid in. */
const SHORT = 18, OPEN = 2.5, EVERY = 55, STEP = 1;
/** The roads that have them: not a drive or a track, nor a big road with its game fence. */
export const hasWalls = (kind: string) => /^(unclassified|tertiary|secondary|residential)(_link)?$/.test(kind);

/** An opening to walk through there? By the place alone: along the way the line runs most. */
function opening([x, z]: XZ, east: boolean): boolean {
    const u = east ? x : z, k = Math.floor(u / EVERY), a = u - k * EVERY, at = 5 + (hashString(`${k} ${east}`) % 1000) / 1000 * (EVERY - 10);
    return a > at && a < at + OPEN;
}

/** Those along `ways` in a box. `free`: whether one may stand at a point. */
export function fieldWalls(box: Box, ways: readonly Way[], free: (x: number, z: number) => boolean): FieldWall[] {
    const out: FieldWall[] = [], inside = ([x, z]: XZ) => x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ;
    for (const { pts, width } of ways) for (const side of [-1, 1]) for (const kind of ['wall', 'fence'] as const) {
        const line = offsetPolyline(pts as XZ[], side * (width / 2 + OUT[kind]));
        let run: XZ[] = [], from = false, long = 0, field = -1, last: XZ | null = null;
        const end = (to: boolean) => {
            // (what the edge cuts may be short here: the rest of it is in the next one)
            if (run.length > 1 && long >= (from || to ? 4 : SHORT)) out.push({ kind, pts: run, ...(from && { from }), ...(to && { to }) });
            run = []; long = 0; from = false;
        };
        for (let i = 0; i + 1 < line.length; i++) {
            const p = line[i]!, q = line[i + 1]!, L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(L / STEP)), dx = (q[0] - p[0]) / (L || 1), dz = (q[1] - p[1]) / (L || 1), east = Math.abs(dx) > Math.abs(dz);
            for (let k = i ? 1 : 0; k <= n; k++) {
                const c: XZ = [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n];
                if (!inside(c)) { end(true); last = null; field = -1; continue; }
                // whose field it is: a little way into it (a wall may stand by a wood too, wire only by open ground)
                const within: XZ = [c[0] - dz * side * 8, c[1] + dx * side * 8], f = fieldAt(...within), has = kind === 'wall' ? f < WALLS : f >= WALLS && f < WALLS + FENCES;
                if (!has || (field >= 0 && f !== field) || opening(c, east) || !free(...c) || (kind === 'fence' && !free(...within))) { end(false); field = has ? f : -1; last = c; continue; }
                if (!run.length) from = !last && (Math.min(c[0] - box.minX, box.maxX - c[0], c[1] - box.minZ, box.maxZ - c[1]) < STEP);
                else long += Math.hypot(c[0] - run[run.length - 1]![0], c[1] - run[run.length - 1]![1]);
                run.push(c); field = f; last = c;
            }
        }
        end(false);
    }
    return out;
}

/** As they are sent with a tile: what it is (1 a fence, 2 and 4 cut at its first and last point), then its points in dm from the tile's north-west corner. */
export type PackedWall = number[];
/** Only the points where it bends more than a hand's breadth, or 24 m on. */
function thinned(pts: readonly XZ[]): XZ[] {
    const out = [pts[0]!];
    for (let a = 0, i = 2; i < pts.length; i++) {
        const [px, pz] = pts[a]!, [qx, qz] = pts[i]!, L = Math.hypot(qx - px, qz - pz) || 1;
        if (L > 24 || pts.slice(a + 1, i).some(([x, z]) => Math.abs((x - px) * (qz - pz) - (z - pz) * (qx - px)) / L > 0.12)) { a = i - 1; out.push(pts[a]!); }
    }
    return [...out, pts[pts.length - 1]!];
}
export const packWalls = (l: readonly FieldWall[], { minX, minZ }: Box): PackedWall[] => l.map((w) => [(w.kind === 'wall' ? 0 : 1) + (w.from ? 2 : 0) + (w.to ? 4 : 0), ...thinned(w.pts).flatMap(([x, z]) => [Math.round((x - minX) * 10), Math.round((z - minZ) * 10)])]);
export const unpackWalls = (l: readonly PackedWall[] | undefined, { minX, minZ }: Box): FieldWall[] => (l ?? []).map(([k, ...p]) => ({ kind: k! & 1 ? 'fence' : 'wall', ...(k! & 2 && { from: true }), ...(k! & 4 && { to: true }), pts: Array.from({ length: p.length / 2 }, (_, i): XZ => [minX + p[2 * i]! / 10, minZ + p[2 * i + 1]! / 10]) }));

/** Draws them in `m`, and what is solid of them in `solid`. */
export function drawFieldWalls(l: readonly FieldWall[], m: MeshBuilder, solid: MeshBuilder, grid: GenTile['terrain'][0]): void {
    const b = { m, solid, y: (x: number, z: number) => sampleGrid(grid, x, z), month: 6 };
    for (const w of l) if (w.kind === 'wall') boulderWall(b, w.pts, w); else wireFence(b, w.pts);
}
