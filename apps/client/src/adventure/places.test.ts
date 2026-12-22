import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { edgeDist, inRing } from '@elmhood/protocol';
import { planGardens } from '../world/gardens/plan.ts';
import { BEDS, BOOKS, CUCUMBERS, DOORS, DUCKS, HYDRANTS, LITTER, NPCS, PITCH, TEDDIES, TOMATOES } from './places.ts';
import { inLiatorp } from './zone.ts';
import { TWISTS, twistSpots } from './twists.ts';

type XZ = [number, number];
const root = `${process.cwd()}/../../town/tiles`;
const rings: XZ[][] = [];
const water: XZ[][] = [];
const props: XZ[] = [];
const trees: XZ[] = [];
const plots: XZ[][] = [];
for (const id of readdirSync(root)) {
    const [tx, ty] = id.split('_').map(Number) as [number, number];
    if (tx < 29 || tx > 34 || ty < 47 || ty > 52) continue;
    const raw = readFileSync(`${root}/${id}/tile.gen.json`, 'utf8');
    const t = JSON.parse(raw) as { buildings: { footprint: XZ[] }[]; areas: { kind: string; ring?: XZ[] }[]; props: { p: XZ }[]; trees: [number, number][] };
    for (const p of t.props) props.push(p.p);
    for (const tr of t.trees) trees.push([tr[0], tr[1]]);
    for (const g of planGardens(JSON.parse(raw))) plots.push(g.plot);
    for (const b of t.buildings) rings.push(b.footprint);
    for (const a of t.areas) if (a.kind === 'water' && a.ring) water.push(a.ring);
}
/** metres to the nearest wall, -1 inside a house or in water */
const clearance = (x: number, z: number) => {
    let m = Infinity;
    for (const r of [...rings, ...water]) {
        if (Math.abs(r[0]![0] - x) > 150 || Math.abs(r[0]![1] - z) > 150) continue;
        if (inRing(r, x, z)) return -1;
        m = Math.min(m, edgeDist(r, x, z));
    }
    // lamps, signs, benches and the like: a metre and a half round them
    for (const [px, pz] of props) m = Math.min(m, Math.hypot(px - x, pz - z) + 0.5);
    return m;
};

describe('Liatorp Adventures: the places', () => {
    it('reads the tiles', () => expect(rings.length).toBeGreaterThan(300));
    it('puts every person in Liatorp, 2 m from any wall', () => {
        for (const n of NPCS) {
            expect(inLiatorp(n.x, n.z), n.id).toBe(true);
            expect(clearance(n.x, n.z), n.id).toBeGreaterThanOrEqual(2);
        }
    });
    it('keeps every spot out of the houses and the pond', () => {
        const all: [string, XZ[]][] = [
            ['gurka', CUCUMBERS], ['tomat', TOMATOES], ['bok', BOOKS], ['skrap', LITTER], ['nalle', TEDDIES],
            ['brandpost', HYDRANTS.map((s) => [s.x, s.z])], ['dörr', DOORS.map((s) => [s.x, s.z])], ['ankor', DUCKS.map((s) => [s.x, s.z])],
            ['planen', [PITCH.o, PITCH.long, PITCH.short]],
        ];
        for (const [what, pts] of all) for (const [x, z] of pts) {
            expect(inLiatorp(x, z), what).toBe(true);
            expect(clearance(x, z), `${what} ${x},${z}`).toBeGreaterThanOrEqual(1.5);
        }
    });
    it('keeps the people, the things to pick up and the beds out of the gardens', () => {
        const bed: XZ[] = BEDS.z.flatMap((z) => [-1, 0, 1].flatMap((s) => [0, 0.25, 0.5, 0.75, 1].map((f): XZ => [BEDS.x0 - 0.5 + f * (BEDS.x1 - BEDS.x0 + 1), z + s * BEDS.w])));
        const all: [string, XZ[]][] = [
            ['folk', NPCS.map((n) => [n.x, n.z])], ['gurka', CUCUMBERS], ['tomat', TOMATOES], ['bok', BOOKS], ['skrap', LITTER], ['nalle', TEDDIES],
            ['ankor', DUCKS.map((s) => [s.x, s.z])], ['brandpost', HYDRANTS.map((s) => [s.x, s.z])], ['bädd', bed],
        ];
        for (const [what, pts] of all) for (const [x, z] of pts) {
            expect(plots.some((r) => inRing(r, x, z)), `${what} ${x},${z} in a garden`).toBe(false);
        }
        for (const [x, z] of bed) {
            expect(clearance(x, z), `bädd ${x},${z}`).toBeGreaterThanOrEqual(1);
            // (the nearest tree, not each of them: asking `expect` for every one took the test's whole time)
            const tree = trees.reduce((d, [tx, tz]) => Math.min(d, Math.hypot(tx - x, tz - z)), Infinity);
            expect(tree, `bädd ${x},${z} by a tree`).toBeGreaterThanOrEqual(1.5);
        }
    });
    it('keeps the snags\' spots, and the ground a runaway can cross, clear of houses, water and gardens', () => {
        for (const [id, [x, z]] of twistSpots()) {
            expect(inLiatorp(x, z), id).toBe(true);
            expect(clearance(x, z), `${id} ${x},${z}`).toBeGreaterThanOrEqual(1.5);
        }
        for (const [id, t] of Object.entries(TWISTS)) for (const st of t.steps) {
            const pts: XZ[] = [];
            if (st.k === 'chase') for (let a = 0; a < 16; a++) for (const f of [0.5, 1]) pts.push([st.from[0] + Math.cos(a * Math.PI / 8) * st.r * f, st.from[1] + Math.sin(a * Math.PI / 8) * st.r * f]);
            if (st.k === 'fetch' || st.k === 'timing' || st.k === 'chase') pts.push(st.k === 'chase' ? st.from : st.at);
            if (st.k === 'escort') pts.push(st.from);
            for (const [x, z] of pts) {
                expect(clearance(x, z), `${id} ${st.k} ${x.toFixed(1)},${z.toFixed(1)}`).toBeGreaterThanOrEqual(1);
                expect(plots.some((r) => inRing(r, x, z)), `${id} ${st.k} ${x.toFixed(1)},${z.toFixed(1)} in a garden`).toBe(false);
            }
        }
    });
});
