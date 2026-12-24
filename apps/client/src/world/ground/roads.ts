// Street-level road geometry for one tile: carriageways (asphalt / gravel / setts) as a single
// unioned surface draped exactly on the terrain grid, granite kerbs along its edge, raised
// paved pavements behind the kerb, footways / paths / tracks as ribbons just above the ground,
// and crisp road markings (centre / edge / lane lines, zebra crossings).
import { ASPHALT, KERB, MAIN_ROAD, PAVEMENT, isMain, isSalted } from './asphalt.ts';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { ShapeUtils, Vector2 } from 'three';
import { sampleGrid } from '../terrain.ts';
import { Field, polygonise, type Seg } from './field.ts';
import { mergedTriangles } from './merge.ts';
import { kindFields } from './kinds.ts';
import { mixed, SurfaceBuilder, tint, type Tint } from './builder.ts';
import { lineDist } from '../../../../../packages/protocol/src/segment.ts';
import { onTriangles, side, type Poly } from './cut.ts';
import { fringe, kindAt, mouthsOf } from './gravelMouth.ts';
import { layPoly } from './layPoly.ts';
import { wheelTracks } from './wheelTracks.ts';
import { GRAVEL as SNOWY, SALT_LEFT, WIDE, lying, ploughed, salted } from './plough.ts';
import { SALTED, SURF } from './surf.ts';
import { SLAB } from './pixels.ts';
import { Layers } from './layers.ts';
import { layIron } from './iron.ts';
import { forecourtsOf } from './forecourts.ts';
import { layForecourts, layMends, layYards } from './layMends.ts';
import { yardWay } from './yardPaint.ts';
import { nearTrack, trackAt, tracksOver } from './atTracks.ts';
import { lowAt, lowKerbs, nearLow } from './driveKerbs.ts';
import { kerbRuns, type EdgePiece } from './kerbRuns.ts';
import { dipAt, paintStreets, type Dip, type StreetData } from './streetPaint.ts';
import { DRIVE, FILLET, carriageway, inRing, type Info } from './carriageway.ts';
import { BRIDGES, STREET, MAJOR_ROADS, GRAVEL_SURFACES, bridgeHeight, nearestOnSeg, onBridge, tunnelMouth } from '@elmhood/protocol';

export { DRIVE, type Road } from './carriageway.ts';

type Grid = GenTile['terrain'][0];

// which roads get kerbs and pavements is shared with the pipeline (protocol frontage.ts)
const MAJOR = MAJOR_ROADS;
const GRAVEL = GRAVEL_SURFACES;
const PAVERS = new Set(['paving_stones', 'paved', 'concrete', 'sett', 'pebblestone', 'cobblestone', 'concrete:plates']);

// heights above the terrain surface, metres
export const ROAD_LIFT = 0.06;
export const KERB_H = 0.12;
const PAVE_TOP = ROAD_LIFT + KERB_H;
const KERB_W = STREET.kerb; // shared with the pipeline, which keeps furniture and trees off the road
const PATH_LIFT = 0.03;
/** A path less than this (m) under a street, or sticking up through it, is cut away there. */
const STREET_CLEAR = 0.01;
/** A path hangs no higher than this (m) over the ground. */
const HOLLOW = 0.1;
const PAVE_W = STREET.pavement;
const MERGE = 5; // field cells per terrain cell
/** A paved street is laid with small blocks (m), not with a pavement's slabs. */
const BLOCK = 0.16;
/** As far from any edge (m) as asphalt counts as open: past where a street's lanes end (plough.ts). */
const OPEN_FROM = WIDE + 2;
/** In a car park's rim no farther than this (m): by there the kerb's snow has gone over into about as much as lies inside. */
const LOT_RIM = 0.53;
/** The snow that may lie where streets meet (0..1), and over how many metres it eases into a street's own lanes. */
const CROSSED = 0.2, EASE = 4;
/** So much narrower at each side may a street be than the pipeline paved up to (m). */
const SLACK = 1.3;
const RIM = 1;   // the road's edge, which its material shows (dirt, snow): metres

const C = {
    asphalt: tint(ASPHALT), main: tint(MAIN_ROAD), asphaltWalk: tint(PAVEMENT), gravel: tint('#8e8573'), track: tint('#867961'),
    setts: tint('#958f85'), cobbles: tint('#8f8a81'), island: tint('#4f4f52'), walk: tint(PAVEMENT), sedum: tint('#ffffff'), apron: tint('#aeaba4'), slabs: tint('#a29e96'), redSlabs: tint('#a5776a'), pavers: tint('#a39d93'), kerb: tint(KERB), paint: tint('#ecebe4'),
    paintWorn: tint('#d8d7cf'),
};


/** What a pavement is of. */
type Look = { c: Tint; type: number; rough: number };
const SLABS: Look = { c: C.slabs, type: SURF.slabs, rough: 0.85 }, SETTS: Look = { c: C.cobbles, type: SURF.setts, rough: 0.9 }, WALK: Look = { c: C.walk, type: SURF.asphalt, rough: 0.92 };

/** A stretch of whole kerb: from `a` to `b`, the way from the street up to it (n), and how far along the kerb it begins (m). */
export type Kerb = { a: XZ; b: XZ; n: XZ; along: number };

/** `kerbs` gets the kerbs that aren't lowered. `gardens`: the paths and drives of the houses' gardens, each kind of surface by itself, the upper first: they give way to all else; `drives`: where the drives run, the kerb is lowered before them. */
export function buildRoads(t: GenTile, surface: SurfaceBuilder, marks: SurfaceBuilder, streets?: StreetData, gardens: SurfaceBuilder[] = [], drives: readonly { a: XZ; b: XZ; w: number }[] = [], kerbs: Kerb[] = []): Field {
    const g = t.terrain[0];
    const H = (x: number, z: number) => sampleGrid(g, x, z);
    const size = t.bounds.maxX - t.bounds.minX;
    const { roads, drive, nDrive, parking, compat, cap, fc, pavedAreas: tilePaved, byEdge, owner } = carriageway(t, streets?.aprons);
    // a car park has no lanes: inside its rim it is driven over everywhere, and the snow lies in patches (plough.ts)
    const lots = parking.map(({ ring }) => ({ ring, x0: Math.min(...ring.map((p) => p[0])), x1: Math.max(...ring.map((p) => p[0])), z0: Math.min(...ring.map((p) => p[1])), z1: Math.max(...ring.map((p) => p[1])) }));
    const lotAt = (x: number, z: number) => lots.some((l) => x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1 && inRing([x, z], l.ring));
    // only there: a street's lanes go by its own edges, or they would lie in rings in a junction
    fc.deepen(lotAt);
    // the paving before a town's shops is frontage paving like the tile's own: raised like a pavement, or a footway's
    const pavedAreas = [...tilePaved, ...(streets?.fronts ?? []).map((f) => ({ id: f.id, kind: 'paved', ring: f.ring, ...(f.level ? { level: f.level } : {}) }) as typeof tilePaved[0])];
    let loose = owner;
    const fp = new Field(t.bounds.minX, t.bounds.minZ, size, compat, FILLET * 0.6);
    // what each owner's pavement is of (slabs for one without a street: before a shop, a square)
    const stuff = new Map<number, Look>();
    let anyPave = false;
    for (const d of drive) {
        if (!d.pave) continue;
        anyPave = true;
        if (d.r.paving !== 'slabs') stuff.set(d.i, d.r.paving === 'setts' ? SETTS : WALK);
        const w = d.r.width / 2 + PAVE_W, p = d.r.pts;
        if (d.pave === 'both') fp.stampBand(p, -w, w, d.i, cap(d, p[0]), cap(d, p[p.length - 1]));
        else if (d.pave === 'right') fp.stampBand(p, 0, w, d.i, 'flat', 'flat', 0.3);
        else fp.stampBand(p, -w, 0, d.i, 'flat', 'flat', 0.3);
    }
    // raised frontage strips: paved like the pavement of their street, so the slabs run the same way
    for (const a of pavedAreas) {
        if (a.level === 'road' || a.level === 'walk' || a.level === 'apron' || a.level === 'median') continue;
        const owner = byEdge.get(a.road ?? '') ?? loose++;
        const made = a.surface === 'sett' ? SETTS : a.surface === 'red' ? { ...SLABS, c: C.redSlabs } : a.surface === 'sedum' ? { c: C.sedum, type: SURF.sedum, rough: 1 }
            : a.surface === 'asphalt' ? a.level === 'island' ? { ...WALK, c: C.island } : WALK : undefined;
        if (made) stuff.set(owner, made);
        if (a.level === 'island') fc.cutPolygon(a.ring, owner);
        fp.stampPolygon(a.ring, a.holes, owner);
        if (a.level === 'island') fp.ownPolygon(a.ring, owner);
        anyPave = true;
    }
    if (anyPave) { fp.closeSeams(); fp.subtract(fc, KERB_W); }

    // where people cross, the kerb is lowered and the pavement slopes down to it
    const zebras = findZebras(t, drive);
    const dips: Dip[] = [...zebras, ...(streets?.dips ?? []).flatMap((p) => nearestDrive(drive, p) ?? [])];
    const lows = lowKerbs(drives, (x, z) => fc.at(x, z));
    const tracks = tracksOver(t.rails);
    const top = (x: number, z: number) => KERB_H * (1 - 0.85 * Math.max(dipAt(dips, x, z), lowAt(lows, x, z))) * (1 - trackAt(tracks, x, z));

    /** An edge in short pieces where it goes down to a crossing, so it does in a smooth ramp; else whole. */
    const inPieces = (short: boolean, a: XZ, b: XZ, na: XZ, nb: XZ, piece: (p: XZ, q: XZ, np: XZ, nq: XZ, from: number) => void) => {
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = short ? Math.max(1, Math.ceil(L / 0.55)) : 1;
        const mix = (p: XZ, q: XZ, u: number): XZ => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
        for (let k = 0; k < n; k++) piece(mix(a, b, k / n), mix(a, b, (k + 1) / n), mix(na, nb, k / n), mix(na, nb, (k + 1) / n), (L * k) / n);
    };

    // a yard of gravel, and a turning circle, just end in the grass
    const kerbOf = (o: number) => (o >= nDrive ? parking[o - nDrive]?.kerb !== false : o >= 0 && drive[o].kerb);
    // a green island in the asphalt has a kerb, also where the roads round it have none
    const isles = t.areas.filter((a) => a.kind === 'verge' && (a as { kerb?: boolean }).kerb);
    const onIsle = (x: number, z: number) => isles.some((a) => inRing([x, z], a.ring));


    // --- carriageway surface
    let finer: ReturnType<typeof kindFields>;
    {
        const vmap = new Map<number, number>();
        const mains = drive.filter((d) => d.cls === 0 && isMain(d.r.kind));
        /** How much of a bigger road's asphalt lies at a point: its own is its all over, and a street's within some metres of it eases into that. */
        const near = (some: typeof mains) => (x: number, z: number) => some.reduce((m, d) => Math.max(m, Math.min(1, 1 - (lineDist(d.r.pts, x, z) - d.r.width / 2 - 0.3) / 3)), 0);
        const main = near(mains), salt = near(mains.filter((d) => isSalted(d.r.kind)));
        const vert = (x: number, z: number, cls: number, lot: 0 | 1 | 2 | 3 = 0) => {
            const key = (Math.round((x - t.bounds.minX) * 64) * 20000 + Math.round((z - t.bounds.minZ) * 64)) * 12 + cls + lot * 3;
            let v = vmap.get(key);
            if (v === undefined) {
                const [nx, ny, nz] = normal(g, x, z);
                const c = cls === 1 ? C.gravel : cls === 2 ? C.setts : mains.length ? mixed(C.asphalt, C.main, main(x, z)) : C.asphalt;
                const type = cls === 1 ? SURF.gravel : cls === 2 ? SURF.slabs : SURF.asphalt + SALTED * salt(x, z);
                const lay = cls === 2 ? SLAB / BLOCK : 1;
                v = surface.v(x, H(x, z) + ROAD_LIFT, z, nx, ny, nz, c, x * lay, z * lay, type, cls === 0 ? 0.92 : 1, cls === 1 ? lying(SNOWY.open) : lot === 3 ? lying(crossed(x, z)) : lot === 2 ? OPEN_FROM : Math.min(lot ? LOT_RIM : Infinity, Math.max(0, -fc.at(x, z))));
                vmap.set(key, v);
            }
            return v;
        };
        // where streets meet the traffic goes every way: no lanes, which would lie in rings there, but nearly bare asphalt that eases into each street's own
        const ways = drive.map((d) => { const m = d.r.width / 2 + EASE, xs = d.r.pts.map((p) => p[0]), zs = d.r.pts.map((p) => p[1]); return { d, x0: Math.min(...xs) - m, x1: Math.max(...xs) + m, z0: Math.min(...zs) - m, z1: Math.max(...zs) + m }; });
        /** How far a place is in a junction: 1 on two streets at once, 0 from EASE m outside the second. */
        const junction = (x: number, z: number) => {
            let first = Infinity, second = Infinity, by: Info | null = null;
            for (const { d, x0, x1, z0, z1 } of ways) {
                if (x < x0 || x > x1 || z < z0 || z > z1) continue;
                const off = lineDist(d.r.pts, x, z) - d.r.width / 2;
                if (by && compat(by.i, d.i)) { if (off < first) first = off; continue; }
                if (off < first) { second = first; first = off; by = d; } else if (off < second) second = off;
            }
            return Math.min(1, Math.max(0, 1 - Math.max(0, second) / EASE));
        };
        // (by the salt too: a street's own lanes and what the traffic leaves in a junction, or next to nothing on a national road)
        const crossed = (x: number, z: number) => {
            const d = Math.max(0, -fc.at(x, z)), k = salt(x, z), mix = (street: number, bare: number) => street + (bare - street) * k, own = mix(ploughed(d), salted(d));
            return own + (mix(CROSSED, SALT_LEFT) - own) * junction(x, z);
        };
        /** 1: in a car park's rim, 2: inside that, 3: in a junction or by it */
        const placeOf = (a: XZ, b: XZ, c: XZ): 0 | 1 | 2 | 3 => {
            const x = (a[0] + b[0] + c[0]) / 3, z = (a[1] + b[1] + c[1]) / 3;
            const inside = [a, b, c].every((p) => fc.at(p[0], p[1]) < 0.02 - RIM);
            return lotAt(x, z) ? (inside ? 2 : 1) : inside && [a, b, c].some((p) => junction(p[0], p[1]) > 0) ? 3 : 0;
        };
        const strips = tilePaved.filter((a) => a.level === 'road').map((a) => ({ ring: a.ring, holes: a.holes, owner: byEdge.get(a.road ?? '') ?? nDrive })).map((s) => ({ ...s, cls: drive[s.owner]?.cls ?? 0 }));
        finer = kindFields(fc, { drive, compat, lots: parking, strips, fillet: FILLET });
        mergedTriangles(fc, { cells: MERGE, whole: -RIM, rim: RIM, finer, kind: (o) => (o >= 0 && o < nDrive ? drive[o].cls : finer ? 0 : (drive[0] ?? parking[0])?.cls ?? 0) },
            (a, b, c, cls) => { const lot = cls ? 0 : placeOf(a, b, c); surface.triUp(vert(a[0], a[1], cls, lot), vert(b[0], b[1], cls, lot), vert(c[0], c[1], cls, lot), true); });
        const segs = polygonise(fc, MERGE);
        const pieces: (EdgePiece & { along: number })[] = [];
        edges(segs, fc, (o) => (kerbOf(o) ? 1 : 0), (a, b, na, nb, kerbed, along) => {
            const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
            // a pavement beside it has a kerb even where the street has none
            const kerb = (underDeckAt(g, a[0], a[1]) && underDeckAt(g, b[0], b[1])) || tunnelMouth(mx, mz) ? null : !!kerbed || onIsle(mx + (na[0] + nb[0]) * 0.3, mz + (na[1] + nb[1]) * 0.3) || (anyPave && fp.at(mx + (na[0] + nb[0]) * 0.3, mz + (na[1] + nb[1]) * 0.3) < 0);
            pieces.push({ a, b, na, nb, kerb, along });
        });
        const walks = roads.filter((r) => !DRIVE.has(r.kind) && !r.bridge && !r.tunnel);
        lows.push(...kerbRuns(pieces, (p) => walks.some((r) => lineDist(r.pts, p[0], p[1]) < r.width / 2 + 0.5)));   // (what follows goes by them: the pavement sinks with its kerb)
        for (const { a, b, na, nb, kerb, along } of pieces) {
            const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
            if (kerb) {
                const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
                const dipped = dips.some((d) => Math.hypot(mx - d.q[0], mz - d.q[1]) < d.w / 2 + 5) || nearLow(lows, mx, mz, L / 2) || nearTrack(tracks, mx, mz, L / 2);
                if (!dipped && L > 0.01) { const n: XZ = [na[0] + nb[0], na[1] + nb[1]], l = Math.hypot(n[0], n[1]) || 1; kerbs.push({ a, b, n: [n[0] / l, n[1] / l], along }); }
                inPieces(dipped, a, b, na, nb, (p, q, np, nq, from) => kerbPiece(surface, g, p, q, np, nq, top(p[0], p[1]), top(q[0], q[1]), along + from));
            } else if (kerb === false) skirt(surface, g, a, b, na, nb, ROAD_LIFT, C.asphalt, SURF.asphalt);
        }
    }

    // --- pavements: asphalt, or concrete slabs aligned with their street
    if (anyPave) {
        const vmap = new Map<number, number>();
        const vert = (x: number, z: number, owner: number) => {
            const key = (Math.round((x - t.bounds.minX) * 64) * 20000 + Math.round((z - t.bounds.minZ) * 64)) * 4096 + (owner & 4095);
            let v = vmap.get(key);
            if (v === undefined) {
                const d = owner >= 0 && owner < nDrive ? drive[owner] : undefined;
                const ca = Math.cos(d?.ang ?? 0), sa = Math.sin(d?.ang ?? 0), ox = d?.o[0] ?? 0, oz = d?.o[1] ?? 0;
                const u = (x - ox) * ca + (z - oz) * sa, w = -(x - ox) * sa + (z - oz) * ca;
                const [nx, ny, nz] = normal(g, x, z);
                const { c, type, rough } = stuff.get(owner) ?? SLABS;
                v = surface.v(x, H(x, z) + ROAD_LIFT + top(x, z), z, nx, ny, nz, c, type === SURF.asphalt ? x : u, type === SURF.asphalt ? z : w, type, rough);
                vmap.set(key, v);
            }
            return v;
        };
        // a pavement slopes down to a crossing: small pieces there
        const bends = (x: number, z: number, S: number) => dips.some((d) => Math.hypot(x + S / 2 - d.q[0], z + S / 2 - d.q[1]) < d.w / 2 + S + 2) || nearLow(lows, x + S / 2, z + S / 2, S * 0.7) || nearTrack(tracks, x + S / 2, z + S / 2, S * 0.7);
        mergedTriangles(fp, { cells: MERGE, whole: -0.5, kind: (o) => Math.max(0, o + 1), bends },
            (a, b, c, k) => surface.triUp(vert(a[0], a[1], k - 1), vert(b[0], b[1], k - 1), vert(c[0], c[1], k - 1), true));
        const segs = polygonise(fp, MERGE);
        edges(segs, fp, () => 0, (a, b, na, nb) => {
            const by = nearTrack(tracks, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2);
            const lift = (p: XZ) => (by ? ROAD_LIFT + top(p[0], p[1]) : PAVE_TOP);
            inPieces(by, a, b, na, nb, (p, q, np, nq) => skirt(surface, g, p, q, np, nq, lift(p), C.kerb, SURF.granite, true, lift(q)));
        });
    }

    // the cobbled ring round a roundabout's island, which long vehicles cut across: up from a low lip
    for (const a of pavedAreas) {
        const inner = a.holes?.[0];
        if (a.level !== 'apron' || inner?.length !== a.ring.length) continue;
        const at = ([x, z]: XZ, y: number) => surface.v(x, H(x, z) + ROAD_LIFT + y, z, ...normal(g, x, z), C.apron, x, z, SURF.setts, 0.9);
        a.ring.forEach((p, i) => {
            const q = a.ring[(i + 1) % a.ring.length], pi = inner[i], qi = inner[(i + 1) % inner.length];
            const out = (c: XZ, d: XZ): XZ => { const L = Math.hypot(c[0] - d[0], c[1] - d[1]) || 1; return [(c[0] - d[0]) / L, (c[1] - d[1]) / L]; };
            const v = [at(p, 0.04), at(q, 0.04), at(qi, 0.08), at(pi, 0.08)];
            surface.triUp(v[0], v[1], v[2], true); surface.triUp(v[0], v[2], v[3], true);
            skirt(surface, g, p, q, out(p, pi), out(q, qi), ROAD_LIFT + 0.04, C.kerb, SURF.granite, true);
        });
    }

    // a narrow kerbed strip between two lanes (its one side's points, then the other's back again)
    for (const a of pavedAreas) {
        if (a.level !== 'median') continue;
        const n = a.ring.length / 2, K = 0.14, left = a.ring.slice(0, n), right = a.ring.slice(n).reverse();
        const at = ([x, z]: XZ, y: number, c: Tint, type: number) => surface.v(x, H(x, z) + ROAD_LIFT + y, z, 0, 1, 0, c, x, z, type, 0.9);
        const to = (p: XZ, q: XZ, d: number): XZ => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), f = Math.min(0.5, d / L); return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; };
        const flat = (p: XZ, q: XZ, r: XZ, s: XZ, c: Tint, type: number) => {
            const v = [p, q, r, s].map((o) => at(o, KERB_H + 0.02, c, type));
            surface.triUp(v[0], v[1], v[2], true); surface.triUp(v[0], v[2], v[3], true);
        };
        const face = (p: XZ, q: XZ, from: XZ) => {
            const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = (q[1] - p[1]) / L, nz = -(q[0] - p[0]) / L, o = nx * (p[0] - from[0]) + nz * (p[1] - from[1]) < 0 ? -1 : 1;
            skirt(surface, g, p, q, [nx * o, nz * o], [nx * o, nz * o], PAVE_TOP + 0.01, C.kerb, SURF.granite, true);
        };
        for (let i = 0; i + 1 < n; i++) {
            const [l0, l1, r0, r1] = [left[i], left[i + 1], right[i], right[i + 1]];
            const [a0, a1, b0, b1] = [to(l0, r0, K), to(l1, r1, K), to(r0, l0, K), to(r1, l1, K)];
            flat(l0, l1, a1, a0, C.kerb, SURF.granite); flat(a0, a1, b1, b0, C.island, SURF.asphalt); flat(b0, b1, r1, r0, C.kerb, SURF.granite);
            face(l0, l1, r0); face(r0, r1, l0);
        }
        // its ends, but not on the island it runs on from
        for (const [p, q, from] of [[left[0], right[0], left[1]], [left[n - 1], right[n - 1], left[n - 2]]]) {
            const m: XZ = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
            if (!pavedAreas.some((o) => o.level === 'island' && inRing(m, o.ring))) face(p, q, from);
        }
    }

    // --- footways, paths, tracks, steps: ribbons, one kind of surface at a time. Where two lie on the same spot only
    // one is there (layers.ts): paving over asphalt over gravel over a track, and the streets over them all
    const looks = [C.pavers, C.slabs, C.asphaltWalk, C.gravel, C.track], byLook = looks.map(() => new SurfaceBuilder()), flat = new SurfaceBuilder();
    for (const r of roads) {
        if (DRIVE.has(r.kind) || r.bridge) continue;
        const s = r.surface ?? '';
        let c: Tint, type: number;
        if (PAVERS.has(s) || r.kind === 'steps' || r.kind === 'pedestrian') { c = s === 'paving_stones' || s === 'sett' ? C.pavers : C.slabs; type = SURF.slabs; }
        else if (s === 'asphalt' || (r.kind === 'footway' && !GRAVEL.has(s)) || r.kind === 'cycleway') { c = C.asphaltWalk; type = SURF.asphalt; }
        else { c = r.kind === 'track' || r.kind === 'bridleway' ? C.track : C.gravel; type = SURF.gravel; }
        ribbon(byLook[looks.indexOf(c)], g, r.pts, r.width, PATH_LIFT, c, type, undefined, r.worn);
    }
    // frontage paving beside a pedestrian street: flat, at path level, in the street's own stone
    const roadById = new Map(roads.map((r) => [r.edge, r]));
    for (const a of pavedAreas) {
        if (a.level !== 'walk') continue;
        const s = roadById.get(a.road ?? '')?.surface ?? '';
        const c = s === 'paving_stones' || s === 'sett' ? C.pavers : C.slabs;
        const ring = a.ring.map(([x, z]) => new Vector2(x, z));
        const at = (x: number, z: number) => { const [nx, ny, nz] = normal(g, x, z); return flat.v(x, H(x, z) + PATH_LIFT * 0.6, z, nx, ny, nz, c, x, z, SURF.slabs, 0.85); };
        const ids = a.ring.map(([x, z]) => at(x, z));
        const tris = ShapeUtils.triangulateShape(ring, []);
        // a shop's forecourt (pipeline shop-fronts.ts) runs out across the ground: in pieces of at most 2 m,
        // each on the ground, so the lawn under it never shows through a long triangle
        if (a.id?.startsWith('front:')) for (const [i, j, k] of tris) drape(a.ring[i], a.ring[j], a.ring[k], 2, (p, q, r) => flat.triUp(at(...p), at(...q), at(...r), true));
        else for (const [i, j, k] of tris) flat.triUp(ids[i], ids[j], ids[k], true);
    }
    // --- markings
    markings(t, drive, fc, compat, marks, g, zebras, tracks);
    // (nobody paints on loose gravel, and it is carried out over the asphalt where they meet)
    const gravelled = finer?.find((k) => k.kind === 1)?.at, onGravel = (x: number, z: number) => !!gravelled && kindAt(fc, gravelled, x, z) < 0;
    for (const m of mouthsOf(fc, finer)) for (const p of fringe(m, (x, z) => fc.at(x, z) < -0.05 && !onGravel(x, z))) layPoly(marks, g, p, ROAD_LIFT + 0.002, C.gravel, SURF.gravel, 1, () => lying(SNOWY.open));
    if (streets) paintStreets(t, streets, marks, fc, onGravel);
    const asphalted = drive.filter((d) => d.cls === 0 && d.r.kind !== 'service' && !d.r.bridge && !d.r.tunnel).map((d) => ({
        kerb: d.kerb, country: !d.kerb, salted: isSalted(d.r.kind), pts: d.r.pts, width: d.r.width, edge: d.r.edge, asphalt: isMain(d.r.kind) ? C.main : C.asphalt, lined: isMain(d.r.kind) || d.r.kind === 'unclassified' || d.r.width >= 7,
    }));
    const laid = asphalted.filter((s) => s.kerb);   // (a road without a kerb has no pipes under it, so no iron, and is mended as a country road)
    const offZebra = (p: XZ) => !dips.some((d) => Math.hypot(p[0] - d.q[0], p[1] - d.q[1]) < d.w / 2 + 2.5);
    // (nor any in a level crossing, where the rails go)
    const offTracks = (p: XZ) => offZebra(p) && !t.rails.some((r) => lineDist(r.pts, p[0], p[1]) < 2.2);
    const iron = layIron(t, laid, marks, fc, offTracks);
    // (nor where something is painted, where two streets meet, nor over the tile's edge)
    const painted = (streets?.paint ?? []).flatMap((p) => (p.k === 'line' ? p.pts : [p.p]));
    const reach = drive.map((d) => { const m = d.r.width / 2, xs = d.r.pts.map((p) => p[0]), zs = d.r.pts.map((p) => p[1]); return [Math.min(...xs) - m, Math.min(...zs) - m, Math.max(...xs) + m, Math.max(...zs) + m]; });
    layMends(g, asphalted, iron.filter((i) => i.k === 'cover'), marks, (x, z) => { const d = fc.at(x, z); return d < -RIM && lotAt(x, z) ? -OPEN_FROM : d; }, (p) => fc.at(p[0], p[1]) < -0.08 && offTracks(p) && !painted.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 3)
        && Math.min(p[0] - t.bounds.minX, t.bounds.maxX - p[0], p[1] - t.bounds.minZ, t.bounds.maxZ - p[1]) > 0.1
        && drive.filter((d, i) => { const [x0, z0, x1, z1] = reach[i]!; return p[0] > x0 && p[0] < x1 && p[1] > z0 && p[1] < z1 && lineDist(d.r.pts, p[0], p[1]) < d.r.width / 2; }).length < 2);

    // the asphalt from the pavement on to a large house: its own joint, drains and mends
    const before = pavedAreas.filter((a) => a.road && !a.level && stuff.get(byEdge.get(a.road) ?? -1) === WALK && a.surface !== 'sett' && a.surface !== 'red' && a.surface !== 'sedum')
        .map((a) => ({ a, x0: Math.min(...a.ring.map((p) => p[0])), x1: Math.max(...a.ring.map((p) => p[0])), z0: Math.min(...a.ring.map((p) => p[1])), z1: Math.max(...a.ring.map((p) => p[1])) }));
    if (before.length) {
        const walked = roads.filter((r) => !drive.some((d) => d.r === r));
        const paved = (p: XZ) => fp.at(p[0], p[1]) < -0.03 && top(p[0], p[1]) > KERB_H * 0.98 && stuff.get(fp.ownerAt(p[0], p[1])) === WALK
            && Math.min(p[0] - t.bounds.minX, t.bounds.maxX - p[0], p[1] - t.bounds.minZ, t.bounds.maxZ - p[1]) > 0.1 && !walked.some((r) => lineDist(r.pts, p[0], p[1]) < r.width / 2 + 0.1);
        const own = (p: XZ) => paved(p) && before.some((q) => p[0] > q.x0 && p[0] < q.x1 && p[1] > q.z0 && p[1] < q.z1 && inRing(p, q.a.ring) && !q.a.holes?.some((h) => inRing(p, h)));
        // (a street drawn narrower than the map has it: what is left between is paved too)
        layForecourts(g, laid.flatMap((s) => forecourtsOf(s, PAVE_W, (p) => own(p) || (lineDist(s.pts, p[0], p[1]) < s.width / 2 + PAVE_W + SLACK && paved(p)))), C.walk, marks, own, KERB_H);
    }

    const yards = t.areas.filter((a) => a.kind === 'industrial' || a.kind === 'commercial');
    if (yards.length) {
        // (on its own asphalt alone: no other ground laid over it, no house, street, pavement or path there)
        const boxed = (rings: readonly (readonly XZ[])[], r = 0) => rings.map((ring) => ({ ring, x0: Math.min(...ring.map((p) => p[0])) - r, x1: Math.max(...ring.map((p) => p[0])) + r, z0: Math.min(...ring.map((p) => p[1])) - r, z1: Math.max(...ring.map((p) => p[1])) + r }));
        const on = (l: ReturnType<typeof boxed>, [x, z]: XZ) => l.some((q) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && inRing([x, z], q.ring as XZ[]));
        const houses = boxed(t.buildings.map((q) => q.footprint)), all = boxed(t.areas.map((q) => q.ring)), nr = yards.map((q) => t.areas.indexOf(q));
        const walks = roads.filter((r) => !drive.some((d) => d.r === r)), { minX, maxX, minZ, maxZ } = t.bounds;
        layYards(g, yards, yardWay(t.buildings), marks, (i, p) => p[0] > minX + 0.05 && p[0] < maxX - 0.05 && p[1] > minZ + 0.05 && p[1] < maxZ - 0.05
            && on([all[nr[i]!]!], p) && !on(all.slice(nr[i]! + 1), p) && !on(houses, p) && fc.at(p[0], p[1]) > 0.15 && (!anyPave || fp.at(p[0], p[1]) > 0.15) && !walks.some((r) => lineDist(r.pts, p[0], p[1]) < r.width / 2 + 0.1));
    }

    // the paths under each other, under the streets and under a zebra's ends
    const paths = new Layers(), streetsTop = new Layers(), own = new SurfaceBuilder();
    for (const b of [...byLook, flat, ...gardens]) { paths.lay(b, own); paths.over(b); }
    streetsTop.over(surface); streetsTop.over(marks);
    streetsTop.lay(own, surface, STREET_CLEAR);
    return fc;
}

/** Under the end of a measured bridge's deck (deck.ts), which lies right on the ramp's asphalt. */
function underDeckAt(g: Grid, x: number, z: number): boolean {
    return BRIDGES.some((b) => {
        const at = onBridge(b, x, z);
        return at.x > b.west && at.x < b.east && at.u > b.across.north && at.u < b.across.south && bridgeHeight(b, at.x) - sampleGrid(g, x, z) < 1;
    });
}

/** Chains contour segments: per-point outward normals averaged over the two adjacent segments. */
function edges(segs: Seg[], f: Field, cls: (owner: number) => number, emit: (a: XZ, b: XZ, na: XZ, nb: XZ, cls: number, along: number) => void) {
    // chain the (consistently oriented) marching-squares segments into polylines of one class
    const byStart = new Map<number, number>(), byEnd = new Map<number, number>();
    segs.forEach((s, i) => { byStart.set(s.ka, i); byEnd.set(s.kb, i); });
    const sc = segs.map((s) => cls(s.owner));
    const used = new Uint8Array(segs.length);
    for (let i0 = 0; i0 < segs.length; i0++) {
        if (used[i0]) continue;
        let s = i0;
        for (let guard = 0; guard < segs.length; guard++) {
            const p = byEnd.get(segs[s].ka);
            if (p === undefined || used[p] || sc[p] !== sc[i0] || p === i0) break;
            s = p;
        }
        const pts: XZ[] = [segs[s].a];
        let loop = false;
        for (let k = s; ;) {
            used[k] = 1;
            pts.push(segs[k].b);
            const nx = byStart.get(segs[k].kb);
            if (nx === undefined || sc[nx] !== sc[i0]) break;
            if (used[nx]) { loop = nx === s; break; }
            k = nx;
        }
        const P = simplify(pts, 0.025, 4);
        if (P.length < 2) continue;
        // outward normals per simplified segment (towards increasing field), averaged at points
        const sn = P.slice(1).map((b, k) => {
            const a = P[k];
            let nx = b[1] - a[1], nz = -(b[0] - a[0]);
            const L = Math.hypot(nx, nz) || 1; nx /= L; nz /= L;
            const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
            if (f.at(mx + nx * 0.3, mz + nz * 0.3) < f.at(mx - nx * 0.3, mz - nz * 0.3)) { nx = -nx; nz = -nz; }
            return [nx, nz] as XZ;
        });
        const pn = P.map((_, k) => {
            const a = sn[Math.max(0, k - 1)], b = sn[Math.min(sn.length - 1, k)];
            let x = a[0] + b[0], z = a[1] + b[1];
            if (loop && (k === 0 || k === P.length - 1)) { x = sn[0][0] + sn[sn.length - 1][0]; z = sn[0][1] + sn[sn.length - 1][1]; }
            const L = Math.hypot(x, z);
            if (L < 0.3) return a;
            // mitre: keep the offset width roughly constant around corners
            const m = Math.min(1.6, 2 / L);
            return [(x / L) * m, (z / L) * m] as XZ;
        });
        // (`along`: how far along the whole line a piece begins)
        for (let k = 0, along = 0; k + 1 < P.length; k++) { emit(P[k], P[k + 1], pn[k], pn[k + 1], sc[i0], along); along += Math.hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]); }
    }
}

/** Douglas-Peucker with a maximum segment length. */
function simplify(pts: XZ[], tol: number, maxLen: number): XZ[] {
    if (pts.length < 3) return pts;
    const keep = new Uint8Array(pts.length);
    keep[0] = keep[pts.length - 1] = 1;
    const stack: [number, number][] = [[0, pts.length - 1]];
    while (stack.length) {
        const [i, j] = stack.pop()!;
        if (j - i < 2) continue;
        const [ax, az] = pts[i], [bx, bz] = pts[j];
        const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
        let worst = -1, wd = 0;
        for (let k = i + 1; k < j; k++) {
            const d = L > 1e-6 ? Math.abs((pts[k][0] - ax) * dz - (pts[k][1] - az) * dx) / L : Math.hypot(pts[k][0] - ax, pts[k][1] - az);
            if (d > wd) { wd = d; worst = k; }
        }
        if (wd > tol || L > maxLen) {
            const k = wd > tol ? worst : (i + j) >> 1;
            keep[k] = 1; stack.push([i, k], [k, j]);
        }
    }
    return pts.filter((_, k) => keep[k]);
}

export function normal(g: Grid, x: number, z: number): [number, number, number] {
    const e = 2.5;
    const dx = (sampleGrid(g, x + e, z) - sampleGrid(g, x - e, z)) / (2 * e), dz = (sampleGrid(g, x, z + e) - sampleGrid(g, x, z - e)) / (2 * e);
    const L = Math.hypot(dx, 1, dz);
    return [-dx / L, 1 / L, -dz / L];
}

/** Granite kerb along a carriageway edge: road-side face, top, back face down to the ground. `ua`: how far along the whole kerb it begins (m), by which its stones are laid. */
function kerbPiece(b: SurfaceBuilder, g: Grid, a: XZ, c: XZ, na: XZ, nc: XZ, ta: number, tc: number, ua: number) {
    const ha = sampleGrid(g, a[0], a[1]) + ROAD_LIFT, hc = sampleGrid(g, c[0], c[1]) + ROAD_LIFT;
    // a little over the pavement, and hardly at all where the rails and their slabs lie on it (atTracks.ts)
    const lip = (t: number) => 0.003 + Math.min(0.007, t);
    const ya = ha + ta + lip(ta), yc = hc + tc + lip(tc);
    const ax2 = a[0] + na[0] * KERB_W, az2 = a[1] + na[1] * KERB_W, cx2 = c[0] + nc[0] * KERB_W, cz2 = c[1] + nc[1] * KERB_W;
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const uc = ua + len;
    const K = C.kerb, T = SURF.kerb;
    // its back edge as high over its own ground: the pavement goes by the ground there
    const ga = sampleGrid(g, ax2, az2), gc = sampleGrid(g, cx2, cz2), ya2 = ga + ROAD_LIFT + ta + lip(ta), yc2 = gc + ROAD_LIFT + tc + lip(tc);
    // road-side face
    {
        const p0 = b.v(a[0], ha - 0.02, a[1], -na[0], 0, -na[1], K, ua, 0, T, 0.8);
        const p1 = b.v(c[0], hc - 0.02, c[1], -nc[0], 0, -nc[1], K, uc, 0, T, 0.8);
        const p2 = b.v(c[0], yc, c[1], -nc[0], 0, -nc[1], K, uc, tc, T, 0.8);
        const p3 = b.v(a[0], ya, a[1], -na[0], 0, -na[1], K, ua, ta, T, 0.8);
        b.quadFacing(p0, p1, p2, p3, -(na[0] + nc[0]), -(na[1] + nc[1]), true);
    }
    // top
    {
        const p0 = b.v(a[0], ya, a[1], 0, 1, 0, K, ua, 0, T, 0.75);
        const p1 = b.v(c[0], yc, c[1], 0, 1, 0, K, uc, 0, T, 0.75);
        const p2 = b.v(cx2, yc2, cz2, 0, 1, 0, K, uc, KERB_W, T, 0.75);
        const p3 = b.v(ax2, ya2, az2, 0, 1, 0, K, ua, KERB_W, T, 0.75);
        b.triUp(p0, p1, p2, true); b.triUp(p0, p2, p3, true);
    }
    // back face (visible where no pavement follows)
    {
        const p0 = b.v(ax2, ya2, az2, na[0], 0, na[1], K, ua, 0, T, 0.85);
        const p1 = b.v(cx2, yc2, cz2, nc[0], 0, nc[1], K, uc, 0, T, 0.85);
        const p2 = b.v(cx2, gc - 0.04, cz2, nc[0], 0, nc[1], K, uc, 0.3, T, 0.85);
        const p3 = b.v(ax2, ga - 0.04, az2, na[0], 0, na[1], K, ua, 0.3, T, 0.85);
        b.quadFacing(p0, p1, p2, p3, na[0] + nc[0], na[1] + nc[1], true);
    }
}

/** Vertical edge face from a draped surface (`lift` above terrain, `liftC` at its other end) down into the ground. */
function skirt(b: SurfaceBuilder, g: Grid, a: XZ, c: XZ, na: XZ, nc: XZ, lift: number, col: Tint, type: number, solid = false, liftC = lift) {
    const ha = sampleGrid(g, a[0], a[1]), hc = sampleGrid(g, c[0], c[1]);
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]), ua = a[0] + a[1];
    const p0 = b.v(a[0], ha + lift, a[1], na[0], 0, na[1], col, ua, lift, type, 0.85);
    const p1 = b.v(c[0], hc + liftC, c[1], nc[0], 0, nc[1], col, ua + len, liftC, type, 0.85);
    const p2 = b.v(c[0], hc - 0.04, c[1], nc[0], 0, nc[1], col, ua + len, 0, type, 0.85);
    const p3 = b.v(a[0], ha - 0.04, a[1], na[0], 0, na[1], col, ua, 0, type, 0.85);
    b.quadFacing(p0, p1, p2, p3, na[0] + nc[0], na[1] + nc[1], solid);
}

/** Over how many metres before its end a path wears out into the grass (at most this share of it), and in what steps: how far from
 *  the end, and how wide it is there. What is left of it is trodden earth, as the ground beside it is painted (ground.ts). */
export const WEAR = 6, WEAR_SHARE = 0.7;
const WEARS: readonly (readonly [number, number])[] = [[0, 0.06], [0.2, 0.36], [0.5, 0.72], [1, 1]];
const EARTH = tint('#7f7c62');

/** Draped ribbon along a polyline (mitred joints, round end discs), world-space texture. `worn`: it wears out at its first point, its last. `edge`: what its corners say of the snow on it (plough.ts `lying`). */
export function ribbon(b: SurfaceBuilder, g: Grid, pts: XZ[], width: number, lift: number, col: Tint, type: number, rough = 0.95, worn?: readonly [boolean, boolean], over?: 'a' | 'b', edge?: number) {
    if (over) pts = pastEdge(g, pts, width / 2, over);
    const hw = width / 2, P: XZ[] = [], ends = [pts[0], pts[pts.length - 1]].filter((_, k) => worn?.[k]);
    const wear = ends.length ? Math.min(WEAR, lengthOf(pts) * WEAR_SHARE / ends.length) : 0;
    /** how much of its width is left at a point */
    const left = (p: XZ) => {
        const d = Math.min(1, ...ends.map((e) => Math.hypot(p[0] - e[0], p[1] - e[1]) / wear)), k = WEARS.findIndex(([u]) => u >= d - 1e-9), [u1, w1] = WEARS[k], [u0, w0] = WEARS[Math.max(0, k - 1)];
        return u1 > u0 ? w0 + ((w1 - w0) * (d - u0)) / (u1 - u0) : w1;
    };
    P.push(...densify(wear ? wearPoints(pts, wear, worn!) : pts, 4));
    if (P.length < 2) return;
    let prev: Edge | null = null;
    for (let i = 0; i < P.length; i++) {
        const a = P[Math.max(0, i - 1)], c = P[Math.min(P.length - 1, i + 1)], p = P[i];
        // mitre direction from the two adjacent segment directions
        const d1 = dir(i > 0 ? P[i - 1] : p, i > 0 ? p : c), d2 = dir(p, i + 1 < P.length ? c : p);
        let tx = d1[0] + d2[0], tz = d1[1] + d2[1];
        if (i === 0) [tx, tz] = dir(p, c); else if (i === P.length - 1) [tx, tz] = dir(a, p);
        const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
        const cosHalf = i > 0 && i < P.length - 1 ? Math.max(0.5, d1[0] * tx + d1[1] * tz) : 1;
        const k = wear ? left(p) : 1, c1 = k < 1 ? { r: EARTH.r + (col.r - EARTH.r) * k, g: EARTH.g + (col.g - EARTH.g) * k, b: EARTH.b + (col.b - EARTH.b) * k } : col;
        const ox = -tz * hw * k / cosHalf, oz = tx * hw * k / cosHalf;
        const row: Edge = [[p[0] - ox, p[1] - oz, c1], [p[0] + ox, p[1] + oz, c1]];
        if (prev) laid(b, g, [prev[0], prev[1], row[1], row[0]], lift, type, rough, !!over, edge);
        prev = row;
    }
    [P[0], P[P.length - 1]].forEach((e, k) => { if (!worn?.[k] && over !== 'ab'[k]) disc(b, g, e, hw, lift, col, type, rough, edge); });
}

const lengthOf = (pts: readonly XZ[]) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);

/** The line with its end at the tile's edge drawn on over it, as far as a way that crosses it at a slant is wide there: what is outside is cut away. */
function pastEdge(g: Grid, pts: readonly XZ[], hw: number, end: 'a' | 'b'): XZ[] {
    const p = end === 'a' ? [...pts].reverse() : [...pts], q = p[p.length - 1], d = dir(p[p.length - 2], q);
    const x = q[0] - g.origin[0], size = (g.n - 1) * g.step, [out, by] = Math.min(Math.abs(x), Math.abs(x - size)) < 0.05 ? d : [d[1], d[0]], on = (hw * Math.abs(by)) / Math.max(0.1, Math.abs(out)) + 0.05;
    p[p.length - 1] = [q[0] + d[0] * on, q[1] + d[1] * on];
    return end === 'a' ? p.reverse() : p;
}

/** The points of a line, with one at each step of the wear at the ends that wear out. */
function wearPoints(pts: readonly XZ[], wear: number, worn: readonly [boolean, boolean]): XZ[] {
    const L = lengthOf(pts), at = WEARS.slice(1).flatMap(([u]) => [...(worn[0] ? [u * wear] : []), ...(worn[1] ? [L - u * wear] : [])]).sort((a, c) => a - c), out: XZ[] = [];
    let s = 0;
    pts.forEach((p, i) => {
        const a = pts[i - 1], l = a ? Math.hypot(p[0] - a[0], p[1] - a[1]) : 0;
        if (a) for (const u of at) if (u > s + 0.05 && u < s + l - 0.05) out.push([a[0] + ((p[0] - a[0]) * (u - s)) / l, a[1] + ((p[1] - a[1]) * (u - s)) / l]);
        out.push(p);
        s += l;
    });
    return out;
}

/** A corner of a flat piece with its colour; a ribbon's two at one of its points. */
type Corner = readonly [number, number, Tint];
type Edge = [Corner, Corner];

/** Lays convex `p` on the ground: as it is where that lies on the ground, else (the ground would come up through it, or lie
 *  more than HOLLOW under it: the foot of a bank) cut where the ground folds. `inside`: only what of it is in the tile. */
function laid(b: SurfaceBuilder, g: Grid, p: Corner[], lift: number, type: number, rough: number, inside = false, edge?: number) {
    const y = p.map(([x, z]) => sampleGrid(g, x, z)), whole: Poly = p.map(([x, z, c]) => [x, 0, z, c.r, c.g, c.b]);
    const [x0, z0] = g.origin, x1 = x0 + (g.n - 1) * g.step, z1 = z0 + (g.n - 1) * g.step;
    let pieces = [whole], off = inside && p.some(([x, z]) => x < x0 || x > x1 || z < z0 || z > z1);
    // each of its triangles as it would be drawn, against the ground at every fold under it
    for (let k = 1; k + 1 < p.length && !off; k++) {
        const [a, q, r] = [p[0], p[k], p[k + 1]], ux = q[0] - a[0], uz = q[1] - a[1], vx = r[0] - a[0], vz = r[1] - a[1], d = ux * vz - uz * vx, uy = y[k] - y[0], vy = y[k + 1] - y[0];
        if (Math.abs(d) < 1e-6) continue;
        const gx = (uy * vz - vy * uz) / d, gz = (vy * ux - uy * vx) / d;
        onTriangles(g, [whole[0], whole[k], whole[k + 1]], (piece) => {
            off ||= piece.some((v) => { const over = v[1] - y[0] - gx * (v[0] - a[0]) - gz * (v[2] - a[1]); return over > lift * 0.8 || over < -HOLLOW; });
        });
    }
    if (off) {
        pieces = [];
        onTriangles(g, whole, (q) => pieces.push(q));
        // and what of it is outside the tile, as it is
        let rest = whole;
        if (!inside) for (const [a, c] of [[[x0, z0], [x1, z0]], [[x1, z0], [x1, z1]], [[x1, z1], [x0, z1]], [[x0, z1], [x0, z0]]] as [XZ, XZ][]) {
            const out = side(rest, a, c, -1);
            if (out.length > 2) pieces.push(out);
            rest = side(rest, a, c, 1);
        }
    }
    for (const q of pieces) {
        const ids = q.map((v) => vtx(b, g, v[0], v[2], lift, { r: v[3], g: v[4], b: v[5] }, type, rough, edge));
        for (let k = 1; k + 1 < ids.length; k++) b.triUp(ids[0], ids[k], ids[k + 1]);
    }
}

function disc(b: SurfaceBuilder, g: Grid, p: XZ, r: number, lift: number, col: Tint, type: number, rough: number, edge?: number) {
    laid(b, g, Array.from({ length: 8 }, (_, k): Corner => { const a = (k / 8) * Math.PI * 2; return [p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, col]; }), lift, type, rough, false, edge);
}

function vtx(b: SurfaceBuilder, g: Grid, x: number, z: number, lift: number, col: Tint, type: number, rough: number, edge?: number) {
    const [nx, ny, nz] = normal(g, x, z);
    return b.v(x, sampleGrid(g, x, z) + lift, z, nx, ny, nz, col, x, z, type, rough, edge);
}

const dir = (a: XZ, b: XZ): XZ => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; return [dx / L, dz / L]; };

/** Inserts points so no segment is longer than `step`. */
export function densify(pts: XZ[], step: number): XZ[] {
    const out: XZ[] = [];
    for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 1e-3) continue;
        const n = Math.max(1, Math.ceil(L / step));
        for (let k = 0; k < n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
    }
    out.push(pts[pts.length - 1]);
    return out;
}

// ---------------------------------------------------------------- markings

const LINE_W = 0.1;
const MARK_LIFT = ROAD_LIFT + 0.004;

type Zebra = { q: XZ; t: XZ; w: number; piece: number };

/** The street a crossing point lies on. */
function nearestDrive(drive: Info[], p: XZ): Zebra | null {
    let best: (Zebra & { d: number }) | null = null;
    for (const d of drive) {
        if (d.r.kind === 'service' || d.cls === 1) continue;
        const pts = d.r.pts;
        for (let i = 0; i + 1 < pts.length; i++) {
            const pr = nearestOnSeg(p[0], p[1], pts[i], pts[i + 1]);
            const lim = d.r.width / 2 + 1.5;
            if (pr.d < lim && (!best || pr.d < best.d)) best = { q: pr.q, t: dir(pts[i], pts[i + 1]), w: d.r.width, d: pr.d, piece: d.i };
        }
    }
    return best;
}

function findZebras(t: GenTile, drive: Info[]): Zebra[] {
    const zebras: Zebra[] = [];
    const seen = new Set<string>();
    for (const p of t.props) {
        if (p.kind !== 'crossing' && p.kind !== 'zebra') continue; // zebra: a crossing with no room for its sign
        const base = p.id.replace(/[ab]$/, '');
        if (seen.has(base)) continue;
        seen.add(base);
        const best = nearestDrive(drive, p.p);
        if (!best || zebras.some((z) => Math.hypot(z.q[0] - best.q[0], z.q[1] - best.q[1]) < 3)) continue;
        zebras.push(best);
    }
    return zebras;
}

function markings(t: GenTile, drive: Info[], fc: Field, compat: (a: number, b: number) => boolean, mb: SurfaceBuilder, g: Grid, zebras: Zebra[], tracks: ReturnType<typeof tracksOver>) {
    for (const z of zebras) {
        const n: XZ = [-z.t[1], z.t[0]];
        const bar = 0.5, gap = 0.6, len = STREET.zebraLen;
        const span = z.w - 0.5, count = Math.max(2, Math.floor((span + gap) / (bar + gap)));
        const start = -((count * bar + (count - 1) * gap) / 2) + bar / 2;
        for (let k = 0; k < count; k++) {
            const s = start + k * (bar + gap);
            const cx = z.q[0] + n[0] * s, cz = z.q[1] + n[1] * s;
            stripe(mb, g, [cx - z.t[0] * len / 2, cz - z.t[1] * len / 2], [cx + z.t[0] * len / 2, cz + z.t[1] * len / 2], bar / 2, C.paint);
        }
    }

    const nearZebra = (p: XZ) => zebras.some((z) => Math.hypot(p[0] - z.q[0], p[1] - z.q[1]) < z.w / 2 + 2.5);
    // a marking point is suppressed inside junctions: within another (non-continuing) street
    const segsOf = drive.map((d) => d.r.pts);
    const bbox = drive.map((d) => {
        const m = d.r.width / 2 + FILLET + 0.5;
        const xs = d.r.pts.map((p) => p[0]), zs = d.r.pts.map((p) => p[1]);
        return [Math.min(...xs) - m, Math.min(...zs) - m, Math.max(...xs) + m, Math.max(...zs) + m];
    });
    const inJunction = (p: XZ, self: Info, margin: number) => {
        if (fc.at(p[0], p[1]) > -0.15) return true;
        for (const o of drive) {
            if (o.i === self.i) continue;
            const bb = bbox[o.i];
            if (p[0] < bb[0] || p[0] > bb[2] || p[1] < bb[1] || p[1] > bb[3]) continue;
            const pts = segsOf[o.i];
            for (let i = 0; i + 1 < pts.length; i++) {
                const pr = nearestOnSeg(p[0], p[1], pts[i], pts[i + 1]);
                if (pr.d >= o.r.width / 2 + margin) continue;
                if (!compat(o.i, self.i)) return true;
                // continuing piece of the same street: only a junction if it heads off at an angle
                const a = dir(pts[i], pts[i + 1]);
                const sp = nearestDir(segsOf[self.i], p);
                if (Math.abs(a[0] * sp[0] + a[1] * sp[1]) < 0.85) return true;
            }
        }
        return false;
    };

    // where the asphalt is laid out by hand (pipeline area-fixes.ts) it is wider than the street: a line
    // along the street's edge would run out in the middle of it
    const wide = t.areas.filter((a) => a.kind === 'bus_station' && a.id.startsWith('fix:') && !a.id.includes('under-median'));
    const astray = (p: XZ) => fc.at(p[0], p[1]) < -0.6 && wide.some((a) => inRing(p, a.ring));

    // a gravel road has the tracks of what drives on it; they go on into the next piece of it, and into the next tile
    const { minX, maxX, minZ, maxZ } = t.bounds, outside = ([x, z]: XZ) => Math.max(minX - x, x - maxX, minZ - z, z - maxZ);
    for (const d of drive) if (d.cls === 1) wheelTracks(mb, g, d.r.edge, d.r.pts, d.r.width, MARK_LIFT, (p) => outside(p) < 1.5 && !nearZebra(p) && !inJunction(p, d, 1),
        (p) => outside(p) > -1.5 || drive.some((o) => o !== d && o.cls === 1 && compat(o.i, d.i) && [o.r.pts[0], o.r.pts[o.r.pts.length - 1]].some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.2)));

    for (const d of drive) {
        const r = d.r;
        if (r.kind === 'service' || r.kind === 'living_street' || r.kind === 'track' || d.cls !== 0) continue;
        if ((r as { unmarked?: boolean }).unmarked) continue; // lane_markings=no (Handverksgatan)
        const major = MAJOR.has(r.kind);
        const lanes = Math.max(1, r.lanes ?? (r.oneway ? 1 : 2));
        const w = r.width;
        const col = major ? C.paint : C.paintWorn;
        const lines: { off: number; dash: number; gap: number; margin: number }[] = [];
        if (major) {
            const [dash, gap] = d.kerb ? [0, 0] : [1, 2];
            lines.push({ off: w / 2 - 0.3, dash, gap, margin: FILLET }, { off: -(w / 2 - 0.3), dash, gap, margin: FILLET });
        }
        // on-street parking: a solid line between the row of parked cars and the traffic
        // (Street View, Södra Torggatan); right = right of the way's direction
        const park = (r as { parking?: string }).parking;
        if (park && w >= 6) {
            const bay = 2.2;
            if (park === 'both' || park === 'right') lines.push({ off: w / 2 - bay, dash: 0, gap: 0, margin: 1 });
            if (park === 'both' || park === 'left') lines.push({ off: -(w / 2 - bay), dash: 0, gap: 0, margin: 1 });
        }
        if (!r.roundabout) {
            if (!r.oneway && lanes >= 2 && (major || r.kind === 'unclassified' || w >= 7)) {
                const [dash, gap] = major || r.kind === 'unclassified' ? [3, 9] : [1, 2];
                lines.push({ off: 0, dash, gap, margin: 1 });
                if (lanes >= 4) for (const k of [-1, 1]) lines.push({ off: (k * w) / 4, dash: 3, gap: 9, margin: 1 });
            } else if (r.oneway && lanes > 1) {
                for (let i = 1; i < lanes; i++) lines.push({ off: -w / 2 + (i * w) / lanes, dash: 3, gap: 9, margin: 1 });
            }
        }
        for (const ln of lines) {
            const path = ln.off ? offsetPolyline(r.pts, ln.off) : r.pts;
            const cum = [0];
            for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
            const total = cum[cum.length - 1];
            const at = (s: number): XZ => {
                let i = 1;
                while (i < cum.length - 1 && cum[i] < s) i++;
                const f = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
                return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * f, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * f];
            };
            // pieces reach a little into the next tiles (pipeline build.ts): paint only our own part
            const mine = (p: XZ) => p[0] >= t.bounds.minX && p[0] <= t.bounds.maxX && p[1] >= t.bounds.minZ && p[1] <= t.bounds.maxZ;
            const ok = (p: XZ) => mine(p) && !nearZebra(p) && trackAt(tracks, ...p) < 1 && !inJunction(p, d, ln.margin) && !(ln.margin === FILLET && astray(p));
            const period = ln.dash ? ln.dash + ln.gap : total;
            for (let s0 = ln.dash ? ln.gap / 2 : 0; s0 < total; s0 += period) {
                const s1 = Math.min(total, s0 + (ln.dash || total));
                // (no dash that a level crossing's slabs cover a part of)
                if (ln.dash && !r.bridge && !r.tunnel && t.rails.some((r) => [0, 0.25, 0.5, 0.75, 1].some((f) => lineDist(r.pts, ...at(s0 + (s1 - s0) * f)) < 1.6))) continue;
                // sample the dash; keep only runs outside junctions / crossings
                const n = Math.max(1, Math.ceil((s1 - s0) / 0.5));
                let run: XZ[] = [];
                for (let k = 0; k <= n + 1; k++) {
                    const p = k <= n ? at(s0 + ((s1 - s0) * k) / n) : null;
                    if (p && ok(p)) { run.push(p); continue; }
                    // not the last bit of a dash cut off at a crossing (the tile's edge cuts cleanly)
                    if ((run.length - 1) * ((s1 - s0) / n) > 0.4 * Math.min(ln.dash, 2) || (run.length > 1 && !(run.length > n) && run.some((q) => Math.min(q[0] - t.bounds.minX, t.bounds.maxX - q[0], q[1] - t.bounds.minZ, t.bounds.maxZ - q[1]) < 1))) {
                        for (let j = 1; j < run.length; j++) stripe(mb, g, run[j - 1], run[j], LINE_W / 2, col);
                    }
                    run = [];
                }
            }
        }
    }
}

/** Flat paint quad from a to b, half width hw, draped on the terrain. */
function stripe(b: SurfaceBuilder, g: Grid, a: XZ, c: XZ, hw: number, col: Tint) {
    const P = densify([a, c], 1.25);
    const [tx, tz] = dir(a, c), ox = -tz * hw, oz = tx * hw;
    let prev: [number, number] | null = null;
    for (const p of P) {
        const [nx, ny, nz] = normal(g, p[0], p[1]);
        const l = b.v(p[0] - ox, sampleGrid(g, p[0] - ox, p[1] - oz) + MARK_LIFT, p[1] - oz, nx, ny, nz, col, p[0], p[1], SURF.paint, 0.7);
        const r = b.v(p[0] + ox, sampleGrid(g, p[0] + ox, p[1] + oz) + MARK_LIFT, p[1] + oz, nx, ny, nz, col, p[0], p[1], SURF.paint, 0.7);
        if (prev) { b.triUp(prev[0], prev[1], r); b.triUp(prev[0], r, l); }
        prev = [l, r];
    }
}

function nearestDir(pts: XZ[], p: XZ): XZ {
    let best = Infinity, d: XZ = [1, 0];
    for (let i = 0; i + 1 < pts.length; i++) { const pr = nearestOnSeg(p[0], p[1], pts[i], pts[i + 1]); if (pr.d < best) { best = pr.d; d = dir(pts[i], pts[i + 1]); } }
    return d;
}

/** Offsets a polyline sideways by d metres (positive = right of travel, in x/z with z down-screen). */
export function offsetPolyline(pts: XZ[], d: number): XZ[] {
    const out: XZ[] = [];
    for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
        out.push([pts[i][0] - (dz / L) * d, pts[i][1] + (dx / L) * d]);
    }
    return out;
}

/** Splits the triangle (a, b, c) at its longest edge until no edge is longer than `most`, and hands each piece on. */
export function drape(a: XZ, b: XZ, c: XZ, most: number, put: (a: XZ, b: XZ, c: XZ) => void) {
    const d = (p: XZ, q: XZ) => Math.hypot(p[0] - q[0], p[1] - q[1]), ab = d(a, b), bc = d(b, c), ca = d(c, a), m = Math.max(ab, bc, ca);
    if (m <= most) { put(a, b, c); return; }
    const mid = (p: XZ, q: XZ): XZ => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    if (m === ab) { const e = mid(a, b); drape(a, e, c, most, put); drape(e, b, c, most, put); }
    else if (m === bc) { const e = mid(b, c); drape(a, b, e, most, put); drape(a, e, c, most, put); }
    else { const e = mid(c, a); drape(a, b, e, most, put); drape(e, b, c, most, put); }
}
