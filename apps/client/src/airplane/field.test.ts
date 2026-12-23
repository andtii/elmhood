// The airfield's strip: where the map has it, mown in tiles and beyond them alike, clear of trees and houses, and its ground as it is
// written down is the ground the game draws.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { beforeAll, expect, it } from 'vitest';
import { inKommun, inRing, outsideDist, sampleGrid, tileId, type Kommun } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { decodeMid } from '../world/mid/format.ts';
import { cellCorner, cellHeight, lightCell, pngIndices, railsNear, tileEdges, type LightCell } from '../world/light/lightWork.ts';
import { mownBeyond, stripsIn } from '../world/mown.ts';
import { HALF, LONG, MARKERS, onStrip, SOCK, stripGround } from './field.ts';

const root = resolve(process.cwd(), '../../town'), read = <T>(f: string) => JSON.parse(readFileSync(resolve(root, f), 'utf8')) as T;
const tiles = new Map<string, GenTile | undefined>(), cells = new Map<string, LightCell>();
const tile = (tx: number, ty: number) => { const id = tileId(tx, ty), f = `tiles/${id}/tile.gen.json`; if (!tiles.has(id)) tiles.set(id, existsSync(resolve(root, f)) ? read<GenTile>(f) : undefined); return tiles.get(id); };
beforeAll(async () => {
    const line = read<{ edges: { pts: [number, number, number][] }[] }>('line.gen.json');
    for (let tx = 7; tx < 10; tx++) for (let ty = 7; ty < 12; ty++) {
        if (tile(tx, ty)) continue;
        const c = cellCorner(tx, ty), b = decodeMid(new Uint8Array(readFileSync(resolve(root, `far/f${Math.floor((c.x + 1) / 5000)}_${Math.floor(-(c.z + 1) / 5000)}.bin`))));
        cells.set(tileId(tx, ty), lightCell(b, (await pngIndices(b.png, (z) => new Uint8Array(inflateSync(z)))).px, tx, ty, railsNear(line.edges, tx, ty), tileEdges(tx, ty, (x, y) => tile(x, y)?.terrain[0])));
    }
});
const ground = (x: number, z: number) => { const tx = Math.floor(x / 250), ty = Math.floor(-z / 250), t = tile(tx, ty); return t ? sampleGrid(t.terrain[0]!, x, z) : cellHeight(cells.get(tileId(tx, ty))!, x, z); };

it('its ground as written down is the ground there', () => {
    const rows: string[] = [];
    for (let s = 0; s <= 600; s += 20) rows.push(`[${[-HALF, 0, HALF].map((w) => { const p = onStrip(s, w); return +ground(p.x, p.z).toFixed(1); }).join(', ')}]`);
    // (the wheels go by its middle, the markers stand by its edges)
    for (const [half, most] of [[3, 0.2], [HALF, 0.45]] as const) {
        let worst = 0, at = '';
        for (let s = 0; s <= LONG; s += 3) for (let w = -half; w <= half; w += half / 3) { const p = onStrip(s, w), d = Math.abs(stripGround(s, w) - ground(p.x, p.z)); if (d > worst) { worst = d; at = `${s}, ${w}`; } }
        expect(worst, `${at}; as it is: ${rows.join(', ')}`).toBeLessThan(most);
    }
});

it('is the map\'s, mown in the tiles and beyond them, inside the kommun', () => {
    const kommun = read<Kommun>('kommun.gen.json');
    for (let s = 5; s < LONG - 5; s += 10) for (const w of [-13, 0, 13]) {
        const p = onStrip(s, w), box = { minX: p.x - 1, maxX: p.x + 1, minZ: p.z - 1, maxZ: p.z + 1 };
        expect(stripsIn(box).some((a) => inRing(a.ring, p.x, p.z)), `${s}, ${w}`).toBe(true);
        expect(mownBeyond(box).some((r) => inRing(r, p.x, p.z)), `${s}, ${w}`).toBe(true);
        expect(inKommun(kommun, p.x, p.z)).toBe(true);
    }
});

it('has nothing on it: no tree or house near it, nor where the windsock and the markers stand', () => {
    const near = (x: number, z: number) => { const dx = x - onStrip(0).x, dz = z - onStrip(0).z, u = onStrip(1), ux = u.x - onStrip(0).x, uz = u.z - onStrip(0).z; return { s: dx * ux + dz * uz, w: Math.abs(dx * uz - dz * ux) }; };
    const faults: string[] = [];
    const check = (what: string, x: number, z: number) => { const { s, w } = near(x, z); if (s > -10 && s < LONG + 10 && w < HALF + 5) faults.push(`${what} at ${s.toFixed(0)}, ${w.toFixed(0)}`); if (Math.hypot(x - SOCK.x, z - SOCK.z) < 6) faults.push(`${what} by the windsock`); };
    for (const t of tiles.values()) if (t) { for (const [x, z] of t.trees) check('a tree', x, z); for (const b of t.buildings) for (const [x, z] of b.footprint) check(b.id, x, z); for (const b of t.buildings) if (outsideDist(b.footprint, SOCK.x, SOCK.z) < 6) faults.push(`${b.id} by the windsock`); }
    for (const c of cells.values()) for (let i = 0; i < c.trees.length; i += 3) check('a tree', c.trees[i]!, c.trees[i + 1]!);
    expect(faults).toEqual([]);
    expect(MARKERS.length).toBe(30);
});
