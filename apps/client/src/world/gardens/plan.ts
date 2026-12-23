// The garden round each generated house: where its plot ends, the hedge or fence along it, the
// gate, the path and the drive, and the things that stand in it. OpenStreetMap has no plots, so a
// plot is what lies nearest the house: a box round it, cut off half way to the neighbours, at the
// streets and at the railway; its path and drive go on to the street (ways.ts). All from the house's id, so everybody sees the same gardens. Pure, tested.
import { MeshBuilder, doorRamp, cellarGate, mainGate, placeOpenings, buildingFacade, stepsFoot, carportAt, chance, frontDoor, garageAt, isHouse, houseLook, onFrontSteps, ringArea, wallsOf, type Fence, type Gate, type GenBuilding, type GenTile, type Paving, type Wall, type WallFacade, type XZ } from '@elmhood/town-kit';
import { distToLine } from '../nature/clearings.ts';
import { siteOf, TRACK_CLEAR, type Site } from '../site.ts';
import { waysOut, type Beyond } from './ways.ts';
import { comingIn, goesOn, type DoorPaths, type Edges } from './overEdges.ts';
import { garageDrives } from './garageDrives.ts';
import { cornersOf } from './models.ts';
import { sampleGrid } from '../terrain.ts';
import { openFences, wayIn } from './wayIn.ts';
import { clearDoors, doorPath } from './doorPath.ts';
import { onDeck, type GardenDeck } from './deck.ts';
import { frontOf, towards } from '../../../../../packages/town-kit/src/front-frame.ts';
import { behindOf, plant, planSeen, rowOf, sideFence, type Cellar } from './seen.ts';
import type { CellarDrive } from '../ground/cellarDrive.ts';
import { frontPlants, reach } from './front.ts';
import { DRIVE } from '../ground/carriageway.ts';
import { halfThick, StreetSides } from '../../../../../packages/protocol/src/barriersOff.ts';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import { nearestOnSeg, segDist } from '../../../../../packages/protocol/src/segment.ts';

export type ThingKind = 'shed' | 'playhouse' | 'trampoline' | 'swing' | 'table' | 'greenhouse' | 'grill' | 'sandbox'
    | 'dryer' | 'woodpile' | 'bush' | 'flowers' | 'beds' | 'bins' | 'mailbox' | 'mailboxes' | 'thuja' | 'stone' | 'flagpole' | 'car' | 'tree';

/** `yaw`: the way its front (+z) faces; `s`: size; `v`: 0..1, its colour. */
export type Thing = { kind: ThingKind; x: number; z: number; yaw: number; s: number; v: number; /** a tree's kind (nature/placement.ts), a fruit tree unless said */ hint?: string };
export type GardenFence = { kind: 'hedge' | 'fence' | 'wall'; h: number; v: number; pts: XZ[]; colour?: string; type?: string; /** what a fence stands on, and what it stands between (looks-garden.ts) */ on?: Fence['on']; pillars?: string; /** its openings are where they were seen (seen.ts) */ laid?: boolean; /** it stands on a deck, so high above sea level */ y?: number };
/** A gate's leaf, standing open: from its hinge to its free end. */
export type GardenGate = Omit<Gate, 'leaves'> & { pts: [XZ, XZ] };
/** A strip of paving from a to b. */
export type Strip = { a: XZ; b: XZ; w: number; kind: 'path' | 'drive'; v: number; /** what it is laid with, as seen; else `v` decides */ paving?: Paving; /** to the street at the house's side (looks-garden.ts) */ aside?: true; /** it goes all the way to the street already (seen.ts) */ laid?: boolean; /** it ends at the tile's edge, and its street lies farther on in the next one (ways.ts) */ open?: boolean; /** at this end it goes on in the next tile (overEdges.ts) */ over?: 'a' | 'b'; /** it wears out into the grass at its `b` */ worn?: boolean; /** it goes on from its `b` in the next tile */ on?: boolean; /** it goes down to a cellar: ground/cellarDrive.ts draws it */ down?: boolean; /** by its end stands the mailbox of the garden it comes from, in the next tile (its colour, 0..1) */ mail?: number };
export type Garden = { id: string; plot: XZ[]; fences: GardenFence[]; strips: Strip[]; things: Thing[]; /** its wooden decks (deck.ts) */ decks?: GardenDeck[]; /** the leaves of its gates (looks-garden.ts) */ gates?: GardenGate[]; /** the drive down to the garage in its cellar (ground/cellarDrive.ts) */ down?: CellarDrive; /** its house's doors and garage doors, right before each, and half how wide it is */ doors?: { x: number; z: number; r: number; /** out of the front door */ nx?: number; nz?: number; /** the way its steps go down along the wall */ along?: XZ }[];
    /** of a seen garden's part in another tile than its house (its `id` is ''): the house, which other plots end half way to */ house?: Outline };

/** What stands along an edge of the plot: a `line`, or a `row` of things so `high`, half as wide as `thick`, `o` metres in. */
type Along = { thick: number; o: number; line?: Omit<GardenFence, 'pts'>; row?: 'stone' | 'bush'; high?: number };

/** The ground under a thing lies no farther than this from its foot (m). */
const LEVEL = 0.3;

type Line = { x: number; z: number; nx: number; nz: number; tag: string };

/** Cuts a convex ring by a line: what lies on the side its normal points to. `tags[i]`: what edge i (from corner i) lies along. */
export function cut(ring: XZ[], tags: string[], l: Line): { ring: XZ[]; tags: string[] } {
    const side = (p: XZ) => (p[0] - l.x) * l.nx + (p[1] - l.z) * l.nz;
    const out: XZ[] = [], t: string[] = [];
    for (let i = 0; i < ring.length; i++) {
        const p = ring[i], q = ring[(i + 1) % ring.length], a = side(p), b = side(q);
        if (a >= 0) { out.push(p); t.push(tags[i]); }
        if (a >= 0 !== b >= 0) {
            const k = a / (a - b);
            out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]);
            t.push(a >= 0 ? l.tag : tags[i]);
        }
    }
    return { ring: out, tags: t };
}

/** What says where a building stands. */
type Outline = Pick<GenBuilding, 'id' | 'footprint' | 'obb'>;
/** The line half way between two buildings, its normal towards `a` (the same line from either). */
export function between(a: Outline, b: Outline): Line {
    const dx = a.obb.cx - b.obb.cx, dz = a.obb.cz - b.obb.cz, d = Math.hypot(dx, dz) || 1;
    let best = -0.5, line: Line = { x: (a.obb.cx + b.obb.cx) / 2, z: (a.obb.cz + b.obb.cz) / 2, nx: dx / d, nz: dz / d, tag: b.id };
    for (const o of a.id < b.id ? [a, b] : [b, a]) for (const turn of [0, Math.PI / 2]) {
        const nx = Math.cos(o.obb.angle + turn), nz = Math.sin(o.obb.angle + turn);
        const on = (r: XZ[]) => { const d = r.map((p) => p[0] * nx + p[1] * nz); return [Math.min(...d), Math.max(...d)]; };
        const [a0, a1] = on(a.footprint), [b0, b1] = on(b.footprint);
        for (const [gap, at, s] of [[a0 - b1, (a0 + b1) / 2, 1], [b0 - a1, (a1 + b0) / 2, -1]]) {
            if (gap <= best + 1e-6) continue;
            best = gap;
            line = { x: nx * at, z: nz * at, nx: nx * s, nz: nz * s, tag: b.id };
        }
    }
    return line;
}

/** How far a garden keeps off a building that isn't a house (a shop, an office, a block of flats): its
 *  forecourt, where people come and go, is nobody's garden. */
export const FORECOURT = 10;
/** The buildings that have one: what OpenStreetMap calls them. */
export const WITH_FORECOURT = new Set(['retail', 'commercial', 'supermarket', 'kiosk', 'office', 'apartments', 'hotel']);

/** The cut `l` between the house `b` and its neighbour `o`, moved towards the house when `o` isn't a
 *  house, so the plot stops FORECOURT m off o's wall, or 1 m off the house's own when they stand closer. */
function keepOff(b: GenBuilding, o: GenBuilding, l: Line): Line {
    if (isHouse(o) || !WITH_FORECOURT.has(o.kind ?? '')) return l;
    const side = (p: XZ) => (p[0] - l.x) * l.nx + (p[1] - l.z) * l.nz;   // > 0 towards the house
    const theirs = Math.min(...o.footprint.map((p) => -side(p))), mine = Math.min(...b.footprint.map(side));
    const shift = Math.max(0, Math.min(FORECOURT - theirs, mine - 1));
    return shift > 0 ? { ...l, x: l.x + l.nx * shift, z: l.z + l.nz * shift } : l;
}

const dist = (a: XZ, b: XZ) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** From the middle of a street to where gardens begin: its half, the kerb and the pavement. */
const verge = (r: GenTile['roads'][0]) => r.width / 2 + (r.width < 3 || /path|track|foot|cycle|steps|bridle/.test(r.kind) ? 0.6 : r.kind === 'service' ? 0.7 : 2.2);

/** A fence's distance from a wall. */
const MARGIN: readonly XZ[] = [[0, 0], [0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]];

/** A shed, a garage, a carport: part of somebody's garden. (A large garage only when looks.ts says which way it faces: it was seen by its house.) */
const small = (b: GenBuilding) => !isHouse(b) && b.area < (b.kind === 'garage' && b.front !== undefined ? 110 : 70) && /shed|garage|carport|hut|yes|roof/.test(b.kind);

/** Where the house's own garage or carport opens (looks.ts, villa-parts.ts): the middle before its doors, and how wide the drive to it is. */
function driveway(b: GenBuilding, f: WallFacade, front: { nx: number; nz: number }, site: Site): { at: XZ; w: number; port?: boolean } | null {
    const seen = b.openings && mainGate(placeOpenings(new MeshBuilder(), b));
    if (seen) { const [x, , z] = seen.wall.w.at(seen.a, 0, 0.3); return { at: [x, z], w: Math.max(2.8, seen.o.w + 0.4) }; }
    if (!b.garageDoor && !b.carport) return null;
    const how = site.door(b), walls = new MeshBuilder(), before = (w: Wall, a: number): XZ => { const [x, , z] = w.at(a, 0, 0.3); return [x, z]; };
    const garage = garageAt(walls, b, f, how), port = garage ? undefined : carportAt(b, front, how);
    if (garage) return { at: before(garage.wall.w, garage.a), w: Math.max(2.8, garage.doors.reduce((s, w) => s + w + 0.3, 0)) };
    if (port) return { at: [port.mid[0] + front.nx * (port.d / 2 + 0.3), port.mid[1] + front.nz * (port.d / 2 + 0.3)], w: 2.8, port: true };
    const open = f.open?.[0];
    return open ? { at: before(wallsOf(walls, b)[open.edge]!.w, (open.a0 + open.a1) / 2), w: Math.min(5.2, open.a1 - open.a0) } : null;
}

/** Its garage door in the cellar, for the drive down to it. */
function cellarOf(b: GenBuilding, grid: GenTile['terrain'][0], door: { x: number; z: number }): Cellar | undefined {
    const p = cellarGate(b, grid);
    if (!p) return undefined;
    const others = placeOpenings(new MeshBuilder(), b).filter((q) => q.o.kind === 'door' && q.deep === undefined).map((q): XZ => { const [x, , z] = q.wall.w.at(q.a, 0, 0); return [x, z]; });
    return { door: { wall: p.wall.w, long: p.wall.L, a: p.a, w: p.o.w, foot: b.base + p.y }, doors: [[door.x, door.z], ...others], ground: (x, z) => sampleGrid(grid, x, z) };
}

/** Two fences closer than this along one border are one too many (m). */
const TWO = 1.2;
/** Along a border only one stands: the seen garden's, else the one of the house with the smaller id. */
function oneFence(gardens: readonly Garden[], seen: (g: Garden) => boolean) {
    const all = gardens.flatMap((g) => g.fences.map((f) => { const [a, b] = f.pts, l = dist(a, b) || 1; return { g, f, seen: seen(g), l, ux: (b[0] - a[0]) / l, uz: (b[1] - a[1]) / l, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2 }; }));
    for (const g of gardens) {
        const mine = all.filter((q) => q.g === g);
        g.fences = mine.flatMap((m) => {
            // (one laid out along the street stays as it was seen)
            const by = m.f.laid ? [] : all.filter((o) => o.g !== g && (o.seen === m.seen ? o.g.id < g.id : o.seen) && Math.hypot(o.x - m.x, o.z - m.z) < (o.l + m.l) / 2 + TWO && Math.abs(o.ux * m.ux + o.uz * m.uz) > 0.9);
            return by.length ? openFences([m.f], (p) => by.some((o) => distToLine(p, o.f.pts) < TWO)) : [m.f];
        });
    }
}

export const hasMail = (id: string) => chance(id, 'mail') < 0.85;
/** Where a garden's mailbox stands: beside the last way out of it, as near the street as nobody walks or drives. */
function mailbox(g: Pick<Garden, 'strips' | 'fences' | 'things'> & { plot?: XZ[] }, site: Site, sides: StreetSides, inWay: (p: XZ, r: number) => boolean): Omit<Thing, 'v'> | undefined {
    const s = g.strips[g.strips.length - 1], L = s ? dist(s.a, s.b) : 0;
    // (where it goes on in the next tile the mailbox is by the street there; one that comes to nothing has none)
    if (!s || L < 0.5 || s.on || s.worn) return undefined;
    const ux = (s.b[0] - s.a[0]) / L, uz = (s.b[1] - s.a[1]) / L, near = site.near(s.b[0], s.b[1], L + 3), pavements = sides.near([Math.min(s.a[0], s.b[0]) - 3, Math.min(s.a[1], s.b[1]) - 3, Math.max(s.a[0], s.b[0]) + 3, Math.max(s.a[1], s.b[1]) + 3]);
    // (right beside it, or else a little farther along the street, where steps or a hedge leave no room there)
    for (const more of [0, 0.5, 1, 1.5, 2.1]) for (let d = L - 0.1; d > (more ? -0.5 : 0.6); d -= 0.2) for (const k of [1, -1]) {
        const o = k * (s.w / 2 + 0.4 + more), p: XZ = [s.a[0] + ux * d - uz * o, s.a[1] + uz * d + ux * o];
        if ([[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([a, c]) => !near.inHouse(p[0] + a!, p[1] + c!) && !near.onPaving(p[0] + a!, p[1] + c!) && !pavements.into(p[0] + a!, p[1] + c!, 0)) && !inWay(p, 0.2) && !near.atPoint(...p, 0.4) && (!more || !g.plot || inRing(g.plot, ...p)) && !g.fences.some((f) => distToLine(p, f.pts) < 0.25)
            && !g.things.some((x) => Math.hypot(x.x - p[0], x.z - p[1]) < (x.kind === 'car' ? 2.2 : 0.7))) return { kind: 'mailbox', x: p[0], z: p[1], yaw: Math.atan2(ux, uz), s: 1 };
    }
    return undefined;
}

/** The gardens with their ways to the street; what is laid afterwards goes by them (planGardens). `only`: these houses' plots and ways, and nothing else in them
 *  (`full`: all that is in them too). `parts`: what is laid out already of the seen gardens that reach over the tile's edge (overEdges.ts `seen`); `doors`: the paths from doors that go on over it. */
export function layOut(t: GenTile, skip: (id: string) => boolean, site: Site, beyond?: Beyond, only?: (b: GenBuilding) => boolean, { full = false, parts = [], doors = {} }: { full?: boolean; parts?: readonly Garden[]; doors?: DoorPaths } = {}) {
    const others = t.buildings.filter((b) => !small(b) || skip(b.id)); // a hand-made shed keeps its ground too
    const houses = others.filter((b) => isHouse(b) && !skip(b.id) && (!only || only(b)));
    const out: Garden[] = [], sides = new StreetSides(t, DRIVE), copy = (g: Garden): Garden => ({ ...g, fences: [...g.fences], strips: [...g.strips], things: [...g.things] });
    /** The parts of gardens whose houses stand in the next tile. */
    const guests = parts.filter((p) => !p.id).map(copy);
    /** What grows before each house. */
    const planted: (() => void)[] = [];

    /** Each home's front steps: nothing of its garden is put on them. */
    const steps = new Map<string, ReturnType<typeof onFrontSteps>>();
    for (const b of houses) {
        const laid = parts.find((p) => p.id === b.id);
        if (laid) { out.push(copy(laid)); continue; }
        const c: XZ = [b.obb.cx, b.obb.cz], near = site.near(c[0], c[1], 45);
        const f = buildingFacade(b, { ...site.door(b), ...(only && !full ? { against: undefined } : {}), style: houseLook(b).style });
        const door = f && frontDoor(b, f);
        if (!door) continue;
        const r = (salt: string) => chance(b.id, salt);
        // out of the front, and along it: the front door's side, but before a garden that was seen the side to the street (`front`), wherever the door is
        const { nx, nz } = b.garden && b.front !== undefined ? towards(b.front, door) : door, rx = -nz, rz = nx, turned = nx !== door.nx || nz !== door.nz;
        const P = (a: number, o: number): XZ => [c[0] + rx * a + nx * o, c[1] + rz * a + nz * o];
        const along = b.footprint.map(([x, z]) => (x - c[0]) * rx + (z - c[1]) * rz), outw = b.footprint.map(([x, z]) => (x - c[0]) * nx + (z - c[1]) * nz);
        const a0 = Math.min(...along), a1 = Math.max(...along), o0 = Math.min(...outw), o1 = Math.max(...outw);

        // the plot
        const seen = b.garden, sideL = seen ? 16 : 6 + 4 * r('left'), sideR = seen ? 16 : 6 + 4 * r('right'), back = 9 + 5 * r('back');
        let ring: XZ[] = [P(a0 - sideL, o1 + (seen ? 26 : 12)), P(a1 + sideR, o1 + (seen ? 26 : 12)), P(a1 + sideR, o0 - back), P(a0 - sideL, o0 - back)], tags = ['front', 'side', 'back', 'side'];
        const clip = (l: Line) => { ({ ring, tags } = cut(ring, tags, l)); };
        for (const o of others) {
            if (o === b || Math.hypot(o.obb.cx - c[0], o.obb.cz - c[1]) > 70) continue;
            clip(keepOff(b, o, between(b, o)));
        }
        for (const { house: o } of guests) if (o && Math.hypot(o.obb.cx - c[0], o.obb.cz - c[1]) <= 70) clip(between(b, o));
        const { minX, maxX, minZ, maxZ } = t.bounds;
        for (const l of [[minX + 0.3, 0, 1, 0], [maxX - 0.3, 0, -1, 0], [0, minZ + 0.3, 0, 1], [0, maxZ - 0.3, 0, -1]]) clip({ x: l[0], z: l[1], nx: l[2], nz: l[3], tag: 'side' });
        const whole = ring;   // (not cut at the streets)
        const lines = [
            ...near.roads.map(({ it }) => ({ pts: it.pts, off: verge(it), tag: 'street' })),
            ...near.rails.map(({ it }) => ({ pts: it.pts, off: TRACK_CLEAR, tag: 'track' })),
        ];
        for (const { pts, off: keep, tag } of lines) {
            for (let i = 0; i + 1 < pts.length; i++) {
                // the house's nearest corner to the street decides which side of it the garden is
                let q: XZ = pts[i], p: XZ = c, d = Infinity;
                for (const corner of b.footprint) {
                    const n = nearestOnSeg(corner[0], corner[1], pts[i], pts[i + 1]);
                    if (n.d < d) { d = n.d; q = n.q; p = corner; }
                }
                if (d > 30 || d < 0.1) continue;
                // (a bend of the street before the middle of a wall: from there, or the cut goes askew through the house)
                if ((c[0] - p[0]) * (p[0] - q[0]) + (c[1] - p[1]) * (p[1] - q[1]) < 0) for (let k = 0; k < b.footprint.length; k++) for (const end of [pts[i], pts[i + 1]]) {
                    const n = nearestOnSeg(end[0], end[1], b.footprint[k], b.footprint[(k + 1) % b.footprint.length]);
                    if (n.d < d && n.d > 0.1) { d = n.d; q = end; p = n.q; }
                }
                const ux = (p[0] - q[0]) / d, uz = (p[1] - q[1]) / d, off = Math.min(keep, d - 0.3);
                clip({ x: q[0] + ux * off, z: q[1] + uz * off, nx: ux, nz: uz, tag });
            }
        }
        // (steps that go down along the wall end beside the door: the way out begins there)
        if (!only || full) steps.set(b.id, onFrontSteps(b, f, site.door(b)));
        const foot = seen ? null : stepsFoot(b, f, site.door(b)), from: XZ = foot?.at ?? [door.x + door.nx * 0.3, door.z + door.nz * 0.3];
        /** The first metre out of the door, where the plot has no room for the path: waysOut leads it on to the street. */
        const bare = (p: XZ) => !near.inHouse(...p) && !near.onPaving(...p), on = (dx: number, dz: number): XZ => [from[0] + dx, from[1] + dz], straightOut = on(door.nx, door.nz);
        // (from the foot of steps along the wall it may go on along the wall, where a shed stands before them)
        const aside = foot && on((from[0] - door.x) / foot.far, (from[1] - door.z) / foot.far), step: Strip = { a: from, b: aside && !bare(straightOut) ? aside : straightOut, w: 1.2, kind: 'path', v: r('path') }, open = bare(step.b);
        const holds = ring.length >= 3 && inRing(ring, Math.min(maxX - 0.5, Math.max(minX + 0.5, c[0])), Math.min(maxZ - 0.5, Math.max(minZ + 0.5, c[1])));   // (its middle, or the tile's edge beside it)
        if (!seen && (!holds || Math.abs(ringArea(ring)) < b.area + 60)) {
            if (open) out.push({ id: b.id, plot: b.footprint, fences: [], strips: [step], things: [] });
            continue;
        }

        // (what was seen of a garden is laid out however little of its plot the streets round it leave; where they leave none of it, that and nothing else)
        if (!holds) ring = tags = [];
        const g: Garden = { id: b.id, plot: holds ? ring : b.footprint, fences: [], strips: [], things: [] };
        const inPlot = (x: number, z: number) => inRing(ring, x, z);
        /** Free for something of this radius: inside, and clear of houses, streets, paving, water. */
        const free = (x: number, z: number, rad: number) => {
            for (const [dx, dz] of [[0, 0], [rad, 0], [-rad, 0], [0, rad], [0, -rad]]) if (!inPlot(x + dx, z + dz) || near.inHouse(x + dx, z + dz) || near.onArea(x + dx, z + dz)) return false;
            return !near.onRoad(x, z, 0.4 + rad) && !pavements.into(x, z, rad) && !near.atBarrier(x, z, rad + 0.5) && !near.atPoint(x, z, rad + 0.9);
        };

        // the path from the door, and the drive, out to the street
        const street = near.street(door.x, door.z);
        const ahead = (from: XZ, dx: number, dz: number, far: number): XZ | null => {
            for (let d = 1.5; d < far; d += 0.4) if (!inPlot(from[0] + dx * d, from[1] + dz * d)) {
                const end: XZ = [from[0] + dx * (d - 0.3), from[1] + dz * (d - 0.3)];
                return near.onTrack(end[0], end[1], TRACK_CLEAR + 1) ? null : end; // no way out over the railway
            }
            return null;
        };
        const clear = (a: XZ, e: XZ, w: number) => {
            const d = dist(a, e), ux = (e[0] - a[0]) / d, uz = (e[1] - a[1]) / d;
            for (let k = 0.2; k < d; k += 0.5) for (const s of [-w / 2, 0, w / 2]) {
                const x = a[0] + ux * k - uz * s, z = a[1] + uz * k + ux * s;
                if (near.inHouse(x, z)) return false;
            }
            return true;
        };
        const gates: { p: XZ; w: number }[] = [], pavements = sides.near([c[0] - 45, c[1] - 45, c[0] + 45, c[1] + 45]);
        const to = street && ahead(from, nx, nz, 16);
        // a drive beside the house, on the side with room, or up to its own garage
        const own = driveway(b, f, door, site), said = seen && planSeen(b, frontOf(b, nx, nz), door, turned && own?.port ? undefined : own?.at, near, pavements, whole, r, t.buildings.filter((o) => (o.kind === 'carport' || (o.kind === 'garage' && o.front !== undefined)) && small(o) && inRing(whole, o.obb.cx, o.obb.cz)), cellarOf(b, t.terrain[0]!, door));
        if (said) { if (said.down) g.down = said.down; g.fences.push(...said.fences); g.strips.push(...said.strips); g.things.push(...said.things); if (said.gates.length) g.gates = said.gates; if (said.decks.length) g.decks = said.decks; if (!said.strips.some((s) => s.kind === 'path') && open) g.strips.push(said.shut ? { ...step, laid: true } : step); }
        else if (to && clear(from, to, 1) ) { g.strips.push({ a: from, b: to, w: 1.2, kind: 'path', v: r('path') }); gates.push({ p: to, w: 1 }); }
        else if (open) g.strips.push(step);
        g.doors = [{ x: from[0], z: from[1], r: 0.5, nx, nz, ...(foot && { along: [(from[0] - door.x) / foot.far, (from[1] - door.z) / foot.far] as XZ }) }, ...(foot ? [{ x: (door.x + from[0]) / 2, z: (door.z + from[1]) / 2, r: foot.far / 2 }] : []), ...(own && !own.port ? [{ x: own.at[0], z: own.at[1], r: own.w / 2 }] : []), ...placeOpenings(new MeshBuilder(), b).filter((q) => q.o.kind && q.o.kind !== 'hatch').map((q) => { const [x, , z] = q.wall.w.at(q.a, 0, 0.3); return { x, z, r: q.o.w / 2 }; })];
        const garage = !own && t.buildings.find((o) => small(o) && o.kind !== 'shed' && o.area > 12 && inPlot(o.obb.cx, o.obb.cz));
        const spot = own?.port ? [{ x: own.at[0] - door.nx * 2.8, z: own.at[1] - door.nz * 2.8, r: 2.6 }] : [];
        // the way the drive goes: as the house's front, but from a garage of its own to the street where the front turns away from that
        const by = garage && near.street(garage.obb.cx, garage.obb.cz), toBy = by ? [by[0] - garage.obb.cx, by[1] - garage.obb.cz] : [nx, nz], facing = ([x, z]: readonly number[]) => (x! * toBy[0]! + z! * toBy[1]!) / (Math.hypot(toBy[0]!, toBy[1]!) || 1);
        const [vx, vz] = (facing([nx, nz]) > 0.3 ? [nx, nz] : [[rx, rz], [-rx, -rz], [-nx, -nz]].sort((p, q) => facing(q) - facing(p))[0]!) as XZ;
        if (!said && to && (own || b.yard?.drive)) for (const s of r('driveside') < 0.5 ? [-1, 1] : [1, -1]) {
            const a = s > 0 ? a1 + 2.1 : a0 - 2.1;
            const wide = own?.w ?? 2.8;
            let start = own?.at ?? P(a, o1 - 3), end: XZ | null;
            if (garage) {
                const { cx, cz } = garage.obb, k = Math.max(...garage.footprint.map(([x, z]) => (x - cx) * vx + (z - cz) * vz)) + 0.3;
                start = [cx + vx * k, cz + vz * k];
            }
            end = inPlot(start[0], start[1]) ? ahead(start, vx, vz, 22) : null;
            if (!end || dist(start, end) < (own ? 1 : 4.5) || !clear(start, end, wide - 0.2) || !own && gates.some((q) => dist(q.p, end!) < 2.4)) { if (garage || own) break; continue; }
            g.strips.push({ a: start, b: end, w: wide, kind: 'drive', v: r('paving'), paving: b.yard?.paving });
            gates.push({ p: end, w: wide / 2 + 0.6 });
            if (dist(start, end) > 5.6 && r('car') < 0.5) {
                // (clear of the ramp up to the garage's door, as far as the drive has room for it)
                const f = garage && buildingFacade(garage, site.door(garage)), ramp = garage && f ? doorRamp(garage, f, site.door(garage), new MeshBuilder())?.out ?? 0 : 0;
                const k = Math.min(Math.max(2.9 + Math.min(1.2, dist(start, end) - 5.6) * r('carat'), ramp + 2.2), Math.max(2.9, dist(start, end) - 2.7));
                g.things.push({ kind: 'car', x: start[0] + vx * k, z: start[1] + vz * k, yaw: Math.atan2(vx, vz) + (r('carway') < 0.4 ? Math.PI : 0), s: 1, v: r('carcol') });
            }
            break;
        }
        if (only && !full) { out.push(g); continue; }
        // the hedge or fence; before a house whose garden was seen only what was said of its sides
        /** What is said of the edge from p to q: the plot's left or right side as seen from the street; at the back what the id gives. */
        const seenLine = (tag: string, p: XZ, q: XZ) => {
            // (planSeen has laid out the street before the house; at a corner the other street runs along the plot's side)
            const aside = Math.abs((q[0] - p[0]) * nx + (q[1] - p[1]) * nz) > Math.abs((q[0] - p[0]) * rx + (q[1] - p[1]) * rz);
            if (tag === 'front' || tag === 'track' || (tag === 'street' && !aside)) return null;
            const mx = (p[0] + q[0]) / 2 - c[0], mz = (p[1] + q[1]) / 2 - c[1], a = mx * -rx + mz * -rz, o = mx * nx + mz * nz;
            if (o < o0 && Math.abs(a) < (a1 - a0) / 2 + 2) return style;
            return sideFence(a < 0 ? seen!.left : seen!.right, r('fv'));
        };
        const style = sideFence(b.yard?.sides, r('fv')), edging = seen ? undefined : b.yard?.street;
        /** What stands along the street, from the outermost in: a fence, hedge or wall, or stones or bushes in a row, `o` metres in. */
        const toStreet: Along[] = [];
        if (edging) {
            const line = sideFence(edging, r('fv'));
            toStreet.push(line ? { line, thick: halfThick(line), o: 0 } : 'stones' in edging ? { row: 'stone', high: edging.stones, thick: edging.stones * 0.6, o: 0 } : { row: 'bush', high: 'shrubs' in edging ? edging.shrubs : 1, thick: 0.5, o: 0 });
            if ('behind' in edging && edging.behind) { const hedge = { kind: 'hedge' as const, h: edging.behind, v: r('fv') }; toStreet.push({ line: hedge, thick: halfThick(hedge), o: behindOf(edging) }); }
        }
        for (let i = 0; i < ring.length; i++) {
            const tag = tags[i], other = houses.find((o) => o.id === tag), p = ring[i], q = ring[(i + 1) % ring.length];
            if (!seen && other && (other.garden ? other.garden.left || other.garden.right : other.id < b.id && other.yard?.sides)) continue; // the neighbour's
            const side = seen ? seenLine(tag, p, q) : style, L = dist(p, q);
            if (L < 2) continue;
            for (const { line, row, high, thick, o } of !seen && (tag === 'street' || tag === 'front') ? toStreet : side ? [{ line: side, thick: halfThick(side), o: 0 } as Along] : []) {
                const ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L, n = Math.max(1, Math.round(L / 0.5));
                const mx = (p[0] + q[0]) / 2 - c[0], mz = (p[1] + q[1]) / 2 - c[1], s = mx * -uz + mz * ux > 0 ? -1 : 1; // inwards
                const inward = (k: number, back: number): XZ => [p[0] + ux * L * k - uz * s * back, p[1] + uz * L * k + ux * s * back];
                /** At `k` of the edge, `o` in from it; what was seen by a side street stands behind its pavement. */
                const at = (k: number): XZ => {
                    let back = 0.35 + o;
                    if (seen && tag === 'street') while (back < 3 && pavements.into(...inward(k, back), thick)) back += 0.2;
                    return inward(k, back);
                };
                // (the cheapest questions first)
                const ok = ([x, z]: XZ) => !gates.some((y) => dist(y.p, [x, z]) < y.w + o * 0.3) && !near.atPoint(x, z, 0.85) && inRing(ring, x, z) && !near.atBarrier(x, z, 1.5) && !near.onRoad(x, z, 0.6) && !pavements.into(x, z, thick)
                    && !MARGIN.some(([dx, dz]) => near.inHouse(x + dx, z + dz)) && !near.onArea(x, z);
                let run: XZ[] = [];
                const flush = () => {
                    if (run.length > 7) {
                        const a = run[0], e = run[run.length - 1], l = dist(a, e);
                        if (row) g.things.push(...rowOf(row, 0, l, high!, (d) => [a[0] + ((e[0] - a[0]) * d) / l, a[1] + ((e[1] - a[1]) * d) / l], 0, (salt) => r(`${i} ${salt}`)));
                        else g.fences.push({ ...line!, pts: [a, e] });
                    }
                    run = [];
                };
                for (let k = 0; k <= n; k++) { const x = at(k / n); if (ok(x)) run.push(x); else flush(); }
                flush();
            }
        }

        // the things in it
        const placed: { x: number; z: number; r: number }[] = spot.concat(g.things.filter((x) => x.kind === 'car').map((x) => ({ x: x.x, z: x.z, r: 2.6 })));
        const put = (kind: ThingKind, x: number, z: number, rad: number, yaw: number, s = 1, hint?: string) => {
            // (before a house whose garden was seen stands what was seen)
            if (seen && (x - c[0]) * nx + (z - c[1]) * nz > (o0 + o1) / 2) return false;
            // (nor on a deck, nor in a screen somebody saw beside or behind it)
            if (g.decks?.some((d) => onDeck(d, [x, z], rad + 0.1))) return false;
            if (seen?.screens && g.fences.some((q) => q.laid && distToLine([x, z], q.pts) < rad + 0.2)) return false;
            if (!free(x, z, rad) || placed.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + rad + 0.3) || g.strips.some((q) => distToLine([x, z], [q.a, q.b]) < q.w / 2 + rad + 0.2)) return false;
            // (none with a corner in a wall, in the air or in the ground)
            const at = cornersOf({ kind, x, z, yaw }), foot = t.terrain[0] && sampleGrid(t.terrain[0], x, z);
            if (at.some((q) => near.inHouse(...q) || (foot !== undefined && Math.abs(sampleGrid(t.terrain[0]!, ...q) - foot) > LEVEL))) return false;
            placed.push({ x, z, r: rad });
            g.things.push({ kind, x, z, yaw, s, v: chance(b.id, `v${g.things.length}`), ...(hint && { hint }) });
            return true;
        };
        const front = Math.atan2(nx, nz), backYaw = front + Math.PI;
        // the terrace behind the house
        if (r('table') < 0.6) put('table', ...P(a0 + (a1 - a0) * (0.25 + 0.5 * r('ta')), o0 - 2.3), 1.2, backYaw);
        if (r('grill') < 0.35) put('grill', ...P(a0 + (a1 - a0) * r('ga'), o0 - 1.4), 0.4, backYaw);
        if (r('wood') < 0.15) put('woodpile', ...P(a0 + (a1 - a0) * r('wa'), o0 - 0.6), 0.5, backYaw);
        if (r('flowers') < 0.65) for (const k of [0.15, 0.4, 0.65, 0.88]) if (r(`fl${k}`) < 0.7) put('flowers', ...P(a0 + (a1 - a0) * k, o1 + 0.6), 0.45, front, 0.8 + 0.5 * r(`fs${k}`));
        // anywhere on the lawn, mostly behind
        const lawn = (kind: ThingKind, odds: number, rad: number, s = 1) => {
            if (r(kind) >= odds) return;
            for (let i = 0; i < 9; i++) {
                const a = a0 - sideL + (a1 - a0 + sideL + sideR) * r(`${kind}a${i}`), o = o0 - back + (i < 6 ? back : o1 - o0 + back + 8) * r(`${kind}o${i}`);
                if (put(kind, ...P(a, o), rad, backYaw + Math.PI / 2 * Math.floor(r(`${kind}y`) * 4), s)) return;
            }
        };
        if (!t.buildings.some((o) => small(o) && inPlot(o.obb.cx, o.obb.cz))) lawn('shed', 0.4, 1.7);
        lawn('trampoline', 0.24, 1.8);
        lawn('playhouse', 0.15, 1.2);
        lawn('greenhouse', 0.12, 1.6);
        lawn('swing', 0.13, 1.5);
        lawn('sandbox', 0.1, 0.9);
        lawn('dryer', 0.18, 1.1);
        lawn('beds', 0.16, 1.2);
        for (let i = 0; i < 2; i++) if (r(`tree${i}`) < 0.5) for (let k = 0; k < 4; k++) {
            const a = a0 - sideL + (a1 - a0 + sideL + sideR) * r(`ta${i}${k}`), o = o0 - back + (o1 - o0 + back + 8) * r(`to${i}${k}`);
            if (put('tree', ...P(a, o), 1.6, 0, 0.32 + 0.14 * r(`ts${i}`))) break;
        }
        for (let i = 0; i < 5; i++) if (r(`bush${i}`) < 0.55) {
            const a = a0 - sideL + (a1 - a0 + sideL + sideR) * r(`ba${i}`), o = o0 - back + (o1 - o0 + back + 8) * r(`bo${i}`);
            put('bush', ...P(a, o), 0.6, 0, 0.7 + 0.6 * r(`bs${i}`));
        }
        // before the house as many trees and bushes as before those seen, mostly within some metres of the wall (what stands there already counts), when every way is laid
        if (!seen) planted.push(() => {
            let there = g.things.filter((x) => (x.kind === 'tree' || x.kind === 'bush') && (x.x - c[0]) * nx + (x.z - c[1]) * nz > o1).length;
            for (const [i, { kind, high }] of frontPlants(b.id).entries()) {
                if (there-- > 0) continue;
                for (let k = 0; k < 18; k++) {
                    // (where there is no room for a tree: a low one, then a bush)
                    const low = k > 5 && kind !== 'bush', as = k > 11 ? 'bush' : low && (kind === 'leafy' || kind === 'birch' || kind === 'spruce') ? 'fruit' : kind, tall = as === 'bush' ? Math.min(kind === 'bush' ? high : 1.4, high) : low ? Math.min(3, high) : high;
                    const rad = reach(as, tall), a = a0 - 3 + (a1 - a0 + 6) * r(`pa${i}${k}`), o = o1 + rad + 0.3 + (low ? 3 : 6) * r(`po${i}${k}`) ** 2, p = P(a, o), it = plant(as, p, front, 0, tall);
                    if (g.fences.some((q) => distToLine(p, q.pts) < (it.kind === 'tree' ? 0.5 : rad + 0.15)) || g.things.some((x) => x.kind === 'stone' && dist([x.x, x.z], p) < rad + 0.3) || guests.some((q) => inRing(q.plot, ...p))) continue;
                    if (put(it.kind, ...p, rad, front, it.s, it.hint)) break;
                }
            }
        });
        out.push(g);
    }
    const seen = (g: Garden) => !g.id || !!houses.find((o) => o.id === g.id)!.garden, all = [...out, ...guests];
    // (nobody has made up anything on ground that is a garden of the next tile's)
    if (guests.length) for (const g of out) if (!seen(g)) {
        const theirs = (p: XZ) => guests.some((o) => inRing(o.plot, ...p));
        g.fences = openFences(g.fences, theirs);
        g.things = g.things.filter((x) => !theirs([x.x, x.z]));
    }
    oneFence(all, seen);
    waysOut(out, site, t.bounds, beyond, guests.map((g) => g.plot));
    clearDoors(all);
    // a door that has no way straight out, or only one out of the tile that ends in the grass there: a path round what stands there
    for (const g of out) { const b = houses.find((o) => o.id === g.id)!; if (!b.garden) doorPath(b, g, t, site, all, doors[b.id]); }
    for (const grow of planted) grow();
    // (nor does anything else stand in a drive down to a cellar)
    for (const { down } of [...out, ...guests]) if (down) for (const g of out) g.fences = openFences(g.fences, (p) => segDist(...p, down.a, down.b) < down.w / 2 + 0.3);
    // a drive somebody saw to a side street goes through whatever is said to stand along that street, the neighbours' too
    const asides = all.flatMap((g) => g.strips.filter((s) => s.aside));
    if (asides.length) for (const g of all) g.fences = openFences(g.fences, (p) => asides.some((s) => segDist(...p, s.a, s.b) < s.w / 2 + 0.1), 2);
    return { out, houses, sides, guests, steps };
}

/** The mailboxes of a tile's gardens, just where `planGardens` has them; what it does after them is left out. For the post's rounds (tools/scripts/postRounds.ts). */
export const planMail = (...[t, skip = () => false, site = siteOf(t), garages = [], edges]: Parameters<typeof planGardens>): Thing[] => planned(t, skip, site, garages, edges, true).flatMap((g) => g.things).filter((x) => x.kind === 'mailbox' || x.kind === 'mailboxes');

/** `garages`: those by themselves that a drive goes to (garageDrives.ts); `edges`: the ways that go on over the tile's edges (overEdges.ts). */
export const planGardens = (t: GenTile, skip: (id: string) => boolean = () => false, site: Site = siteOf(t), garages: readonly string[] = [], edges?: Edges): Garden[] => planned(t, skip, site, garages, edges);
function planned(t: GenTile, skip: (id: string) => boolean, site: Site, garages: readonly string[], edges: Edges | undefined, mail = false): Garden[] {
    const beyond = goesOn(edges), { out, houses, sides, guests, steps } = layOut(t, skip, site, beyond, undefined, { parts: edges?.seen, doors: edges?.doors }), all = [...out, ...guests];
    const lone = [...garageDrives(garages, t, skip, site, all, beyond), ...guests, ...comingIn(edges)];
    const ways = [...out, ...lone].flatMap((g) => g.strips), inWay = (p: XZ, r: number) => ways.some((s) => distToLine(p, [s.a, s.b]) < s.w / 2 + r);
    for (const g of out) {
        const b = houses.find((o) => o.id === g.id)!;
        if (b.garden) continue;
        // (a way may have bent on its way out, into what was put beside it)
        g.things = g.things.filter((x) => x.kind === 'car' || !inWay([x.x, x.z], 0.2));
        const up = steps.get(b.id), box = hasMail(b.id) && mailbox(g, site, sides, up ? (p, r) => inWay(p, r) || up(...p, 0.35) : inWay);
        if (box) g.things.push({ ...box, v: chance(b.id, 'mailcol') });
    }
    for (const g of lone) for (const s of g.strips) if (s.mail !== undefined) { const box = mailbox({ ...g, strips: [s] }, site, sides, inWay); if (box) g.things.push({ ...box, v: s.mail }); }
    if (mail) return [...out, ...lone];
    // a way through the hedges, the neighbours' too, wherever there is a path or a drive
    for (const g of all) g.fences = g.fences.flatMap((f) => {
        if (f.laid) return [f];
        const [a, b] = f.pts, cross = ways.filter((s) => distToLine([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [s.a, s.b]) < dist(a, b) / 2 + 3);
        return cross.length ? openFences([f], (p) => cross.some((s) => distToLine(p, [s.a, s.b]) < s.w / 2 + 0.25)) : [f];
    });
    // and to each trampoline: one jumps on them (trampoline/), so somebody on foot gets there from the street
    for (const g of all) for (const x of g.things.filter((y) => y.kind === 'trampoline')) {
        const through = wayIn(site, t.bounds, all, x.x, x.z);
        if (!through) g.things = g.things.filter((y) => y !== x);
        else if (through.length) for (const o of all) o.fences = openFences(o.fences, (p) => through.some((q) => dist(p, q) < 1.05));
    }
    return [...out, ...lone];
}

/** The tile with its gardens' fruit trees among its own. */
export function withGardens(t: GenTile, gardens: Garden[]): GenTile {
    if (!gardens.length) return t;
    return {
        ...t,
        trees: [...t.trees, ...gardens.flatMap((g) => g.things.filter((x) => x.kind === 'tree').map((x): [number, number, number, string] => [x.x, x.z, x.s, x.hint ?? 'o']))],
    };
}
