// The garden before a house as it was seen (looks.ts `garden`, town-kit's looks-garden.ts): what runs along the street and the plot's
// sides, what is paved and from where to where, and what stands there. plan.ts makes nothing up in front of such a house. Pure, tested.
import { layDeck, onDeck, type GardenDeck } from './deck.ts';
import type { Front } from '../../../../../packages/town-kit/src/front-frame.ts';
import type { Boundary, Edging, Gate, GenBuilding, Paving, Plant, PlantKind, SeenGarden, Stretch, XZ } from '@elmhood/town-kit';
import { halfThick, type StreetSides } from '../../../../../packages/protocol/src/barriersOff.ts';
import { isBeside } from '../../../../../packages/town-kit/src/garden-buildings.ts';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import { segDist, segsCross } from '../../../../../packages/protocol/src/segment.ts';
import type { Site } from '../site.ts';
import { openFences } from './wayIn.ts';
import type { GardenFence, GardenGate, Strip, Thing, ThingKind } from './plan.ts';
import { cellarDrive, type CellarDoor, type CellarDrive } from '../ground/cellarDrive.ts';
import { inSunk, onSunk } from '../../../../../packages/protocol/src/sunk.ts';

type Sides = ReturnType<StreetSides['near']>;
/** The street's edge before the plot: how far out it lies at each step along the front. */
export type Frontage = { a0: number; a1: number; out(a: number): number };
const STEP = 0.5, FAR = 26;
/** Asphalt that is no road: a street's turning circle, a car park. */
const ASPHALT = /^(parking|bus_station)$/;

/** Where the street runs before the house, as far to its sides as the plot goes; undefined where there is none. `open`: what stands on the plot before it and doesn't end it: its own carport or garage, which the drive leads to. */
export function frontage(f: Front, near: Site, sides: Sides, ring: readonly XZ[], open: readonly GenBuilding[] = []): Frontage | undefined {
    const at = new Map<number, number>();
    const look = (k: number) => {
        const [x, z] = f.at(k * STEP, 0.4);
        if (!inRing(ring, x, z)) return false;
        // (beside the house: over into the side street, or its pavement, at a corner)
        if ((k * STEP < 0 || k * STEP > f.wide) && (near.onRoad(x, z, 0) || sides.into(x, z, 0.2))) return false;
        for (let o = 0.4; o < FAR; o += 0.2) {
            const [px, pz] = f.at(k * STEP, o);
            if (near.inHouse(px, pz) && !open.some((c) => inRing(c.footprint, px, pz))) return false;
            if (near.onRoad(px, pz, 0) || near.onArea(px, pz, ASPHALT)) { at.set(k, o); return true; }
        }
        return false;
    };
    // from the middle outwards: a house beside a turning circle may see the asphalt from one end only, or from just past its corner
    const half = Math.round(f.wide / 2 / STEP), mid = Array.from({ length: 2 * (half + 4 / STEP) + 1 }, (_, i) => half + (i % 2 ? -1 : 1) * Math.ceil(i / 2)).find(look);
    if (mid === undefined) return undefined;
    let lo = mid, hi = mid;
    while (look(lo - 1)) lo--;
    while (look(hi + 1)) hi++;
    return { a0: lo * STEP, a1: hi * STEP, out: (a) => { const u = Math.min(hi, Math.max(lo, a / STEP)), i = Math.min(hi - 1, Math.floor(u)); return hi === lo ? at.get(lo)! : at.get(i)! + (at.get(i + 1)! - at.get(i)!) * (u - i); } };
}

export type Laid = { it: Stretch; a0: number; a1: number };
/** The stretches laid along the frontage: fitted to it, but the drive as wide as it was seen and before the garage door (`gate`), if there is one. `least`: right before it, and at least so wide. */
export function layStretches(list: readonly Stretch[], a0: number, a1: number, gate?: number, least?: number): Laid[] {
    const sum = (l: readonly Stretch[]) => l.reduce((s, x) => s + x.m, 0), k = (a1 - a0) / (sum(list) || 1);
    const drives = list.map((_, i) => i).filter((i) => 'drive' in list[i]!);
    const plain = (l: readonly Stretch[], from: number, q: number) => { let a = from; return l.map((it): Laid => ({ it, a0: a, a1: a += it.m * q })); };
    const all = plain(list, a0, k);
    if (gate === undefined || !drives.length) return all;
    // the drive nearest the door, moved no more than it takes to lie before it
    const mid = (i: number) => (all[i]!.a0 + all[i]!.a1) / 2, i = drives.sort((p, q) => Math.abs(mid(p) - gate) - Math.abs(mid(q) - gate))[0]!;
    const half = Math.min(Math.max(list[i]!.m, least ?? 0), a1 - a0) / 2, room = least !== undefined ? 0 : Math.max(0, half - 1.4), c = Math.min(a1 - half, Math.max(a0 + half, Math.min(gate + room, Math.max(gate - room, mid(i)))));
    const before = list.slice(0, i), after = list.slice(i + 1);
    return [...plain(before, a0, Math.max(0, c - half - a0) / (sum(before) || 1)), { it: list[i]!, a0: c - half, a1: c + half }, ...plain(after, c + half, Math.max(0, a1 - c - half) / (sum(after) || 1))];
}

/** How tall the trees' models are where their scale is 1 (nature/species.ts), and what they are asked for by (nature/placement.ts). */
const TREES: Partial<Record<PlantKind, { hint: string; tall: number }>> = {
    fruit: { hint: 'o', tall: 11.5 }, leafy: { hint: 'tb', tall: 11.5 }, birch: { hint: 'b', tall: 14 }, spruce: { hint: 's', tall: 17 }, pine: { hint: 'n', tall: 17 },
};
/** How tall the garden's own models are at size 1 (models.ts), and what they are when nobody said. */
const HIGH: Partial<Record<ThingKind, number>> = { bush: 0.95, thuja: 1, stone: 1, flowers: 0.3, flagpole: 8 };

/** A thing `high` metres tall. */
export function plant(kind: PlantKind, p: XZ, yaw: number, v: number, high?: number): Thing {
    const tree = TREES[kind];
    if (tree) return { kind: 'tree', x: p[0], z: p[1], yaw, s: (high ?? 6) / tree.tall, v, hint: tree.hint };
    const k = kind as ThingKind;
    return { kind: k, x: p[0], z: p[1], yaw, s: high === undefined ? k === 'thuja' ? 4 : 1 : high / (HIGH[k] ?? high), v };
}

/** The barrier a stretch or a side is; null when it is none that is drawn as one. */
export const barrier = (s: Boundary | Edging | Stretch): Omit<GardenFence, 'pts' | 'v'> | null =>
    'hedge' in s ? { kind: 'hedge', h: s.hedge } : 'fence' in s ? { kind: 'fence', h: s.fence, colour: s.colour, type: s.iron ? 'iron' : s.mesh ? 'net' : s.rails ? 'rails' : s.boards && 'boards', ...(s.on && { on: s.on }), ...(s.pillars && { pillars: s.pillars }) } : 'wall' in s ? { kind: 'wall', h: s.wall, colour: s.colour } : null;

/** How far apart things in a row stand, for each metre they are high (flowers: whatever they are). */
const GAP = { stone: 1.25, bush: 1 };
/** How far behind the edge a hedge behind stands (m). */
export const behindOf = (s: Edging) => ('stones' in s ? s.stones * 1.2 : 0.35);
/** Stones, bushes or flowers in a row from `a0` to `a1` (m); `at`: where each stands, `k` its own chance. */
export function rowOf(kind: 'stone' | 'bush' | 'flowers', a0: number, a1: number, high: number, at: (a: number, k: number) => XZ, yaw: number, r: (salt: string) => number): Thing[] {
    const n = Math.max(1, Math.round((a1 - a0) / (kind === 'flowers' ? 1.3 : GAP[kind] * high)));
    return Array.from({ length: n }, (_, i) => { const a = a0 + ((a1 - a0) * (i + 0.5)) / n, k = r(`${kind}${a.toFixed(1)}`); return plant(kind, at(a, k), yaw + (kind === 'stone' ? 6 * k : 0), k, (kind === 'flowers' ? Math.min(high, 0.36) : high) * (0.8 + 0.35 * k)); });
}

/** So wide is each lane of a paved forecourt at most: a wide strip in one doesn't follow the ground (m). */
const LANE = 2.6;
/** The street has the paving under its edge (ground/layers.ts cuts it away there). */
const UNDER = 0.4;

export type SeenPlan = { fences: GardenFence[]; strips: Strip[]; things: Thing[]; gates: GardenGate[]; decks: GardenDeck[]; /** the drive down to the garage in its cellar */ down?: CellarDrive; /** the whole street side is hedge, fence and the like: no way goes out there that nobody saw */ shut?: boolean };

/** A carport beside the house, a building of the map's, or a garage said with the garden (town-kit's garden-buildings.ts), in the house's frame: from where to where along
 *  the front, and its back and its front; `shut`: a drive ends before it. */
type Port = { id: string; a0: number; a1: number; o0: number; o1: number; shut: boolean; /** before its door or its middle, along the front */ mid: number; /** its gate is in a side wall: a drive goes by that wall, in as far as this */ by?: number };
/** How far beside such a wall the middle of the way in lies. */
const BY = 1.6;
/** The openings one drives in through. */
const DRIVEN = /^(garage|gate|open)$/;
/** Where along the front one drives into it: its door, or the open part, where that was seen in its front. */
function doorIn(p: GenBuilding, a0: number, a1: number): number {
    const at = p.openings?.front?.find((o) => DRIVEN.test(o.kind ?? ''))?.at;
    return at === undefined || !isBeside(p.id) ? (a0 + a1) / 2 : at < 0 ? a1 + at : a0 + at;
}
/** A garage said with the garden whose gate is in a side wall: where along the front one drives in by it, and how far in the gate reaches. */
function sideGate(p: GenBuilding, f: Front, a0: number, a1: number, o0: number, o1: number): { mid: number; by: number } | undefined {
    if (p.front === undefined || p.kind === 'carport' || !isBeside(p.id)) return undefined;
    const t = (p.front * Math.PI) / 180, [x0, z0] = f.at(0, 0), [x1, z1] = f.at(1, 0), right = (x1 - x0) * Math.sin(t) - (z1 - z0) * Math.cos(t);
    if (Math.abs(right) < 0.7) return undefined;
    // (`at` runs from the wall's left corner as one looks at it: from the street on a right side, towards it on a left one)
    const g = p.openings?.front?.find((o) => DRIVEN.test(o.kind ?? '')), at = g ? (g.at < 0 ? o1 - o0 + g.at : g.at) : (o1 - o0) / 2, half = (g?.w ?? o1 - o0) / 2;
    return { mid: right > 0 ? a1 + BY : a0 - BY, by: Math.max(o0, (right > 0 ? o1 - at : o0 + at) - half) };
}
const leads = (o: GenBuilding) => o.kind === 'carport' || (o.kind === 'garage' && isBeside(o.id));
/** The one of `ports` nearest the house that stands before or beside it, short of the street. */
function portOf(f: Front, ports: readonly GenBuilding[], way: Frontage | undefined): Port | undefined {
    const all = way ? ports.map((p): Port => { const as = p.footprint.map(f.a), os = p.footprint.map(f.o); const a0 = Math.min(...as), a1 = Math.max(...as), o0 = Math.min(...os), o1 = Math.max(...os); return { id: p.id, a0, a1, o0, o1, shut: p.kind !== 'carport', mid: doorIn(p, a0, a1), ...sideGate(p, f, a0, a1, o0, o1) }; }) : [];
    const mid = (p: Port) => (p.a0 + p.a1) / 2, off = (p: Port) => Math.max(0, -mid(p), mid(p) - f.wide);
    return all.filter((p) => p.o0 > -16 && p.o1 < way!.out(mid(p))).sort((p, q) => off(p) - off(q))[0];
}

/** A garage door in the cellar, the house's other doors, and how high the lawn lies. */
export type Cellar = { door: CellarDoor; doors: readonly XZ[]; ground: (x: number, z: number) => number };
/** A walk goes by the wall of such a drive so far from it (m). */
const BESIDE = 1;

/** Lays out what `b.garden` says. `door`: the front door; `gate`: the middle before the garage's; `ring`: the plot, not cut at the street;
 *  `own`: the carports on it that stand by themselves, and the garages a line says were seen. */
export function planSeen(b: GenBuilding, f: Front, door: { x: number; z: number; nx: number; nz: number }, gate: XZ | undefined, near: Site, sides: Sides, ring: readonly XZ[], r: (salt: string) => number, own: readonly GenBuilding[] = [], cellar?: Cellar): SeenPlan {
    const seen = b.garden!, out: SeenPlan = { fences: [], strips: [], things: [], gates: [], decks: [] }, yaw = Math.atan2(f.nx, f.nz), long = (seen.street ?? []).reduce((sum, x) => sum + x.m, 0);
    // (a line's stretches are metres: it was laid out as far as the garage or carport beside the house, or past it)
    // (a carport out before its front, as at a terrace, never ends the street's side; what stands beside it, maybe before a wing set back, only where the line goes as far)
    const mids = own.map((o) => ({ o, p: [o.obb.cx, o.obb.cz] as XZ })).map(({ o, p }) => ({ o, beside: f.a(p) < 1 || f.a(p) > f.wide - 1, before: leads(o) && f.o(p) > 0 }));
    const before = mids.filter((m) => m.before && (!m.beside || isBeside(m.o.id))).map((m) => m.o), flank = mids.filter((m) => m.beside).map((m) => m.o);
    const ways = [frontage(f, near, sides, ring, before), flank.length ? frontage(f, near, sides, ring, [...before, ...flank]) : undefined].filter((w) => w !== undefined), off = (w: Frontage) => Math.abs(w.a1 - w.a0 - long);
    const way = ways.length > 1 && off(ways[1]!) < off(ways[0]!) ? ways[1] : ways[0], port = portOf(f, own.filter(leads), way);
    const strip = (p: XZ, q: XZ, w: number, kind: Strip['kind'], paving?: Paving) => { if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.3) out.strips.push({ a: p, b: q, w, kind, v: paving ? 0 : r('path'), ...(paving && { paving }), laid: true }); };
    /** So far in from the street's edge at `a`, and farther where its pavement is in the way of something `r` deep each way. */
    const clear = (a: number, back: number, r: number): number => { while (back < 4 && sides.into(...f.at(a, way!.out(a) - back), r)) back += 0.2; return back; };
    const behind = (a: number, back: number, r: number): XZ => f.at(a, way!.out(a) - clear(a, back, r));
    const row = (kind: 'stone' | 'bush' | 'flowers', a0: number, a1: number, high: number, back: number) => out.things.push(...rowOf(kind, a0, a1, high, (a, k) => behind(a, back + 0.15 * k, high / 2), yaw, r));
    // a door in a side wall: one goes a step out of it, then along the house
    const beside = door.nx * f.nx + door.nz * f.nz < 0.7, step: XZ = beside ? [door.x + door.nx * 1.2, door.z + door.nz * 1.2] : [door.x, door.z];
    const dA = f.a(step), dO = f.o(step), lanes: { a: number; o0: number; o1: number }[] = [], gaps: { a0: number; a1: number }[] = [];
    /** From the door to the street at `a`: straight out, or along the house and then out. */
    const pathTo = (a: number, w: number, paving?: Paving) => {
        const from = f.at(a, way!.out(a) + UNDER);
        if (beside) strip([door.x, door.z], step, w, 'path', paving);
        if (Math.abs(a - dA) < 0.8) strip(f.at(dA, dO), from, w, 'path', paving);
        else { const o = Math.min(way!.out(a) - 0.8, beside ? 1.2 : dO + 1.2); strip(f.at(dA, dO), f.at(dA, o), w, 'path', paving); strip(f.at(dA, o), f.at(a, o), w, 'path', paving); strip(f.at(a, o), from, w, 'path', paving); }
    };
    /** The drive from a garage in a side wall straight out to the street on that side; nothing where a house is before it is there. (The plots are only guessed
     *  half way to the neighbours: a drive somebody saw goes over that line.) */
    const driveAside = ({ on, drive, m }: NonNullable<SeenGarden['aside']>) => {
        const k = on === 'right' ? 1 : -1, [o, p] = [f.at(0, 0), f.at(k, 0)], to: XZ = [p[0] - o[0], p[1] - o[1]];
        if (!gate || (k > 0 ? f.a(gate) < f.wide - 1 : f.a(gate) > 1)) return;
        const mine = (x: number, z: number) => !near.inHouse(x, z) && !near.onRoad(x, z, 0) && !sides.into(x, z, 0);
        const down = cellar && !out.down ? cellarDrive(cellar.door, to, drive, m, cellar.doors, mine, cellar.ground) : undefined, from = down?.b ?? gate;
        let far = 0;
        const at = (d: number): XZ => [from[0] + to[0] * d, from[1] + to[1] * d];
        while (far < 24 && !near.onRoad(...at(far), 0)) { if (near.inHouse(...at(far + 0.2))) return; far += 0.2; }
        if (far >= 24) return;
        if (down) { out.down = down; out.strips.push({ a: down.a, b: down.b, w: down.w + 0.4, kind: 'drive', v: 0, paving: drive, laid: true, down: true }); }
        const way: Strip = { a: from, b: at(far + UNDER), w: down?.w ?? m, kind: 'drive', v: 0, paving: drive, laid: true, aside: true };
        out.strips.push(way);
    };
    /** A gate's leaves from a0 to a1, swung in from the line a fence stands in and left ajar: square to it one would hardly see it from the street. A drive's stand wider open. */
    const gateAt = (a0: number, a1: number, g: Gate, drive: boolean) => {
        const n = g.leaves ?? (drive ? 2 : 1), wide = Math.min(drive ? 2.6 : 1.4, (a1 - a0) / n - 0.06);
        for (const [a, on, s] of [[a0 + 0.05, true, 1], [a1 - 0.05, n > 1, -1]] as const) {
            const o = way!.out(a) - clear(a, 0.35, 0.1), p = f.at(a, o), t = drive ? 1.36 : n > 1 ? 1.25 : 1.05, q = f.at(a + s * wide * Math.cos(t), o - wide * Math.sin(t));
            if (on && !near.inHouse(...q)) out.gates.push({ h: g.h, ...(g.colour && { colour: g.colour }), ...(g.iron && { iron: g.iron }), pts: [p, q] });
        }
    };
    /** Its stretches as they come. The drive goes before the garage; or, as wide as it came, before the carport where it would miss half of it; one out before the front has nothing but its drive between it and the street. */
    const mid = port?.mid, [p0, p1] = !port ? [0, 0] : port.by === undefined ? [port.a0, port.a1] : [port.mid - LANE / 2, port.mid + LANE / 2], ahead = port && !gate && before.some((o) => o.id === port.id);
    const come = way ? layStretches(seen.street ?? [], way.a0, way.a1, ahead ? mid : gate && f.a(gate), ahead && !port.shut ? port.a1 - port.a0 : undefined) : [];
    const misses = !gate && mid !== undefined && !come.some(({ it, a0, a1 }) => 'drive' in it && Math.min(a1, p1) - Math.max(a0, p0) > Math.min(a1 - a0, p1 - p0) / 2);
    if (way) for (const { it, a0, a1 } of misses ? layStretches(come.map(({ it, a0, a1 }) => ({ ...it, m: a1 - a0 })), way.a0, way.a1, mid) : come) {
        if (a1 - a0 < 0.3) continue;
        const line = barrier(it);
        /** A hedge, fence or wall along it, `o` metres in from where the street's edge lets it stand. */
        const along = (line: NonNullable<ReturnType<typeof barrier>>, o: number) => {
            const thick = halfThick(line), n = Math.max(1, Math.ceil((a1 - a0) / 3));
            // off the street, and behind its pavement where it has one; what stands behind another thing is as far behind it there
            const at = (a: number) => f.at(a, way.out(a) - clear(a, thick + 0.25, thick) - o);
            // (where the edge runs steeply out, round a turning circle, a piece as wide would cut across it: shorter ones follow it)
            const lay = (p0: number, p1: number): void => {
                const p = at(p0), q = at(p1), mid = (p0 + p1) / 2;
                if (p1 - p0 > STEP && Math.hypot(p[0] - q[0], p[1] - q[1]) > 3.5) { lay(p0, mid); lay(mid, p1); } else out.fences.push({ ...line, laid: true, v: r('fv'), pts: [p, q] });
            };
            for (let i = 0; i < n; i++) lay(a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n);
        };
        if (line) along(line, 0);
        if ('behind' in it && it.behind) along({ kind: 'hedge', h: it.behind }, behindOf(it));
        if (line) continue;
        if ('stones' in it) row('stone', a0, a1, it.stones, it.stones * 0.6);
        else if ('shrubs' in it) row('bush', a0, a1, it.shrubs, it.shrubs * 0.6);
        else if ('bed' in it) row('flowers', a0, a1, it.bed, 0.45);
        else if ('drive' in it && cellar && !out.down && (out.down = cellarDrive(cellar.door, [f.nx, f.nz], it.drive, a1 - a0, cellar.doors, (x, z) => f.o([x, z]) < way.out(f.a([x, z])) && !near.inHouse(x, z) && !near.onRoad(x, z, 0) && !sides.into(x, z, 0), cellar.ground))) {
            // down to the cellar, and over the pavement as any; one walks to the house beside it
            const d = out.down, l = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]), end = onSunk(d, l + Math.max(0, way.out(f.a(d.b)) - f.o(d.b)) + UNDER, 0), c = f.a(d.a), a = c + (dA < c ? -1 : 1) * (d.w / 2 + BESIDE);
            out.strips.push({ a: d.a, b: d.b, w: d.w + 0.4, kind: 'drive', v: 0, paving: it.drive, laid: true, down: true });
            strip(d.b, end, d.w, 'drive', it.drive);
            lanes.push({ a, o0: way.out(a), o1: way.out(a) });
        } else if ('drive' in it) {
            const n = Math.ceil((a1 - a0) / LANE), w = (a1 - a0) / n;
            for (let i = 0; i < n; i++) {
                const a = a0 + w * (i + 0.5), top = way.out(a);
                let o = top;
                const last = it.deep !== undefined ? top - it.deep : -Infinity, inside = () => near.inHouse(...f.at(a, o - 0.2), port?.id);
                // (in under the carport, as far as its back)
                const under = port && a > port.a0 && a < port.a1 && (it.deep === undefined || last < port.o1) ? port.shut ? port.o1 : port.o0 : port?.by !== undefined && it.deep === undefined && a > p0 - LANE && a < p1 + LANE ? port.by : undefined;
                while (o > (under ?? Math.max(last, -40)) && !inside()) o -= 0.2;
                // (a lane that goes by the house stops beside its front, or at the door in that side; what stands behind the plot is a neighbour's)
                if (it.deep === undefined && under === undefined && (o <= -39 || !inRing(ring, ...f.at(a, o)))) o = Math.min(top - 1, beside && a < 0 === dA < 0 && (a < 0 || a > f.wide) ? dO - 1 : -1);
                lanes.push({ a, o0: o, o1: top });
                strip(f.at(a, o), f.at(a, top + UNDER), w + 0.2, 'drive', it.drive);
            }
            // (and no lawn under what of the carport the drive is too narrow for)
            if (port && port.by === undefined && a1 > port.a0 && a0 < port.a1) for (const k of [0.25, 0.75]) {
                const a = port.a0 + (port.a1 - port.a0) * k, o = port.o1 + 0.3;
                if (!port.shut) strip(f.at(a, port.o0), f.at(a, o), (port.a1 - port.a0) / 2 + 0.1, 'drive', it.drive);
                if (a < a0 || a > a1) strip(f.at(a, o), f.at(a < a0 ? a0 + 0.5 : a1 - 0.5, o), 1, 'drive', it.drive);   // (beside the drive: on to it)
            }
        } else if ('path' in it) {
            pathTo((a0 + a1) / 2, Math.min(1.6, Math.max(1, Math.min(it.m, a1 - a0))), it.path);
        } else if ('open' in it) gaps.push({ a0, a1 });
        if ('gate' in it && it.gate) gateAt(a0, a1, it.gate, 'drive' in it);
    }
    if (seen.aside) driveAside(seen.aside);
    const screens = (seen.screens ?? []).map((s) => ({ line: barrier('fence' in s && !s.rails && !s.iron && !s.mesh ? { ...s, boards: true } : s), pts: [f.at(...s.from), f.at(...s.to)] as [XZ, XZ] }));
    for (const d of seen.decks ?? []) { const deck = layDeck(d, f, near, screens.map((s) => s.pts)); if (deck) out.decks.push(deck); }
    // (round a bend of the street it would cut across it, and where a house stands out to the street go through that)
    out.fences = openFences(out.fences, (p) => near.inHouse(...p) || near.onRoad(...p, 0, false), 2);
    for (const { line, pts } of screens) if (line && Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]) > 0.3) {
        const on = out.decks.find((d) => pts.every((p) => onDeck(d, p, 0.1)));
        out.fences.push({ ...line, laid: true, v: r('fv'), pts, ...(on && { y: on.y }) });
    }
    // (a path that comes askew to the street takes a little of the fence beside it, and the stones or bushes of a row it goes through)
    const askew = out.strips.filter((s) => s.kind === 'path');
    if (askew.length) out.fences = openFences(out.fences, (p) => askew.some((s) => segDist(...p, s.a, s.b) < s.w / 2 - 0.1), 2);
    out.things = out.things.filter((x) => !askew.some((s) => segDist(x.x, x.z, s.a, s.b) < s.w / 2));
    // nobody said how one gets to the door: by the drive, or where the street side is open
    const led = out.strips.some((s) => s.kind === 'path'), gap = gaps.filter((g) => g.a1 - g.a0 > 1.2).map((g) => Math.min(g.a1 - 0.6, Math.max(g.a0 + 0.6, dA))).sort((p, q) => Math.abs(p - dA) - Math.abs(q - dA))[0];
    if (!led && !seen.walk && gap !== undefined && !(lanes.length && Math.abs(gap - dA) > 3)) pathTo(gap, 1.2);
    else if (!led && !lanes.length && way && seen.street?.length) out.shut = true;
    // a walk along the house from the door to the drive
    if ((seen.walk || !out.strips.some((s) => s.kind === 'path')) && lanes.length) {
        const lane = lanes.reduce((p, q) => Math.abs(q.a - dA) < Math.abs(p.a - dA) ? q : p);
        // (as near the door as what stands out between it and the drive lets it: another part of the house, most often)
        let o = Math.min(dO + 0.9, 0.9);
        const n = Math.ceil(Math.abs(lane.a - dA) / 0.5), hits = () => Array.from({ length: n + 1 }, (_, i) => dA + ((lane.a - dA) * i) / Math.max(1, n)).some((a) => [-0.6, 0, 0.6].some((k) => near.inHouse(...f.at(a, o + k))));
        while (o < Math.max(dO + 0.9, 0.9) && hits()) o = Math.min(Math.max(dO + 0.9, 0.9), o + 0.3);
        strip(f.at(dA, dO), f.at(dA, o), 1.3, 'path', seen.walk);
        strip(f.at(dA, o), f.at(lane.a, o), 1.3, 'path', seen.walk);
        // (a drive that ends before the house)
        if (lane.o0 > o) strip(f.at(lane.a, o), f.at(lane.a, lane.o0 + 0.3), 1.3, 'path', seen.walk);
    }
    // (what nobody saw doesn't go through the house either, nor through the fence or the bushes somebody did see where the house stands by the street: a door there has its step)
    const stand = (seen.plants ?? []).filter(([, , kind]) => kind !== 'flowers').map(([a, o]) => f.at(a, o)), through = (s: Strip) => Array.from({ length: 9 }, (_, i): XZ => [s.a[0] + ((s.b[0] - s.a[0]) * i) / 8, s.a[1] + ((s.b[1] - s.a[1]) * i) / 8])
        .some((p, i) => (i > 1 && i < 7 && near.inHouse(...p)) || out.fences.some((q) => segDist(...p, q.pts[0], q.pts[1]) < s.w / 2 - 0.15)) || stand.some((p) => segDist(...p, s.a, s.b) < s.w / 2 + 0.2);
    if (!led && !seen.walk && out.strips.some((s) => s.kind === 'path' && through(s))) { out.strips = out.strips.filter((s) => s.kind !== 'path'); out.shut = true; }
    // (nor does a path go through a drive down to the cellar: from a door over it one comes down by its steps)
    const d = out.down, len = d ? Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]) : 0;
    if (d) out.strips = out.strips.filter((s) => s.kind !== 'path' || !Array.from({ length: 17 }, (_, i) => inSunk(d, s.a[0] + ((s.b[0] - s.a[0]) * i) / 16, s.a[1] + ((s.b[1] - s.a[1]) * i) / 16)).some((q) => q.s > 0 && q.s < len && Math.abs(q.t) < d.w / 2 + s.w / 2 - 0.1));
    /** The two places beside the way that `p` stands in, `room` clear of it, the nearer first; undefined where it is in none. */
    const inWay = (p: XZ, room: number): XZ[] | undefined => {
        for (const s of out.strips) if (segDist(...p, s.a, s.b) < s.w / 2 + room) {
            const l = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), n: XZ = [-(s.b[1] - s.a[1]) / l, (s.b[0] - s.a[0]) / l], d = (p[0] - s.a[0]) * n[0] + (p[1] - s.a[1]) * n[1], to = s.w / 2 + room + 0.05;
            return [d < 0 ? -1 : 1, d < 0 ? 1 : -1].map((k): XZ => [p[0] + n[0] * (k * to - d), p[1] + n[1] * (k * to - d)]);
        }
        return undefined;
    };
    for (const [i, [a, o, kind, high]] of (seen.plants ?? ([] as readonly Plant[])).entries()) {
        // (how far out is by eye: what would stand on the pavement, the side street's too, stands just behind it)
        let p = f.at(a, o);
        for (let k = 0, on = sides.into(...p, 0.4); on && k < 3; k++, on = sides.into(...p, 0.4)) p = on.out;
        const room = kind === 'shed' ? 1.6 : kind in TREES ? 0.5 : 0.2 + (high ?? 1) * 0.25;
        // (nor in the drive or the path: beside it, on the side with room)
        for (let k = 0, w = inWay(p, room); w && k < 3; k++, w = inWay(p, room)) p = w.find((q) => !near.inHouse(...q) && !sides.into(...q, Math.max(0.4, room)) && !inWay(q, room)) ?? w[0]!;
        // (a bush stands behind the fence or wall it was seen behind, not in it, as far as there is room before the house and its path)
        const wide = kind === 'bush' ? ((high ?? HIGH.bush!) / HIGH.bush!) * 0.7 : 0, inFence = () => out.fences.some((q) => q.kind !== 'hedge' && segDist(...p, q.pts[0], q.pts[1]) < wide);
        for (let k = 0; k < 15 && wide && inFence(); k++) {
            const q: XZ = [p[0] - f.nx * 0.2, p[1] - f.nz * 0.2];
            if (near.inHouse(q[0] - f.nx * wide * 0.6, q[1] - f.nz * wide * 0.6) || inWay(q, room)) break;
            p = q;
        }
        // (where there is no room for it there, by a house near the street, it is a smaller one, never one out on the pavement; and none where not even that has room)
        let tall = high;
        const beyond = (q: XZ) => out.fences.some((o) => o.kind !== 'hedge' && segsCross([b.obb.cx, b.obb.cz], q, o.pts[0], o.pts[1]));
        if (wide && beyond(p)) {
            const from = p, fits = [0.75, 0.55, 0.4].flatMap((k) => Array.from({ length: 30 }, (_, j) => ({ k, q: [from[0] - f.nx * 0.1 * j, from[1] - f.nz * 0.1 * j] as XZ })))
                .find(({ k, q }) => !beyond(q) && !out.fences.some((o) => segDist(...q, o.pts[0], o.pts[1]) < wide * k) && !near.inHouse(q[0] - f.nx * wide * k * 0.6, q[1] - f.nz * wide * k * 0.6) && !inWay(q, 0.2));
            if (!fits) continue;
            p = fits.q; tall = (high ?? HIGH.bush!) * fits.k;
        }
        // (a tree seen in the garden just out through its fence: its trunk stands inside, as far as there is room before the house)
        else if (kind in TREES && beyond(p)) {
            const from = p, inside = Array.from({ length: 30 }, (_, j): XZ => [from[0] - f.nx * 0.1 * j, from[1] - f.nz * 0.1 * j]).find((q) => !beyond(q) && !out.fences.some((o) => segDist(...q, o.pts[0], o.pts[1]) < 0.4) && !near.inHouse(q[0] - f.nx * 0.8, q[1] - f.nz * 0.8) && !inWay(q, 0.3));
            if (inside) p = inside;
        }
        if (!near.inHouse(...p) && !near.onRoad(...p, 0.1)) out.things.push(plant(kind, p, yaw, r(`plant${i}`), tall));
    }
    return out;
}

/** The said fence along a plot's side: `edge` from corner to corner, led on to the street where it was cut at its verge. */
export function sideFence(s: Boundary | Edging | undefined, v: number): Omit<GardenFence, 'pts'> | null {
    const line = s && barrier(s);
    return line ? { ...line, v } : null;
}
