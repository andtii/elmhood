// The yards of the blocks of flats nobody has made by hand: a path to each stairwell door, low hedges or bushes under the windows, a bench
// and bicycles by the door, somewhere to play, a clothes line or a rack for beating carpets, a refuse house by the street, a few trees.
// What the map has, others' plots, streets and car parks stay clear. A guess of what is there, from the building's id. Pure.
// What a garden can have too goes the gardens' way (gardens/plan.ts), benches and bins as the map's own (one sits on them), the rest in
// the buildings' mesh.
import { Color } from 'three';
import { FacadeStyle, buildingFacade, carpetRack, chance, facadeStyle, patios, refuseHouse, stairDoors, wallsOf, MeshBuilder, type GenBuilding, type GenTile, type XZ } from '@elmhood/town-kit';
import { inRing } from '../../../../packages/protocol/src/ring.ts';
import { StreetSides } from '../../../../packages/protocol/src/barriersOff.ts';
import { DRIVE } from './ground/carriageway.ts';
import { distToLine } from './nature/clearings.ts';
import { plant } from './gardens/seen.ts';
import { doorPath } from './gardens/doorPath.ts';
import { openFences, wayOut } from './gardens/wayIn.ts';
import type { DoorPaths } from './gardens/overEdges.ts';
import type { Garden, Strip, Thing } from './gardens/plan.ts';
import type { Site } from './site.ts';
import { hasRoom, type Spot } from './yardSpot.ts';

type Prop = GenTile['props'][0];
export type FlatThing = { kind: 'carpets' | 'refuse'; x: number; z: number; /** the way its long side runs */ angle: number; k: number };
export type FlatYards = { gardens: Garden[]; props: Prop[]; /** bicycle stands: where, and the way they face */ racks: { p: XZ; a: number }[]; things: FlatThing[] };

/** A yard's benches and bins among a tile's props go by this. */
const OURS = 'yard-';
/** The tile with its yards' benches and bins; and as it was before. */
export const withYards = (props: readonly Prop[], more: readonly Prop[]): Prop[] => [...withoutYards(props), ...more];
export const withoutYards = (props: readonly Prop[]): Prop[] => props.filter((p) => !p.id.startsWith(OURS));

/** Half the length and half the width of each, with room to be there (m). */
const SIZE = { bench: [1.1, 0.8], rack: [1.8, 1], bin: [0.4, 0.4], carpets: [1.8, 1.3], dryer: [1.7, 1.7], refuse: [2.6, 2], play: [4.4, 2.6], tree: [1.2, 1.2] } as const;
/** So far from the walls what is under the windows grows, and so far either side of a door it is open (m). */
const OUT = 1.05, DOOR = 1.5;
/** One place to play and one refuse house in so many metres; none of the latter where a small building of the map's may be it. */
const PLAY = 55, REFUSE = 60, SMALL = 45;
/** The tiles whose flats' yards are laid out by hand (their yards.ts). */
const MADE = new Set(['+0_-1', '+0_-2']);
const BOARDS = ['#7d4a36', '#8b8378', '#59655a', '#a58a5f'].map((c) => new Color(c));

type Flat = { b: GenBuilding; g: Garden; doors: ReturnType<typeof stairDoors>; low: ReturnType<typeof patios> };
type Door = Flat['doors'][number] & { r: number };

/** The path from stairwell door `d` of the flats `b`, or none. `gardens`: all that lies round it, `theirs` what the flats have of it, whose paths it may come to. */
export function stairPath(b: GenBuilding, d: Door, t: Pick<GenTile, 'buildings' | 'bounds'>, site: Site, gardens: readonly Garden[], theirs: readonly Garden[]): Strip[] {
    const g = theirs.find((o) => o.id === b.id)!, way = wayOut(site, t.bounds, [...gardens, ...theirs], g, [d.x + d.nx, d.z + d.nz], 1.6, theirs.flatMap((o) => o.strips));
    if (way) return way.map((p, i) => ({ a: i ? way[i - 1]! : [d.x, d.z], b: p, w: 1.6, kind: 'path', v: chance(b.id, 'path'), paving: 'asphalt' }));
    // (no way that wide: as from a villa's door)
    const own: Garden = { ...g, doors: [d], strips: [], things: [] };
    doorPath(b, own, t, site, [...gardens, ...theirs.filter((o) => o !== g), own]);
    return own.strips;
}

/** The flats of a tile with the paths to their doors. `known`: those that go on over the tile's edge (gardens/overEdges.ts `doors`). `lost`: the doors with none that comes to anything here, those past the edge too. */
export function flatPaths(t: GenTile, skipped: (id: string) => boolean, site: Site, gardens: readonly Garden[], known: DoorPaths = {}): { all: Flat[]; lost: { b: GenBuilding; d: Door }[] } {
    const { minX, maxX, minZ, maxZ } = t.bounds, flats = MADE.has(t.id) ? [] : t.buildings.filter((b) => !skipped(b.id) && facadeStyle(b) === FacadeStyle.Apartments), lost: { b: GenBuilding; d: Door }[] = [];
    const wide = (d: Flat['doors'][number]): Door => ({ ...d, r: 0.7 });
    const all = flats.flatMap((b): Flat[] => {
        const how = site.door(b), f = buildingFacade(b, how);
        if (!f) return [];
        const doors = stairDoors(b, f, how);
        return [{ b, doors, low: patios(b, f, how), g: { id: b.id, plot: [...b.footprint], fences: [], strips: [...(known[b.id] ?? [])], things: [], doors: [] } }];
    }), theirs = all.map(({ g }) => g);
    // (one that opens on paving needs no path; before one past the tile's edge the ground is the next tile's, which isn't known here)
    const open = all.map(({ b, g, doors }) => doors.filter((d) => {
        if (!(d.x > minX && d.x < maxX && d.z > minZ && d.z < maxZ)) { lost.push({ b, d: wide(d) }); return false; }
        return !site.near(d.x, d.z, 4).onPaving(d.x + d.nx, d.z + d.nz);
    }).map(wide));
    for (const [i, { g }] of all.entries()) g.doors = open[i]!;
    for (const [i, { b, g }] of all.entries()) for (const d of open[i]!) {
        if (known[b.id]?.some((s) => Math.hypot(s.a[0] - d.x, s.a[1] - d.z) < 0.02)) continue;
        const strips = stairPath(b, d, t, site, gardens, theirs);
        if (!strips.length || strips.some((s) => s.worn)) lost.push({ b, d });
        g.strips.push(...strips);
    }
    return { all, lost };
}

export function flatYards(t: GenTile, skipped: (id: string) => boolean, site: Site, gardens: readonly Garden[], known?: DoorPaths): FlatYards {
    // (their paths first, all of them: what is put out afterwards keeps clear of every one)
    const { all } = flatPaths(t, skipped, site, gardens, known), out: FlatYards = { gardens: all.map(({ g }) => g), props: [], racks: [], things: [] };
    const taken: { x: number; z: number; r: number }[] = [], sides = new StreetSides(t, DRIVE), play: XZ[] = [], refuse: XZ[] = [], { minX, maxX, minZ, maxZ } = t.bounds;
    const strips = [...gardens, ...out.gardens].flatMap((g) => g.strips);
    for (const { b, g, doors, low } of all) yard(b, g, doors, low);
    return out;

    function yard(b: GenBuilding, g: Garden, doors: ReturnType<typeof stairDoors>, low: ReturnType<typeof patios>) {
        const { cx, cz, len, wid, angle } = b.obb, reach = Math.hypot(len, wid) / 2 + 40, near = site.near(cx, cz, reach), r = (s: string) => chance(b.id, `yard ${s}`), walls = wallsOf(new MeshBuilder(), b);
        const plots = gardens.filter((o) => o.plot.some((p) => Math.hypot(p[0] - cx, p[1] - cz) < Math.hypot(len, wid) / 2 + 60)).map((o) => o.plot);
        const pavements = sides.near([cx - reach, cz - reach, cx + reach, cz + reach]), ways = strips.filter((s) => distToLine([cx, cz], [s.a, s.b]) < reach);
        // (over the tile's edge nobody here knows what lies)
        const lawn = (x: number, z: number, off = 0.25) => x > minX && x < maxX && z > minZ && z < maxZ && !near.onArea(x, z) && !pavements.into(x, z, 0.2) && !plots.some((p) => inRing(p, x, z)) && !ways.some((s) => distToLine([x, z], [s.a, s.b]) < s.w / 2 + off);
        /** Paving before the door will do for what stands by it, but not where cars do. */
        const paved = (x: number, z: number) => lawn(x, z) || (near.onArea(x, z, /^paved$/) && !near.onArea(x, z, /^(parking|bus_station)$/));
        const room = (x: number, z: number, a: number, half: Spot['half'], land = lawn) => hasRoom(t, near, { x, z, angle: a, half }, { land, ways: 0.4, barriers: 0.4, points: 0.5, taken });
        const take = (x: number, z: number, half: Spot['half']) => { taken.push({ x, z, r: Math.min(...half) + 0.2 }); };
        const prop = (kind: string, x: number, z: number, a: number) => { out.props.push({ id: `${OURS}${b.id}-${out.props.length}`, kind, p: [x, z], a }); };

        // by every other door bicycles (they are what costs the most to draw), a bench by some
        for (const [i, d] of doors.entries()) {
            const side = r(`side${i}`) < 0.5 ? 1 : -1, at = (a: number, o: number): XZ => [d.x + d.nz * a + d.nx * o, d.z - d.nx * a + d.nz * o], yaw = Math.atan2(d.nx, d.nz);
            const [bx, bz] = at(side * 2.6, 0.95), [rx, rz] = at(side * -3.6, 1.25);
            if (r(`bench${i}`) < (i % 2 ? 0.3 : 0.5) && room(bx, bz, -yaw, SIZE.bench, paved)) {
                prop('bench', bx, bz, yaw); take(bx, bz, SIZE.bench);
                const [wx, wz] = at(side * 4.5, 0.9);
                if (i === 0 && room(wx, wz, -yaw, SIZE.bin, paved)) { prop('waste_basket', wx, wz, yaw); take(wx, wz, SIZE.bin); }
            }
            if (i % 2 === 0 && r(`rack${i}`) < 0.6 && room(rx, rz, -yaw, SIZE.rack, paved)) { out.racks.push({ p: [rx, rz], a: yaw }); take(rx, rz, SIZE.rack); }
        }
        const put = [...out.props.filter((p) => p.kind === 'bench' || p.kind === 'waste_basket').map((p) => p.p), ...out.racks.flatMap(({ p, a }): XZ[] => [-1, 0, 1].map((u) => [p[0] + Math.cos(a) * u, p[1] - Math.sin(a) * u]))];

        // a hedge on both sides of each patio
        for (const q of low) for (const s of [-1, 1]) {
            const at = (o: number): XZ => [q.x + s * (q.hw + 0.3) * q.nz + q.nx * o, q.z - s * (q.hw + 0.3) * q.nx + q.nz * o], ends: [XZ, XZ] = [at(0.45), at(q.out + 0.1)];
            if (ends.every((p) => lawn(...p, 0.4) && !near.atBarrier(...p, 0.5) && !near.atPoint(...p, 0.6))) g.fences.push({ kind: 'hedge', h: 0.85, v: r('hedge'), pts: ends });
        }
        const onPatio = (p: XZ) => low.some((q) => { const dx = p[0] - q.x, dz = p[1] - q.z; return Math.abs(dx * q.nz - dz * q.nx) < q.hw + 0.7 && dx * q.nx + dz * q.nz < q.out + 0.5 && dx * q.nx + dz * q.nz > -0.5; });

        // under the windows: a low hedge, bushes in groups, or the lawn up to the wall
        const others = [...gardens, ...out.gardens].flatMap((o) => (o === g ? [] : o.fences)), under = r('under'), hedge = under < 0.45, high = 0.55 + 0.35 * r('high');
        for (const e of under < 0.8 ? walls : []) {
            if (e.L < 6) continue;
            const at = (a: number): XZ => { const [x, , z] = e.w.at(a, 0, OUT); return [x, z]; };
            const shut = (p: XZ) => !lawn(...p, 0.75) || others.some((f) => distToLine(p, f.pts) < 1.4) || near.inHouse(...p) || near.onRoad(...p, 0.5) || near.atBarrier(...p, 0.6) || near.atPoint(...p, 0.7) || onPatio(p) || doors.some((d) => Math.hypot(d.x + d.nx * OUT - p[0], d.z + d.nz * OUT - p[1]) < DOOR) || put.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.35);
            if (hedge) g.fences.push(...openFences([{ kind: 'hedge', h: high, v: r('hedge'), pts: [at(0.8), at(e.L - 0.8)] }], shut, 8));
            else for (let a = 1.5 + r(`bush${e.i}`); a < e.L - 1.2;) {
                const k = r(`bush${e.i} ${a.toFixed(1)}`), p = at(a);
                if (!shut(p) && k < 0.75) g.things.push(k < 0.18 ? plant('flowers', p, 6 * k, k * 5, 0.32) : plant('bush', p, 6 * k, (k * 7) % 1, 0.6 + 0.7 * k));
                a += k < 0.7 ? 1.2 : 3.4;
            }
        }

        // on the lawn, each in the first place with room among some made up
        const spread = (name: string, n: number, half: Spot['half'], off: [number, number], a: number, then: (x: number, z: number) => void) => {
            for (let i = 0; i < n; i++) {
                const e = walls[Math.floor(r(`${name}w${i}`) * walls.length)]!, o = off[0] + (off[1] - off[0]) * r(`${name}o${i}`), [x, , z] = e.w.at(e.L * r(`${name}a${i}`), 0, o);
                if (distToWalls(x, z) < off[0] - 0.05 || !room(x, z, a, half)) continue;
                take(x, z, half);
                then(x, z);
                return;
            }
        };
        /** A refuse house beside a street or a car park's drive, its doors to it. */
        function byStreet() {
            for (const [i, { it }] of near.roads.entries()) for (let j = 0; it.width > 2.4 && j + 1 < it.pts.length; j++) {
                const [p, q] = [it.pts[j]!, it.pts[j + 1]!], L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L, from = 3 + 2 * r(`refuse${i}`);
                for (let a = from; a < L - 3; a += 3) for (const s of [1, -1]) {
                    // (out of the street on side `s`)
                    const nx = -uz * s, nz = ux * s, o = it.width / 2 + 3.8, x = p[0] + ux * a + nx * o, z = p[1] + uz * a + nz * o, d = distToWalls(x, z), turned = Math.atan2(-nx, nz);
                    if (d < 6 || d > 30 || refuse.some((q) => Math.hypot(q[0] - x, q[1] - z) < REFUSE) || !room(x, z, turned, SIZE.refuse)) continue;
                    take(x, z, [3, 3]); refuse.push([x, z]);
                    out.things.push({ kind: 'refuse', x, z, angle: turned, k: r('refusec') });
                    return;
                }
            }
        }
        const distToWalls = (x: number, z: number) => distToLine([x, z], [...b.footprint, b.footprint[0]!]);
        const far = (l: readonly XZ[], m: number) => l.every((p) => Math.hypot(p[0] - cx, p[1] - cz) > m), turn = angle + (r('turn') < 0.5 ? 0 : Math.PI / 2);
        const thing = (kind: Thing['kind'], x: number, z: number, yaw: number): Thing => ({ kind, x, z, yaw, s: 1, v: r(kind) });
        if (b.area > 250 && far(play, PLAY)) spread('play', 40, SIZE.play, [7, 22], turn, (x, z) => {
            const c = Math.cos(turn), s = Math.sin(turn), on = (u: number, v: number): XZ => [x + c * u - s * v, z + s * u + c * v];
            play.push([x, z]);
            g.things.push(thing('swing', ...on(2.2, 0.2), -turn), thing('sandbox', ...on(-2.4, 0.4), -turn));
            // (the bench looks at the sand)
            prop('bench', ...on(-2.4, -2.1), -turn);
        });
        if (b.area > 200 && far(refuse, REFUSE) && !near.houses.some(({ it }) => it.id !== b.id && it.area < 70 && Math.hypot(it.obb.cx - cx, it.obb.cz - cz) < SMALL + len / 2)) byStreet();
        if (r('wash') < 0.8) spread('wash', 20, SIZE.dryer, [4, 14], turn, (x, z) => { if (r('washk') < 0.5) g.things.push(thing('dryer', x, z, r('washy') * 3)); else out.things.push({ kind: 'carpets', x, z, angle: turn, k: r('washc') }); });
        for (let i = 0, n = 1 + Math.floor(3 * r('trees')); i < n; i++) spread(`tree${i}`, 12, SIZE.tree, [5, 18], 0, (x, z) => { const k = r(`treek${i}`); g.things.push(plant(k < 0.3 ? 'birch' : k < 0.45 ? 'fruit' : 'leafy', [x, z], 6 * k, k, k < 0.3 ? 9 + 12 * k : k < 0.45 ? 3.5 : 4 + 6 * k)); });
    }
}

/** Draws what isn't a garden's or a prop, and what is solid of it. */
export function drawFlatYards(things: readonly FlatThing[], m: MeshBuilder, solid: MeshBuilder, y: (x: number, z: number) => number) {
    const b = { m, solid, y, month: 6 };
    for (const { kind, x, z, angle, k } of things) if (kind === 'carpets') carpetRack(b, x, z, angle); else refuseHouse(b, x, z, angle, BOARDS[Math.floor(k * BOARDS.length)]!);
}
