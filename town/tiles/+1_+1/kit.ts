// Shared parts for the hand-detailed buildings of tile +1_+1. What tile +0_+0 already has is
// re-exported from here, so a building in this tile imports from this file only.
import { BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three';
import { FacadeStyle, LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, type FacadeVertex, type GenBuilding, type V3 } from '@elmhood/town-kit';
import { TileWall, awning, barRail, clipU, downpipe, flatRoof, footprintUV, hipRoof, outbuilding, ringWalls, steps, wallFan } from '@elmhood/town-kit';
export { TileWall, awning, barRail, clipU, downpipe, flatRoof, footprintUV, hipRoof, outbuilding, ringWalls, steps, wallFan };

export type UV = [number, number];
type HeightAt = (x: number, z: number) => number;

/**
 * A wall whose plain surfaces get the unevenness of render from the building shader (an "office"
 * wall too short for windows, far above its plinth and far below its eaves: cladding only), and
 * whose brick and panels keep within their own height round the windows.
 */
export class CladWall extends TileWall {
    private readonly seed = Math.abs((this.ou * 0.137 + this.ov * 0.311) % 1);
    private readonly how = new Map<Color, [number, number, number]>();
    private clad = (a: number, y: number, col?: Color): FacadeVertex => {
        const [style, p, q] = (col && this.how.get(col)) ?? [FacadeStyle.Office, 1, -1];
        return [a, style === FacadeStyle.Brick ? y : y + 10, p, q, style, 3, 1000, this.seed];
    };
    /** Like Wall.brick and Wall.panels, but within their own height, as TileWall's plain surfaces are. */
    override brick(a0: number, a1: number, y0: number, y1: number, col: Color) { this.how.set(col, [FacadeStyle.Brick, this.len, -1]); this.plain(a0, a1, y0, y1, col); }
    override panels(a0: number, a1: number, y0: number, y1: number, col: Color, pw = 1.2, ph = 0.6) { this.how.set(col, [FacadeStyle.Panels, pw, ph]); this.plain(a0, a1, y0, y1, col); }
    /** Ribbed sheet metal. */
    metal(a0: number, a1: number, y0: number, y1: number, col: Color) { this.how.set(col, [FacadeStyle.Industrial, 1, -1]); this.plain(a0, a1, y0, y1, col); }
    /** Upright wooden boards. */
    timber(a0: number, a1: number, y0: number, y1: number, col: Color) { this.how.set(col, [FacadeStyle.Boards, 1, -1]); this.plain(a0, a1, y0, y1, col); }
    override rect(a0: number, a1: number, y0: number, y1: number, out: number, col: Color, fv?: (a: number, y: number) => FacadeVertex, m = this.m) {
        super.rect(a0, a1, y0, y1, out, col, fv ?? (out === 0 ? (a, y) => this.clad(a, y, col) : undefined), m);
    }
    /** A clad triangle or other gable piece: points (a, y) on the wall's face. */
    tri(p: UV, q: UV, r: UV, col: Color, out = 0) {
        this.m.tri(this.at(p[0], p[1], out), this.at(q[0], q[1], out), this.at(r[0], r[1], out), col, this.n, this.clad(...p, col), this.clad(...q, col), this.clad(...r, col));
    }
}

/** A building under construction: its frame, its mesh, its walls and the ground round it. */
export class Site {
    readonly f: LocalFrame;
    readonly m = new MeshBuilder();
    readonly signs = new SignSheet();
    readonly ring: UV[];
    /** the lowest ground along the footprint, a little deeper (walls start here) */
    readonly low: number;
    readonly walls: CladWall[] = [];
    constructor(readonly g: GenBuilding, private readonly heightAt: HeightAt) {
        this.f = LocalFrame.of(g);
        this.ring = footprintUV(g);
        this.low = Math.min(...this.ring.map(([u, v]) => this.ground(u, v))) - 0.4;
    }
    /** Ground height at (u, v), above the base. */
    ground = (u: number, v: number) => { const [x, , z] = this.f.P(u, v, 0); return this.heightAt(x, z) - this.g.base; };
    /** Ground in front of a wall at a. */
    groundAt = (w: TileWall, a: number, out = 0.6) => this.ground(...w.uv(a, out));
    /** One wall per edge of a ring (the footprint's by default). */
    raise(ring: UV[] = this.ring) {
        const made = ring.map((p, i) => {
            const q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
            const tu = (q[0] - p[0]) / L, tv = (q[1] - p[1]) / L;
            return new CladWall(this.m, this.f, p[0], p[1], tu, tv, -tv, tu, L);
        });
        this.walls.push(...made);
        return made;
    }
    /** How far along wall w the world point (x, z) is. */
    along(w: TileWall, x: number, z: number) {
        const dx = x - this.f.cx, dz = z - this.f.cz, { c, s } = this.f;
        return (dx * c + dz * s - w.ou) * w.tu + (-dx * s + dz * c - w.ov) * w.tv;
    }
    /** The wall nearest the world point (x, z), and how far along it the point is. */
    wallBy(x: number, z: number, walls = this.walls) {
        let best = walls[0], bd = Infinity;
        for (const w of walls) {
            const a = Math.max(0, Math.min(w.len, this.along(w, x, z))), p = w.at(a, 0);
            const d = Math.hypot(p[0] - x, p[2] - z);
            if (d < bd) { bd = d; best = w; }
        }
        return { w: best, a: this.along(best, x, z) };
    }
    /** The finished building: one mesh for the walls and roofs, one for the signs. */
    finish(name: string) {
        for (const w of this.walls) w.done();
        const geo = this.m.geometry(), mat = createBuildingMaterial();
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = name;
        const group = new Group();
        group.add(mesh);
        const sign = this.signs.build();
        if (sign) group.add(sign);
        return { group, dispose: () => { geo.dispose(); mat.dispose(); this.signs.dispose(); } };
    }
}

export type GlazeOptions = {
    frame: Color;
    /** the reveal round it (default: the frame's colour) */
    reveal?: Color;
    /** upright divisions, and horizontal ones */
    cols?: number; rows?: number;
    /** frame and bar widths */
    fw?: number; bar?: number;
    depth?: number;
    sill?: Color;
    seed?: number;
};

/** A window (or any glazed opening) with few triangles: a pane set back in the wall, flat frames. */
export function glaze(w: TileWall, a: number, y: number, wd: number, h: number, o: GlazeOptions) {
    const a0 = a - wd / 2, a1 = a + wd / 2, y1 = y + h, d = o.depth ?? 0.12, fw = o.fw ?? 0.07, bar = (o.bar ?? 0.05) / 2;
    const col = o.reveal ?? o.frame, fo = -d + 0.03;
    w.holes.push([a0, a1, y, y1]);
    const seed = o.seed ?? Math.abs((a * 7.31 + y * 3.7) % 1);
    w.pane(a0, a1, y, y1, -d, seed);
    const { m, at } = w;
    m.quad(at(a0, y, 0), at(a0, y1, 0), at(a0, y1, -d), at(a0, y, -d), col, w.f.N(w.tu, w.tv, 0));
    m.quad(at(a1, y, 0), at(a1, y1, 0), at(a1, y1, -d), at(a1, y, -d), col, w.f.N(-w.tu, -w.tv, 0));
    m.quad(at(a0, y1, 0), at(a1, y1, 0), at(a1, y1, -d), at(a0, y1, -d), col, [0, -1, 0]);
    if (!o.sill) m.quad(at(a0, y, 0), at(a1, y, 0), at(a1, y, -d), at(a0, y, -d), col, [0, 1, 0]);
    w.rect(a0, a0 + fw, y, y1, fo, o.frame);
    w.rect(a1 - fw, a1, y, y1, fo, o.frame);
    w.rect(a0 + fw, a1 - fw, y1 - fw, y1, fo, o.frame);
    w.rect(a0 + fw, a1 - fw, y, y + fw, fo, o.frame);
    const cols = o.cols ?? 1, rows = o.rows ?? 1;
    for (let i = 1; i < cols; i++) { const x = a0 + (wd * i) / cols; w.rect(x - bar, x + bar, y + fw, y1 - fw, fo, o.frame); }
    for (let i = 1; i < rows; i++) { const q = y + (h * i) / rows; w.rect(a0 + fw, a1 - fw, q - bar, q + bar, fo, o.frame); }
    if (o.sill) w.block(a0 - 0.04, a1 + 0.04, y - 0.06, y, -d, 0.06, o.sill);
}

/** A shop's door: glazed, standing on the ground (or on `floor`), with a glazed light over it up to `top`. */
export function shopDoor(s: Site, w: TileWall, a: number, top: number, frame: Color, o: { wd?: number; floor?: number; double?: boolean } = {}) {
    const y = o.floor ?? s.groundAt(w, a, 0.8) + 0.04, wd = o.wd ?? 1.15, h = Math.min(2.2, top - y);
    w.door(a, y, wd, h, { colour: frame, casing: frame, casingW: 0.07, glazed: 0.86, sash: frame, crown: false, fanlight: Math.max(0, top - y - h), double: o.double });
    w.block(a - wd / 2 - 0.1, a + wd / 2 + 0.1, y - 0.5, y - 0.005, -0.1, 0.35, STONE);
}

export const STONE = new Color('#8f8c86');

export type BalconyOptions = {
    slab: Color; rail: Color;
    /** upright bars instead of a solid panel */
    bars?: boolean;
    /** glass from the rail up to this height (an enclosed balcony) */
    glass?: number;
    depth?: number;
    railH?: number;
};

/** A balcony on wall w centred at a, its floor at y: slab, rail, and glazing above the rail. */
export function balcony(w: TileWall, a: number, wd: number, y: number, o: BalconyOptions) {
    const D = o.depth ?? 1.4, a0 = a - wd / 2, a1 = a + wd / 2, h = o.railH ?? 1.05;
    w.block(a0, a1, y - 0.16, y, 0, D, o.slab);
    if (o.bars) {
        barRail(w, a0, a1, y, h, D - 0.03, o.rail, 0.14, wd / 2);
        for (const e of [a0, a1 - 0.04]) { w.block(e, e + 0.04, y + h - 0.05, y + h, 0, D, o.rail); for (let d = 0.2; d < D; d += 0.2) w.block(e + 0.01, e + 0.03, y, y + h, d, d + 0.02, o.rail); }
    } else {
        // thin panels with both sides: the far one is seen from the neighbour's end
        w.block(a0, a1, y + 0.05, y + h, D - 0.05, D, o.rail);
        for (const e of [a0, a1 - 0.04]) w.block(e, e + 0.04, y + 0.05, y + h, 0, D, o.rail);
    }
    if (o.glass) {
        const n = Math.max(2, Math.round(wd / 1.1)), y0 = y + h, y1 = y0 + o.glass;
        for (let i = 0; i < n; i++) {
            const p = a0 + (wd * i) / n, q = a0 + (wd * (i + 1)) / n;
            w.pane(p + 0.03, q - 0.03, y0, y1, D - 0.02, 0.35 + i * 0.07);
            w.rect(p - 0.03, p + 0.03, y0, y1, D - 0.015, o.slab);
        }
        for (const e of [a0, a1]) {
            const t = e === a0 ? -1 : 1;
            w.m.quad(w.at(e, y0, 0), w.at(e, y0, D), w.at(e, y1, D), w.at(e, y1, 0), GLASS, w.f.N(t * w.tu, t * w.tv, 0));
        }
        w.block(a0, a1, y1, y1 + 0.1, 0, D, o.slab);
    }
}
const GLASS = new Color('#7f929b');

/** A ring moved out (or in, with a negative d) by d, corners mitred. */
export function offsetRing(ring: UV[], d: number): UV[] {
    const N = ring.length;
    const nrm = (i: number): UV => { const p = ring[i], q = ring[(i + 1) % N], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; };
    return ring.map((p, i) => {
        const a = nrm((i + N - 1) % N), b = nrm(i), k = 1 + a[0] * b[0] + a[1] * b[1], t = k > 0.2 ? d / k : d;
        return [p[0] + (a[0] + b[0]) * t, p[1] + (a[1] + b[1]) * t];
    });
}

/** The sloping band of a mansard all round a ring: from the wall line at y0 up to `inset` in at y1. */
export function mansard(m: MeshBuilder, f: LocalFrame, ring: UV[], inset: number, y0: number, y1: number, colour: Color) {
    const top = offsetRing(ring, -inset);
    for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length, p = ring[i], q = ring[j], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        const nrm = f.N(-(q[1] - p[1]) / L * (y1 - y0), (q[0] - p[0]) / L * (y1 - y0), inset);
        m.quad(f.P(...p, y0), f.P(...q, y0), f.P(...top[j], y1), f.P(...top[i], y1), colour, nrm);
    }
    return top;
}

// ---------- signs ----------

export type SignOptions = {
    text: string;
    fg: string;
    /** the board's colour; left out: letters standing on the wall */
    bg?: string;
    font?: string; weight?: string; italic?: boolean;
    /** a mark before the text */
    dot?: string;
};

const SHEET = 1024;

/** All the signs of one building (or of the tile's furniture): one texture, one mesh. */
export class SignSheet {
    private list: { path: [V3, V3]; h: number; o: SignOptions }[] = [];
    private made: { geo: BufferGeometry; mat: MeshStandardMaterial; tex: CanvasTexture } | null = null;

    /** A sign `h` metres tall whose bottom edge runs from `left` to `right` (seen from the front). */
    add(left: V3, right: V3, h: number, o: SignOptions) { this.list.push({ path: [left, right], h, o }); }
    /** A sign on wall w, centred at a, its bottom at y, `out` in front. */
    on(w: TileWall, a: number, y: number, wd: number, h: number, out: number, o: SignOptions) {
        this.add(w.at(a - wd / 2, y, out), w.at(a + wd / 2, y, out), h, o);
    }

    build(): Mesh | null {
        if (typeof document === 'undefined' || !this.list.length) return null;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = SHEET;
        const c = canvas.getContext('2d');
        if (!c) return null;
        const pos: number[] = [], uv: number[] = [], idx: number[] = [];
        const rowH = 64, step = 68, wide = 508;       // two columns of rows
        this.list.forEach(({ path: [l, r], h, o }, i) => {
            const x = (i % 2) * 512, y = Math.floor(i / 2) * step;
            if (y + rowH > SHEET) return;
            const L = Math.hypot(r[0] - l[0], r[2] - l[2]) || 1, w = Math.min(wide, Math.max(24, Math.round((L / h) * rowH)));
            if (o.bg) { c.fillStyle = o.bg; c.fillRect(x, y, w, rowH); }
            let tx = x, tw = w;
            if (o.dot) { c.fillStyle = o.dot; c.beginPath(); c.arc(x + rowH * 0.55, y + rowH / 2, rowH * 0.32, 0, Math.PI * 2); c.fill(); tx += rowH * 0.95; tw -= rowH * 0.95; }
            let px = 44;
            const font = () => { c.font = `${o.italic ? 'italic ' : ''}${o.weight ?? '700'} ${px}px ${o.font ?? 'Helvetica, Arial, sans-serif'}`; };
            font();
            const want = c.measureText(o.text).width;
            if (want > tw * 0.92) { px *= (tw * 0.92) / want; font(); }
            c.fillStyle = o.fg; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText(o.text, tx + tw / 2, y + rowH / 2 + px * 0.04);
            const b = pos.length / 3;
            pos.push(...l, ...r, r[0], r[1] + h, r[2], l[0], l[1] + h, l[2]);
            const u0 = x / SHEET, u1 = (x + w) / SHEET, v0 = 1 - (y + rowH) / SHEET, v1 = 1 - y / SHEET;
            uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
            idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
        });
        const tex = new CanvasTexture(canvas);
        tex.colorSpace = SRGBColorSpace;
        tex.anisotropy = 4;
        const geo = new BufferGeometry();
        geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
        geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
        geo.setIndex(idx);
        geo.computeVertexNormals();
        const mat = new MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.3, roughness: 0.75, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
        this.made = { geo, mat, tex };
        const mesh = new Mesh(geo, mat);
        mesh.receiveShadow = true;
        mesh.name = 'signs';
        return mesh;
    }
    dispose() { if (this.made) { this.made.geo.dispose(); this.made.mat.dispose(); this.made.tex.dispose(); } }
}

/** n windows evenly along [a0, a1] (or as many as fit `gap` metres apart). */
export function spread(a0: number, a1: number, gap: number): number[] {
    const n = Math.max(1, Math.round((a1 - a0) / gap)), b = (a1 - a0) / n;
    return Array.from({ length: n }, (_, i) => a0 + b * (i + 0.5));
}

/** A thin railing across a French window: two rails and a few uprights. */
export function frenchRail(w: TileWall, a: number, y: number, wd: number, col: Color, out = 0.08) {
    const a0 = a - wd / 2 - 0.05, a1 = a + wd / 2 + 0.05;
    for (const q of [y + 0.05, y + 0.95]) w.block(a0, a1, q, q + 0.04, 0, out, col);
    const n = Math.max(4, Math.round(wd / 0.16));
    for (let i = 0; i <= n; i++) { const x = a0 + ((a1 - a0) * i) / n; w.rect(x - 0.01, x + 0.01, y + 0.05, y + 0.95, out - 0.01, col); }
}

/** A run of shop windows from a0 to a1: panes standing a little above the ground in front, up to `top`. */
export function shopWindows(s: Site, w: TileWall, a0: number, a1: number, top: number, frame: Color, bay = 2.2, riser = 0.45, skip: number[] = []) {
    for (const a of spread(a0, a1, bay)) {
        const b = (a1 - a0) / Math.max(1, Math.round((a1 - a0) / bay));
        if (skip.some((d) => Math.abs(d - a) < b / 2 + 0.75)) continue;
        const y = s.groundAt(w, a) + riser;
        glaze(w, a, y, b - 0.2, top - y, { frame, cols: b > 2.6 ? 2 : 1, fw: 0.06, depth: 0.1 });
    }
}

/** A half-round (barrel) roof over a bay on wall w, centred at a: from o0 to o1 out, springing at y. */
export function barrel(w: TileWall, a: number, y: number, r: number, o0: number, o1: number, col: Color, n = 8) {
    for (let i = 0; i < n; i++) {
        const t0 = (i / n) * Math.PI, t1 = ((i + 1) / n) * Math.PI, tm = (t0 + t1) / 2;
        const P = (t: number, o: number) => w.at(a + r * Math.cos(t), y + r * Math.sin(t), o);
        const c = Math.cos(tm), [nu, nv] = [w.tu * c, w.tv * c];
        w.m.quad(P(t0, o0), P(t1, o0), P(t1, o1), P(t0, o1), col, w.f.N(nu, nv, Math.sin(tm)));
    }
}

/** A chimney through a roof at (u, v): a brick shaft with a thin cap. */
export function chimney(s: Site, u: number, v: number, y0: number, y1: number, col: Color, cap: Color, hu = 0.35, hv = 0.35) {
    frameBox(s.m, s.f, u - hu, u + hu, v - hv, v + hv, y0, y1, col);
    frameBox(s.m, s.f, u - hu - 0.06, u + hu + 0.06, v - hv - 0.06, v + hv + 0.06, y1, y1 + 0.1, cap);
}

/** A ring wound so its walls face out (as footprintUV winds it), without zero-length edges. */
export function wound(r: UV[]): UV[] {
    const t = r.filter((p, i) => { const q = r[(i + 1) % r.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05; });
    let a = 0;
    for (let i = 0; i < t.length; i++) { const p = t[i], q = t[(i + 1) % t.length]; a += p[0] * q[1] - q[0] * p[1]; }
    return a > 0 ? t.reverse() : t;
}
