// What stands in the yards of the works nobody has made by hand: containers, stacks of pallets, wrapped goods, a skip, by the walls and off
// the gates, the roads, the parking and everything on the map. A guess of what is there, from the building's id. Pure.
import { Color } from 'three';
import { FacadeStyle, buildingFacade, chance, facadeStyle, freightContainer, gatesOf, goodsPack, palletStack, skip, type GenBuilding, type GenTile, type MeshBuilder, type XZ } from '@elmhood/town-kit';
import { sampleGrid } from './terrain.ts';
import type { Site } from './site.ts';

export type YardThing = { kind: 'container' | 'pallets' | 'goods' | 'skip'; x: number; z: number; /** the way its long side runs */ angle: number; k: number };

/** Half the length and half the width of each, with a little air (m). */
const SIZE: Record<YardThing['kind'], XZ> = { container: [3.2, 1.4], pallets: [0.8, 0.6], goods: [0.8, 0.6], skip: [2.5, 1.2] };
const COLOURS = ['#7c3a2d', '#2f5577', '#3f6148', '#8c8f8e', '#b0a897', '#a9562b'].map((c) => new Color(c));

/** Land where a works keeps such things, and what on it is something else. */
const YARD = /^industrial$/, KEPT = /^(grass|forest|wood|parking|paved|bus_station|water|scrub|verge|meadow|pitch)$/;
/** So far before a gate a lorry stands, and so wide (m). */
const LORRY = 14, WIDE = 3;
/** The ground under a thing is as level as this (m). */
const LEVEL = 0.3;

export function worksYards(t: GenTile, skipped: (id: string) => boolean, site: Site): YardThing[] {
    const out: (YardThing & { r: number })[] = [], g = t.terrain[0];
    if (!g || !t.areas.some((a) => YARD.test(a.kind))) return out;
    for (const b of t.buildings) {
        if (skipped(b.id) || b.area < 250 || facadeStyle(b) !== FacadeStyle.Industrial) continue;
        const { cx, cz, len, wid } = b.obb, near = site.near(cx, cz, Math.hypot(len, wid) / 2 + 20), how = site.door(b), f = buildingFacade(b, how);
        const gates = f ? gatesOf(b, f, how) : [], r = (s: string) => chance(b.id, `yard ${s}`), most = Math.min(14, 3 + Math.floor(b.area / 500));
        const before = (x: number, z: number, rad: number) => gates.some((q) => { const dx = x - q.x, dz = z - q.z, o = dx * q.nx + dz * q.nz; return o > -1 && o < LORRY + rad && Math.abs(dx * q.nz - dz * q.nx) < WIDE + rad; });
        const ring = b.footprint, area = ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]!; return s + p[0] * q[1] - q[0] * p[1]; }, 0), side = area > 0 ? 1 : -1;
        for (let i = 0, put = 0; i < most * 5 && put < most; i++) {
            const e = Math.floor(r(`wall${i}`) * ring.length), p = ring[e]!, q = ring[(e + 1) % ring.length]!, L = Math.hypot(q[0] - p[0], q[1] - p[1]);
            if (L < 7) continue;
            const ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L, nx = uz * side, nz = -ux * side, kind = pick(r(`kind${i}`)), [hl, hw] = SIZE[kind], group = kind === 'pallets' || kind === 'goods' ? 1 + Math.floor(3 * r(`many${i}`)) : 1;
            const a = hl + (L - 2 * hl) * r(`along${i}`), o = hw + 0.5 + (r(`far${i}`) < 0.6 ? 0 : 5 * r(`out${i}`)), angle = Math.atan2(uz, ux);
            let any = false;
            for (let j = 0; j < group; j++) {
                const s = a + j * 1.5, x = p[0] + ux * s + nx * o, z = p[1] + uz * s + nz * o;
                if (s > L - hl || !free({ kind, x, z, angle, k: 0 })) continue;
                out.push({ kind, x, z, angle: angle + (hl > 2 ? 0 : 0.16 * (r(`turn${i}${j}`) - 0.5)), k: r(`k${i}${j}`), r: Math.hypot(hl, hw) });
                any = true;
            }
            if (any) put++;
        }
        /** Is there room for it: all of it on the yard, on level ground, and nothing else there. */
        function free(it: YardThing): boolean {
            const [hl, hw] = SIZE[it.kind], c = Math.cos(it.angle), s = Math.sin(it.angle), rad = Math.hypot(hl, hw), foot = sampleGrid(g!, it.x, it.z);
            if (before(it.x, it.z, hl) || near.onRoad(it.x, it.z, rad + 0.8) || near.atBarrier(it.x, it.z, rad + 0.5) || near.onTrack(it.x, it.z, rad + 5) || out.some((q) => Math.hypot(q.x - it.x, q.z - it.z) < (hl > 2 || q.r > 2 ? q.r + rad : 1.35))) return false;
            const { minX, maxX, minZ, maxZ } = t.bounds;
            return near.points.every(({ it: p }) => Math.hypot(p[0] - it.x, p[1] - it.z) > rad + 0.8) && [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [0, 0]].every(([u, v]) => {
                const x = it.x + c * u! * hl - s * v! * hw, z = it.z + s * u! * hl + c * v! * hw;
                return x > minX && x < maxX && z > minZ && z < maxZ && !near.inHouse(x, z) && near.onArea(x, z, YARD) && !near.onArea(x, z, KEPT) && Math.abs(sampleGrid(g!, x, z) - foot) < LEVEL;
            });
        }
    }
    return out.map(({ r: _, ...it }) => it);
}
const pick = (r: number): YardThing['kind'] => (r < 0.3 ? 'container' : r < 0.62 ? 'pallets' : r < 0.88 ? 'goods' : 'skip');

/** Draws them, and what is solid of them. */
export function drawYards(things: readonly YardThing[], m: MeshBuilder, solid: MeshBuilder, y: (x: number, z: number) => number) {
    const b = { m, solid, y, month: 6 };
    for (const { kind, x, z, angle, k } of things) {
        const colour = COLOURS[Math.floor(k * COLOURS.length)]!;
        if (kind === 'container') freightContainer(b, x, z, angle, 6, colour);
        else if (kind === 'pallets') palletStack(b, x, z, angle, 3 + Math.floor(k * 9), (k * 7.3) % 1);
        else if (kind === 'goods') goodsPack(b, x, z, angle, 0.8 + 0.9 * k, (k * 5.7) % 1);
        else skip(b, x, z, angle, colour);
    }
}
