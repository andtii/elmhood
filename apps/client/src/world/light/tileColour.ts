// The colour a full tile paints its ground at a point (world/ground.ts paintGround: its base, its areas in
// order, the track bed, the verges), without its noise; and those colours along the edges a light cell shares
// with tiles, so the cell's colours can blend into them (lightWork.ts blendColours). Pure.
import { GROUND, grassAt, homesIn, isOpenKind, openShare, type GenTile } from '@elmhood/town-kit';
import type { Clearing } from '../nature/clearings.ts';
import { MEADOW_OFF, meadowMask, type MeadowMask } from '../nature/meadowPlan.ts';
import { DRIVE } from '../ground/carriageway.ts';
import { COLOUR_N, COLOUR_STEP, cellCorner, type EdgeColours } from './lightWork.ts';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import { lineDist } from '../../../../../packages/protocol/src/segment.ts';

type Painted = Pick<GenTile, 'areas' | 'rails' | 'roads'> & Partial<Pick<GenTile, 'homes' | 'buildings'>>;

const hex = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

/** What the tile's ground is painted as at (x, z): the land's kind and its colour (later on top); `kind` '' for track, a road, and what is mown. */
function paintedAt(t: Painted, x: number, z: number): { c: string; kind: string } {
    let c = GROUND.base!, kind = 'base';
    for (const a of t.areas) {
        let n = inRing(a.ring, x, z) ? 1 : 0;
        for (const h of a.holes ?? []) if (inRing(h, x, z)) n++;
        if (n % 2 === 1) { c = GROUND[a.kind] ?? GROUND.base!; kind = a.mown ? '' : a.kind; }
    }
    for (const r of t.rails) if (lineDist(r.pts, x, z) < 2.25) { c = '#77706a'; kind = ''; }
    for (const r of t.roads) {
        if (r.tunnel || r.bridge) continue;
        const d = lineDist(r.pts, x, z);
        // (a way down to a tunnel or up to a bridge has no colour here, as it isn't on the ground; nothing grows on it either, nor by its walls)
        if ((r as { h?: number[] }).h) { if (d < r.width / 2 + 0.7) kind = ''; continue; }
        if (DRIVE.has(r.kind) ? d < (r.width + 1.2) / 2 : d < (r.width + 0.4) / 2) { c = DRIVE.has(r.kind) ? '#7d7a62' : '#7f7c62'; kind = ''; }
    }
    return { c, kind };
}

/** Whether it is a wood's floor there, no house on it. */
export const isWood = (t: Painted, x: number, z: number) => paintedAt(t, x, z).kind === 'forest' && !(t.buildings ?? []).some((b) => inRing(b.footprint, x, z));

/** Where tall grass may stand in the tile (nature/meadowPlan.ts): on its fields, not on its lawns; off roads, tracks and houses, and what was cleared (a fairway, a trail). */
export function meadowOf(t: GenTile, clearings: readonly Clearing[]): MeadowMask | null {
    const homes = t.homes ?? homesIn(t.buildings);
    const bare: Painted = { areas: t.areas, rails: [], roads: [] };
    return meadowMask(t.bounds.minX, t.bounds.minZ, (x, z) => {
        // (by the houses first: in a town that is nearly everywhere, and quicker told than what lies there)
        if (openShare(x, z, homes) <= 0.9) return null;
        const { kind } = paintedAt(bare, x, z);
        return isOpenKind(kind) ? kind : null;
    },
        [...t.roads.map((r) => ({ pts: r.pts, off: r.width / 2 + MEADOW_OFF })), ...t.rails.map((r) => ({ pts: r.pts, off: 3 + MEADOW_OFF })), ...clearings.map((c) => ({ pts: c.pts, off: c.r + 1 }))],
        t.buildings.map((b) => [b.obb.cx, b.obb.cz, Math.hypot(b.obb.len, b.obb.wid) / 2 + MEADOW_OFF] as const));
}

/** The tile's painted ground colour at (x, z), as paintGround paints it. */
export function groundColourAt(t: Painted, x: number, z: number): [number, number, number] {
    const { c, kind } = paintedAt(t, x, z);
    if (isOpenKind(kind)) { const [r, g, b] = grassAt(kind, x, z, t.homes ?? homesIn(t.buildings ?? [])); return [Math.round(r), Math.round(g), Math.round(b)]; }
    return hex(c);
}

/** How far inside a tile its edge colours are taken (m): its painting at the very edge is half the next tile's. */
const IN = 2;

/** The painted colours of the tiles beside cell (tx, ty) along the edges it shares with them, a colour every
 *  COLOUR_STEP (as the cell's own), by side. */
export function tileEdgeColours(tx: number, ty: number, tile: (tx: number, ty: number) => Painted | undefined): EdgeColours {
    const c = cellCorner(tx, ty), out: EdgeColours = {};
    const along = (t: Painted | undefined, at: (s: number) => [number, number]) => {
        if (!t) return undefined;
        const e = new Uint8Array(COLOUR_N * 3);
        for (let k = 0; k < COLOUR_N; k++) { const [x, z] = at(k * COLOUR_STEP); e.set(groundColourAt(t, x, z), k * 3); }
        return e;
    };
    out.n = along(tile(tx, ty + 1), (s) => [c.x + s, c.z - IN]);
    out.s = along(tile(tx, ty - 1), (s) => [c.x + s, c.z + 250 + IN]);
    out.w = along(tile(tx - 1, ty), (s) => [c.x - IN, c.z + s]);
    out.e = along(tile(tx + 1, ty), (s) => [c.x + 250 + IN, c.z + s]);
    for (const k of ['n', 's', 'w', 'e'] as const) if (!out[k]) delete out[k];
    return out;
}
