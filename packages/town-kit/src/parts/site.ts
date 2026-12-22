// What a hand-made building's build function works with: its frame, one MeshBuilder, its signs,
// its walls round the footprint and the ground under it. Heights are metres above the base.
import { LocalFrame } from '../hand.ts';
import { MeshBuilder } from '../mesh-builder.ts';
import type { GenBuilding } from '../types.ts';
import { footprintUV } from './footprint-uv.ts';
import { lowestRound } from './lowest-round.ts';
import { ringWalls } from './ring-walls.ts';
import { SignSheet } from './sign-sheet.ts';
import { Signs } from './signs.ts';
import type { TileWall } from './tile-wall.ts';

export type Site = ReturnType<typeof makeSite>;

export function makeSite(g: GenBuilding, heightAt: (x: number, z: number) => number) {
    const f = LocalFrame.of(g);
    const m = new MeshBuilder();
    /** text signs, all in one draw call, and drawn ones (badges) */
    const signs = new SignSheet(), marks = new Signs();
    const ring = footprintUV(g);
    const walls: TileWall[] = ringWalls(m, f, ring);
    /** ground height at (u, v) above the base */
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return heightAt(x, z) - g.base; };
    /** a little below the lowest ground round the footprint: where walls start */
    const low = lowestRound(ring, ground) - 0.4;
    /** the wall of the footprint nearest to a world point, and where along it that point is */
    const near = (x: number, z: number, list = walls) => {
        let best = list[0], at = 0, d = Infinity;
        for (const w of list) {
            const [x0, , z0] = w.at(0, 0), [x1, , z1] = w.at(w.len, 0);
            const t = Math.min(w.len, Math.max(0, ((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / w.len));
            const e = Math.hypot(x0 + ((x1 - x0) * t) / w.len - x, z0 + ((z1 - z0) * t) / w.len - z);
            if (e < d) { d = e; best = w; at = t; }
        }
        return { w: best, a: at };
    };
    /** ground in front of wall w at a, `out` metres out */
    const gnd = (w: TileWall, a: number, out = 0.4) => ground(...w.uv(a, out));
    return { g, f, m, signs, marks, ring, walls, ground, gnd, low, near };
}
