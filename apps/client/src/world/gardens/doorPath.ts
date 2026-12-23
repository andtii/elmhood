// The path from a front door that has none yet (plan.ts lays the straight ones): round what stands before it to a street, a path or the
// garden's own drive; where there is none to come to, a few metres that wear out into the grass. Pure.
import { chance, type GenBuilding, type GenTile, type XZ } from '@elmhood/town-kit';
import { distToLine } from '../nature/clearings.ts';
import type { Site } from '../site.ts';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import type { Garden, Strip, Thing } from './plan.ts';
import { wayOut } from './wayIn.ts';
import { SHUT, YARD } from './ways.ts';

/** A building no larger than this (m2) right before a front door is its porch. */
const PORCH = 16;
/** So far a path goes straight out from a door between walls, and so far one that comes to nothing, at least and at most (m); the first
 *  `LEAST` of it are the door's own, whoever's plot they are drawn in. */
const FRONT = 16, LEAST = 2, WORN = 9;
/** Room between such a path and a thing in the garden (m). */
const room = (x: Thing) => (x.kind === 'trampoline' ? 2.4 : x.kind === 'flowers' || x.kind === 'bush' ? 0 : 1.6);
const long = (l: readonly XZ[]) => l.slice(1).reduce((n, p, i) => n + Math.hypot(l[i]![0] - p[0], l[i]![1] - p[1]), 0);

/** Takes away what was put right before a front door (not what grows there, nor an edging's stones), in whoever's garden: a house on its plot's edge has the neighbour's lawn there. */
export function clearDoors(gardens: readonly Garden[]): void {
    const doors = gardens.flatMap((g) => g.doors?.[0] ?? []).map((d): XZ => [d.x + d.nx!, d.z + d.nz!]);
    for (const g of gardens) g.things = g.things.filter((x) => /^(car|stone|tree|thuja|flowers|bush)$/.test(x.kind) || !doors.some((d) => Math.hypot(d[0] - x.x, d[1] - x.z) < room(x)));
}

/** Lays it in garden `g` of house `b`, unless the door has a path all the way. `known`: the tile's part of one that comes to its street in the next (overEdges.ts `doors`). */
export function doorPath(b: GenBuilding, g: Garden, t: Pick<GenTile, 'buildings' | 'bounds'>, site: Site, gardens: readonly Garden[], known?: readonly Strip[]): void {
    const d = g.doors?.[0], loose = g.strips.some((s) => s.kind === 'path' && s.open);
    if (!d || !loose && g.strips.some((s) => distToLine([d.x, d.z], [s.a, s.b]) < s.w / 2 + 0.3)) return;
    /** `u` metres out from the door and `v` to the side. */
    const at = (u: number, v = 0): XZ => [d.x + d.nx! * u - d.nz! * v, d.z + d.nz! * u + d.nx! * v];
    // (one comes out on the porch's far side)
    const inside = (o: GenBuilding, u: number) => [-0.35, 0, 0.35].some((v) => inRing(o.footprint, ...at(u, v)));
    const porch = t.buildings.find((o) => o.id !== b.id && o.area < PORCH && o.kind !== 'garage' && (inside(o, 0.9) || inside(o, 0.4)));
    if (porch) { let u = 8; while (u > 0.4 && !inside(porch, u)) u -= 0.1; [d.x, d.z] = at(u + 0.1); }

    if (known) { g.strips = [...g.strips.filter((s) => s.kind !== 'path'), ...known]; return; }
    const goals = g.strips.filter((s) => !s.open && (!loose || s.kind === 'drive')), near = site.near(d.x, d.z, FRONT + 2);
    const way = (w: number) => { const l = wayOut(site, t.bounds, gardens, g, at(0.9), w, goals); return l && { l, w }; };
    /** Straight out, `v` to the side: how far one gets before something stands there, and whether that is a street. */
    const ahead = (v: number) => {
        for (let u = 0.4; u <= FRONT; u += 0.3) {
            const p = at(u, v);
            if (near.onPaving(...p)) return { u, street: true };
            if (near.inHouse(...p) || near.onArea(...p, SHUT) || near.atBarrier(...p, 0.4)) return { u, street: false };
        }
        return { u: FRONT, street: false };
    };
    const wall = near.houses.some(({ it }) => it.id !== b.id && distToLine(at(0.9), [...it.footprint, it.footprint[0]!]) < 0.65), post = near.atPoint(...at(0.9), 0.85);
    const lines = [-0.3, 0, 0.3].map(ahead), straight = lines.every((r) => r.street) ? { l: [at(0.9), at(Math.max(...lines.map((r) => r.u)) + 0.4)], w: 0.7 } : null;
    // (by a wall or a post beside the door straight out, a narrow one, else a narrow one round it)
    const found = way(1.1) ?? (wall || post ? straight : null) ?? (wall ? way(0.7) : null);
    if (!found) {
        if (near.onArea(...at(0.9), YARD)) return;
        const clear = (p: XZ, u: number) => !near.atPoint(...p, 0.8) && !gardens.some((o) => (o !== g && u > LEAST && inRing(o.plot, ...p)) || o.things.some((x) => Math.hypot(x.x - p[0], x.z - p[1]) < room(x)));
        let far = 0;
        while (far < WORN && lines.every((r) => !r.street && r.u > far + 1) && clear(at(far + 1), far + 1)) far++;
        // (from the foot of steps along the wall, where a shed stands right before them: on along the wall, to a street if there is one)
        let on = far >= LEAST ? at(far) : null, worn = true;
        if (!on && d.along) for (let k = 0.5; k <= WORN && worn; k += 0.5) {
            const p: XZ = [d.x + d.along[0] * k, d.z + d.along[1] * k];
            if (near.onPaving(...p)) worn = false;
            else if (near.inHouse(...p) || near.onArea(...p, SHUT) || near.atBarrier(...p, 0.4) || !clear(p, k)) break;
            on = p;
        }
        if (on && !g.strips.some((s) => s.kind === 'path')) g.strips.push({ a: [d.x, d.z], b: on, w: 1.1, kind: 'path', v: 0.9, ...(worn && { worn }) });
        return;
    }
    // (not half round the block, along the very street the straight way comes to in the next tile)
    if (loose && long(found.l) > 1.4 * g.strips.filter((s) => s.kind === 'path').reduce((n, s) => n + long([s.a, s.b]), 0) + 6) return;
    if (loose) g.strips = g.strips.filter((s) => s.kind !== 'path');
    const v = chance(b.id, 'path'), all: XZ[] = [[d.x, d.z], ...found.l];
    for (let i = 1; i < all.length; i++) g.strips.push({ a: all[i - 1]!, b: all[i]!, w: found.w, kind: 'path', v });
}
