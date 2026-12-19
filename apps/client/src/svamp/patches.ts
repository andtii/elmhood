// Where the mushrooms stand today: patches by the forest's trees, a few mushrooms in each, of a kind in
// season that grows by that tree (chanterelles by birch, spruce and pine, yellowfoot by spruce, ...).
// From the tile's trees and the town's date only, so every client finds the same mushrooms in the
// same places; a new day, new patches. Clear of houses, water and the trunks. Pure, tested.
import type { GenTile } from '@elmhood/town-kit';
import { hashString } from '@elmhood/protocol';
import { placeTrees, TRUNK } from '../world/nature/placement.ts';
import { rng } from '../world/nature/rand.ts';
import { obstaclesNear, type XZ } from '../wildlife/herds.ts';
import { KINDS, growing, type Kind } from './season.ts';

export type Shroom = {
    /** the same for everyone today: tile, patch, mushroom */
    id: string;
    kind: Kind;
    x: number; z: number;
    /** size (1: an ordinary one), turn and lean */
    s: number; yaw: number; tilt: number;
};

/** A patch for every so many forest trees, at most so many patches in a tile. */
const PER = 45, MAX_PATCHES = 40, MIN_FOREST = 40;
/** How many in a patch: [least, extra]. */
const COUNT: Record<Kind, [number, number]> = { kantarell: [3, 5], trattkantarell: [4, 6], karljohan: [1, 2], flugsvamp: [1, 2] };
/** Metres from any wall or shore. */
const CLEAR = 1.5;

export function shroomsOf(t: GenTile, date: string): Shroom[] {
    const kinds = growing(date);
    if (!kinds.length) return [];
    const trees = placeTrees(t);
    const forest: number[] = [];
    t.trees.forEach((tr, i) => { if ((tr[3] ?? 'g')[0] === 'f') forest.push(i); });
    if (forest.length < MIN_FOREST) return [];
    // the trunks in 4 m cells, so a mushroom never stands in one
    const cells = new Map<string, number[]>();
    const cell = (x: number, z: number) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
    trees.forEach((tr, i) => { const k = cell(tr.x, tr.z); const c = cells.get(k); if (c) c.push(i); else cells.set(k, [i]); });
    const inTrunk = (x: number, z: number) => {
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
            for (const i of cells.get(`${Math.floor(x / 4) + dx},${Math.floor(z / 4) + dz}`) ?? []) {
                const tr = trees[i]!;
                if (Math.hypot(tr.x - x, tr.z - z) < TRUNK[tr.sp].r * tr.s + 0.25) return true;
            }
        }
        return false;
    };
    const mid: XZ = [t.tx * 250 + 125, -t.ty * 250 - 125];
    const walls = obstaclesNear(t, mid, 200);
    const r = rng(hashString(`svamp:${t.id}:${date}`));
    const n = Math.min(MAX_PATCHES, Math.max(1, Math.floor(forest.length / PER)));
    const out: Shroom[] = [];
    let patches = 0;
    for (let tries = 0; tries < n * 4 && patches < n; tries++) {
        const tree = trees[forest[Math.floor(r() * forest.length)]!]!;
        const can = kinds.filter((k) => KINDS[k].under.includes(tree.sp));
        if (!can.length) continue;
        let u = r() * can.reduce((a, k) => a + KINDS[k].weight, 0), kind = can[0]!;
        for (const k of can) { if (u < KINDS[k].weight) { kind = k; break; } u -= KINDS[k].weight; }
        const [least, extra] = COUNT[kind];
        const count = least + Math.floor(r() * (extra + 1));
        const a0 = r() * Math.PI * 2, d0 = TRUNK[tree.sp].r * tree.s + 0.6 + r() * 1.4;
        const p = patches;
        let j = 0;
        for (let k = 0; k < count * 2 && j < count; k++) {
            const a = a0 + (r() - 0.5) * 1.8, d = d0 + r() * 1.3;
            const x = tree.x + Math.cos(a) * d, z = tree.z + Math.sin(a) * d;
            const s = 0.8 + r() * 0.5, yaw = r() * Math.PI * 2, tilt = (r() - 0.5) * 0.25;
            if (Math.floor(x / 250) !== t.tx || Math.floor(-z / 250) !== t.ty) continue;
            if (inTrunk(x, z) || walls.inside([x, z]) || walls.clearance([x, z], [x, z], CLEAR + 1) < CLEAR) continue;
            if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 0.3)) continue;
            out.push({ id: `${t.id}:${p}:${j}`, kind, x, z, s, yaw, tilt });
            j++;
        }
        if (j) patches++;
    }
    return out;
}
