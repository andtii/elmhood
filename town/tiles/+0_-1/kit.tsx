// What the hand-detailed buildings of tile +0_-1 share: a House is a building's site with walls of
// its own making (CladWall: render, brick, panels, boards), and detail() makes a building component
// out of a function that draws one. A few parts of houses follow.
// Heights are metres above the building's base.
import { Color } from 'three';
import {
    CladWall, FacadeStyle, endFace, frameBox, gableRoof, glaze,
    type LocalFrame, type MeshBuilder, type SignSheet, type Site, type TileWall, type Wall,
} from '@elmhood/town-kit';
import { detail as siteDetail } from '../../../apps/client/src/world/detailKit.tsx';

export type UV = [number, number];
export const col = (hex: string) => new Color(hex);

export class House {
    /** u along the footprint's box, v across it */
    readonly f: LocalFrame;
    readonly m: MeshBuilder;
    readonly signs: SignSheet;
    /** the footprint, and one wall for each of its edges */
    readonly ring: UV[];
    readonly walls: CladWall[];
    /** below the ground everywhere along the walls */
    readonly low: number;
    private readonly more: TileWall[] = [];

    constructor(private readonly site: Site) {
        this.f = site.f; this.m = site.m; this.signs = site.signs; this.ring = site.ring; this.low = site.low;
        this.walls = this.round(this.ring);
    }
    /** Ground height at (u, v). */
    ground = (u: number, v: number) => this.site.ground(u, v);
    /** Ground height in front of wall w at a. */
    gnd = (w: Wall, a: number, out = 0.6) => this.ground(...w.uv(a, out));
    /** A wall from (u0, v0) to (u1, v1), facing left of that way (as the edges of a footprint do). */
    wall(p: UV, q: UV): CladWall {
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, tu = (q[0] - p[0]) / L, tv = (q[1] - p[1]) / L;
        const w = new CladWall(this.m, this.f, p[0], p[1], tu, tv, -tv, tu, L);
        this.more.push(w);
        return w;
    }
    /** One wall per edge of a ring. */
    round(ring: UV[]) { return ring.map((p, i) => this.wall(p, ring[(i + 1) % ring.length])); }
    /** The longest wall facing (nu, nv). */
    facing(nu: number, nv: number) { return this.walls.filter((w) => w.nu * nu + w.nv * nv > 0.9).sort((p, q) => q.len - p.len)[0]; }
    /** The wall nearest the world point (x, z), and how far along it the point is. */
    near(x: number, z: number, list: CladWall[] = this.walls) {
        const { w, a } = this.site.near(x, z, list);
        return { w: w as CladWall, a };
    }
    finish() { for (const w of this.more) w.done(); }
}

/** A building.tsx's default export: `draw` fills the house's MeshBuilder and signs. */
/** A building of this tile; a draw that is a generator (`function* (h) { …; yield; … }`) is built a
 *  part a frame (world/steps.ts). */
export const detail = (name: string, draw: (h: House) => void | Generator) => siteDetail(name, function* (s) {
    const h = new House(s);
    const parts = draw(h);
    if (parts) yield* parts;
    h.finish();
});

/** Evenly spaced places along [a0, a1], about `gap` apart, half a gap in from the ends. */
export function spread(a0: number, a1: number, gap: number): number[] {
    const n = Math.max(1, Math.round((a1 - a0) / gap)), d = (a1 - a0) / n;
    return Array.from({ length: n }, (_, i) => a0 + (i + 0.5) * d);
}

/** The seed of a window: what is behind it, and when its light is on. */
export const seedAt = (w: Wall, a: number, y: number) => Math.abs((a * 7.31 + y * 3.7 + w.ou * 1.7 + w.ov * 0.9) % 1);

/** A window of `cols` lights under a stone head: few triangles. */
export function flatWindow(w: Wall, a: number, y: number, wd: number, h: number, o: { frame: Color; stone: Color; cols?: number; head?: Color }) {
    glaze(w, a, y, wd, h, { frame: o.frame, reveal: o.stone, cols: o.cols ?? 2, depth: 0.1, seed: seedAt(w, a, y) });
    w.block(a - wd / 2 - 0.06, a + wd / 2 + 0.06, y - 0.07, y, -0.1, 0.06, o.stone);
    if (o.head) w.block(a - wd / 2 - 0.1, a + wd / 2 + 0.1, y + h, y + h + 0.22, 0, 0.03, o.head);
}

/** A glazed shop door on the ground (or on `floor`), with a light over it up to `top`. */
export function shopDoor(h: House, w: Wall, a: number, top: number, frame: Color, o: { wd?: number; floor?: number; double?: boolean } = {}) {
    const y = o.floor ?? h.gnd(w, a, 0.8) + 0.04, wd = o.wd ?? 1.1, dh = Math.min(2.15, top - y - 0.1);
    w.door(a, y, wd, dh, { colour: frame, casing: frame, casingW: 0.07, glazed: 0.84, sash: frame, crown: false, fanlight: Math.max(0, top - y - dh), double: o.double });
    w.block(a - wd / 2 - 0.1, a + wd / 2 + 0.1, y - 0.6, y - 0.005, -0.1, 0.35, STONE);
}

/** Shop windows from a0 to a1, each about `bay` wide, `riser` above the ground, up to `top`; none by the doors. */
export function shopWindows(h: House, w: Wall, a0: number, a1: number, top: number, frame: Color, o: { bay?: number; riser?: number; doors?: number[] } = {}) {
    const bay = o.bay ?? 2.1, b = (a1 - a0) / Math.max(1, Math.round((a1 - a0) / bay));
    for (const a of spread(a0, a1, bay)) {
        let p = a - b / 2 + 0.08, q = a + b / 2 - 0.08;
        for (const d of o.doors ?? []) if (d + 0.7 > p && d - 0.7 < q) { if (d < a) p = Math.max(p, d + 0.72); else q = Math.min(q, d - 0.72); }
        if (q - p < 0.45) continue;
        const c = (p + q) / 2, y = h.gnd(w, c) + (o.riser ?? 0.45);
        if (top - y > 0.5) glaze(w, c, y, q - p, top - y, { frame, cols: q - p > 2.4 ? 2 : 1, fw: 0.06, seed: 0.15 + 0.3 * seedAt(w, c, 1) });
    }
}

export const STONE = col('#8f8c86');

/** A chimney through a roof at (u, v): a shaft with a cap. */
export function chimney(h: House, u: number, v: number, y0: number, y1: number, colour: Color, hu = 0.4, hv = 0.3) {
    frameBox(h.m, h.f, u - hu, u + hu, v - hv, v + hv, y0, y1, colour);
    frameBox(h.m, h.f, u - hu - 0.06, u + hu + 0.06, v - hv - 0.06, v + hv + 0.06, y1, y1 + 0.1, colour.clone().multiplyScalar(0.6));
}

/** Steps and a landing up to a door at a on wall w whose sill is at y. */
export function stoop(h: House, w: Wall, a: number, y: number, wd = 1.7, colour = STONE, deep = 1.0) {
    const g = h.gnd(w, a, deep + 0.3), n = Math.max(1, Math.round((y - g) / 0.17));
    for (let i = 0; i < n; i++) w.block(a - wd / 2, a + wd / 2, g - 0.3, y - (i * (y - g)) / n, 0, deep + 0.3 * i, colour);
}

export type Tiled = {
    /** ridge along u from u0 to u1, its walls at v0 and v1 */
    u0: number; u1: number; v0: number; v1: number;
    eave: number; pitch: number; colour: Color; trim: Color; over?: number; gableOver?: number;
};

/** A tiled gable roof over a rectangle of the house, ridge along u; returns the ridge's height and its middle v. */
export function tiledRoof(h: House, o: Tiled) {
    const vc = (o.v0 + o.v1) / 2, W = (o.v1 - o.v0) / 2, ridge = o.eave + W * o.pitch, go = o.gableOver ?? 0.25;
    gableRoof(h.m, h.f.sub(0, vc, 0), { u0: o.u0, u1: o.u1, W, eave: o.eave, ridge, over: o.over ?? 0.45, gableOver: [go, go], thick: 0.16, colour: o.colour, under: o.trim, fascia: o.trim, steps: 0.9 });
    return { ridge, vc, W };
}

/** The wall of a gable at u, facing du, from the eaves up to the ridge: rendered, or brick. */
export function gableEnd(h: House, u: number, du: 1 | -1, vc: number, W: number, eave: number, ridge: number, colour: Color, brick = false) {
    endFace(h.m, h.f, u, du, [[vc - W, eave], [vc + W, eave], [vc, ridge]], colour, brick ? FacadeStyle.Brick : FacadeStyle.None);
}
