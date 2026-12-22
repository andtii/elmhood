// Works: an industrial or commercial building (a hall, a workshop, a low office block) from a short
// description: its walls round the footprint in bands of cladding by height, a flat or a low gabled
// roof, and the openings each wall gets. The street side is found from a point in the street, so a
// building says "ribbon windows on the front" instead of numbering its walls.
import { Color } from 'three';
import { frameBox, LocalFrame } from '../hand.ts';
import { MeshBuilder } from '../mesh-builder.ts';
import type { GenBuilding } from '../types.ts';
import { bigDoor } from './big-door.ts';
import { CladWall } from './clad-wall.ts';
import { flatRoof } from './flat-roof.ts';
import { footprintUV } from './footprint-uv.ts';
import { glaze } from './glaze.ts';
import type { Site } from './site.ts';

export type Skin = 'metal' | 'panels' | 'render' | 'brick' | 'timber';
/** A band of cladding from y0 to y1 (metres above the base; the lowest starts at the ground). */
export type Band = { y0: number; y1: number; skin: Skin; colour: Color; pw?: number; ph?: number };
export type WorksRoof =
    | { kind: 'flat'; colour: Color; fascia: Color; under?: Color; over?: number; thick?: number }
    | { kind: 'gable'; pitch: number; colour: Color; fascia: Color; gable?: Color; over?: number };
/** Which way a wall faces, seen from the street: front faces it, back away, left and right as you look at the front. */
export type Side = 'front' | 'back' | 'left' | 'right';

export type WorksOptions = {
    /** the top of the walls above the base */
    eave: number;
    /** the cladding, the same on every wall or chosen per wall */
    bands: Band[] | ((w: CladWall, side: Side, i: number) => Band[]);
    roof: WorksRoof;
    /** a world point (x, z) in the street the building faces */
    street: [number, number];
    /** the ground floor above the base (default: the mean ground round the footprint, as the base is its highest) */
    floor?: number;
    /** puts the openings in a wall (before its cladding is cut round them) */
    open?: (w: CladWall, side: Side, i: number) => void;
};

/** The walls of a works building, as CladWalls (metal, panels, render, brick, boards). */
function cladRing(m: MeshBuilder, f: LocalFrame, ring: [number, number][]) {
    return ring.map((p, i) => {
        const q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        const tu = (q[0] - p[0]) / L, tv = (q[1] - p[1]) / L;
        return new CladWall(m, f, p[0], p[1], tu, tv, -tv, tu, L);
    });
}

/** Front, back, left or right: by the wall's outward normal against the way to the street. */
export function sideOf(f: LocalFrame, w: CladWall, street: [number, number]): Side {
    const [cx, , cz] = f.P(0, 0, 0), [nx, , nz] = f.N(w.nu, w.nv, 0);
    const dx = street[0] - cx, dz = street[1] - cz, l = Math.hypot(dx, dz) || 1;
    const along = (nx * dx + nz * dz) / l, across = (nx * -dz + nz * dx) / l;
    if (Math.abs(along) >= Math.abs(across)) return along > 0 ? 'front' : 'back';
    // looking at the front from the street (towards -d), the left hand is towards +(dz, -dx)
    return across < 0 ? 'left' : 'right';
}

function skin(w: CladWall, a0: number, a1: number, b: Band, y0: number) {
    const y1 = b.y1;
    if (y1 - y0 < 1e-3) return;
    if (b.skin === 'metal') w.metal(a0, a1, y0, y1, b.colour);
    else if (b.skin === 'panels') w.panels(a0, a1, y0, y1, b.colour, b.pw ?? 1.2, b.ph ?? 0.6);
    else if (b.skin === 'brick') w.brick(a0, a1, y0, y1, b.colour);
    else if (b.skin === 'timber') w.timber(a0, a1, y0, y1, b.colour);
    else w.plain(a0, a1, y0, y1, b.colour);
}

/** A low gabled roof over the building's oriented box, its ridge along the long axis. */
function gableRoof(m: MeshBuilder, f: LocalFrame, g: GenBuilding, eave: number, r: Extract<WorksRoof, { kind: 'gable' }>, top: Color) {
    const L = g.obb.len / 2, W = g.obb.wid / 2, o = r.over ?? 0.4, k = r.pitch;
    const ridge = eave + W * k, low = eave - o * k;
    for (const d of [-1, 1]) {
        const n = f.N(0, d * k, 1);
        m.quad(f.P(-L - o, 0, ridge), f.P(L + o, 0, ridge), f.P(L + o, d * (W + o), low), f.P(-L - o, d * (W + o), low), r.colour, n);
        // the boards along the eave and up the gables
        frameBox(m, f, -L - o, L + o, d * (W + o) - 0.06, d * (W + o) + 0.06, low - 0.22, low + 0.04, r.fascia);
    }
    for (const e of [-1, 1]) {
        const u = e * L, n = f.N(e, 0, 0), c = r.gable ?? top;
        m.tri(f.P(u, -W, eave), f.P(u, W, eave), f.P(u, 0, ridge), c, n);
        m.tri(f.P(u, W, eave), f.P(u, -W, eave), f.P(u, 0, ridge), c, f.N(-e, 0, 0));
        for (const d of [-1, 1]) {
            const a: [number, number, number] = f.P(u + e * o, 0, ridge + 0.04), b: [number, number, number] = f.P(u + e * o, d * (W + o), low + 0.04);
            m.quad(a, b, [b[0], b[1] - 0.24, b[2]], [a[0], a[1] - 0.24, a[2]], r.fascia, n);
        }
    }
}

/**
 * Draws a works building into the site. Every height in the options, and in the walls handed to
 * `open`, is above its ground floor (`floor`). Returns the frame at that floor (for anything else the
 * building has), where its walls start below it (`low`), and its walls (already done) with their sides.
 */
export function works(s: Site, o: WorksOptions) {
    const fl = o.floor ?? Math.round((s.ring.reduce((t, [u, v]) => t + s.ground(u, v), 0) / s.ring.length) * 10) / 10;
    const f = new LocalFrame(s.f.cx, s.f.cz, s.f.angle, s.f.base + fl), low = s.low - fl;
    const walls = cladRing(s.m, f, s.ring);
    // the floor is at the mean ground, so on the high side a door on it would have its foot in the ground
    for (const w of walls) w.stands = (a, wd) => Math.max(0, ...[-0.5, 0, 0.5].map((k) => s.gnd(w, a + k * wd, 0.4) - fl + 0.03));
    const out = walls.map((w, i) => ({ w, side: sideOf(f, w, o.street), i }));
    let top: Band | undefined;
    for (const x of out) {
        if (x.w.len > 1.2) o.open?.(x.w, x.side, x.i);
        const bands = [...(typeof o.bands === 'function' ? o.bands(x.w, x.side, x.i) : o.bands)].sort((p, q) => p.y0 - q.y0);
        bands.forEach((b, k) => skin(x.w, 0, x.w.len, b, k === 0 ? low : b.y0));
        for (const b of bands) if (!top || b.y1 > top.y1) top = b;
        x.w.done();
    }
    const topCol = top?.colour ?? new Color('#cccccc');
    if (o.roof.kind === 'flat') flatRoof(s.m, f, s.ring, o.eave, o.roof.over ?? 0.12, o.roof.thick ?? 0.35, o.roof.colour, o.roof.under ?? o.roof.fascia, o.roof.fascia);
    else {
        flatRoof(s.m, f, s.ring, o.eave - 0.02, 0, 0.02, o.roof.colour, o.roof.colour, topCol);
        gableRoof(s.m, f, s.g, o.eave, o.roof, topCol);
    }
    return { f, low, floor: fl, walls: out };
}

/** The world point (x, z) in the middle of a wall: to tell walls apart by where they are. */
export function midOf(w: CladWall): [number, number] {
    const [x, , z] = w.at(w.len / 2, 0);
    return [x, z];
}

/** A world point (x, z) in a frame's (u, v). */
export function uvOf(f: LocalFrame, x: number, z: number): [number, number] {
    const dx = x - f.cx, dz = z - f.cz;
    return [dx * f.c + dz * f.s, -dx * f.s + dz * f.c];
}

// ---- openings: the few kinds an industrial street has

/** A ribbon of windows from a0 to a1 at y, h high: panes `pane` wide with a frame between. */
export function ribbon(w: CladWall, a0: number, a1: number, y: number, h: number, frame: Color, pane = 1.5) {
    const n = Math.max(1, Math.round((a1 - a0) / pane)), wd = (a1 - a0) / n;
    for (let i = 0; i < n; i++) glaze(w, a0 + wd * (i + 0.5), y, wd - 0.02, h, { frame, fw: 0.06, depth: 0.08 });
}

/** n windows evenly along a wall (or a0..a1), each wd x h at sill y. */
export function windowSet(w: CladWall, n: number, y: number, wd: number, h: number, frame: Color, a0 = 0, a1 = w.len, cols = 1) {
    const step = (a1 - a0) / n;
    for (let i = 0; i < n; i++) glaze(w, a0 + step * (i + 0.5), y, wd, h, { frame, cols, fw: 0.07 });
}

/** n roller doors evenly along a0..a1, each wd x h, standing at y (left out: on the floor, or on the ground where that is higher). */
export function rollers(w: CladWall, n: number, wd: number, h: number, colour: Color, a0 = 0, a1 = w.len, y?: number) {
    const step = (a1 - a0) / n;
    for (let i = 0; i < n; i++) { const a = a0 + step * (i + 0.5); bigDoor(w, a, y ?? w.stands?.(a, wd) ?? 0, wd, h, colour); }
}

/** A plain steel or glazed door at a, standing at y (left out: as `rollers`). */
export function steelDoor(w: CladWall, a: number, colour: Color, wd = 1, h = 2.1, glazed = 0, y = w.stands?.(a, wd) ?? 0) {
    w.door(a, y, wd, h, { colour, casing: colour, casingW: 0.06, double: wd > 1.4, glazed, sash: colour, crown: false });
}

/** A painted stripe across a0..a1 at y, h high, standing just off the cladding. */
export function stripe(w: CladWall, a0: number, a1: number, y: number, h: number, colour: Color) {
    w.block(a0, a1, y, y + h, 0, 0.015, colour);
}

/** What collides: the footprint as a solid as high as its walls (to a gabled roof's ridge, if any). */
export function worksCollider(g: GenBuilding, eave: number, pitch = 0) {
    const m = new MeshBuilder(), ring = footprintUV(g), f = LocalFrame.of(g), c = new Color(0, 0, 0);
    // the floor isn't known here (no ground): halfway between the lowest and the highest ground
    const top = ((g.ground ?? g.base) - g.base) / 2 + eave + (pitch * g.obb.wid) / 2;
    ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length];
        m.quad(f.P(p[0], p[1], (g.ground ?? g.base) - g.base - 1), f.P(q[0], q[1], (g.ground ?? g.base) - g.base - 1), f.P(q[0], q[1], top), f.P(p[0], p[1], top), c);
        m.tri(f.P(0, 0, top), f.P(p[0], p[1], top), f.P(q[0], q[1], top), c);
    });
    return m.trimesh();
}
