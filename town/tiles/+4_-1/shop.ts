// Helpers for the shop buildings of Älmhult's handelsområde in this tile: straight wall
// pieces along a footprint (facing out of it), the ground floor height, and flat signs drawn on a
// canvas. Plain geometry into a MeshBuilder; the signs are their own small meshes.
// (A copy lives in each tile that uses it: tiles don't import from each other.)
import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three';
import { LocalFrame, MeshBuilder, addFlatRoof, type GenBuilding, type V3, type XZ } from '@elmhood/town-kit';

export function inside(ring: XZ[], x: number, z: number) {
    let c = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, zi] = ring[i], [xj, zj] = ring[j];
        if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
    }
    return c;
}

/** A straight wall from a to b on the ground, facing out of `ring`. t = metres from a, out = metres in front. */
export class Side {
    readonly len: number;
    readonly d: XZ;
    readonly o: XZ;
    constructor(readonly a: XZ, readonly b: XZ, ring: XZ[]) {
        const dx = b[0] - a[0], dz = b[1] - a[1];
        this.len = Math.hypot(dx, dz);
        this.d = [dx / this.len, dz / this.len];
        let o: XZ = [this.d[1], -this.d[0]];
        if (inside(ring, (a[0] + b[0]) / 2 + o[0] * 0.3, (a[1] + b[1]) / 2 + o[1] * 0.3)) o = [-o[0], -o[1]];
        this.o = o;
    }
    get n(): V3 { return [this.o[0], 0, this.o[1]]; }
    at = (t: number, y: number, out = 0): V3 =>
        [this.a[0] + this.d[0] * t + this.o[0] * out, y, this.a[1] + this.d[1] * t + this.o[1] * out];
    xz = (t: number, out = 0): XZ => [this.a[0] + this.d[0] * t + this.o[0] * out, this.a[1] + this.d[1] * t + this.o[1] * out];
    rect(m: MeshBuilder, t0: number, t1: number, y0: number, y1: number, out: number, col: Color) {
        m.quad(this.at(t0, y0, out), this.at(t1, y0, out), this.at(t1, y1, out), this.at(t0, y1, out), col, this.n);
    }
    /** A block standing out from the wall between depths o0 and o1 (front at o1); no back face. */
    block(m: MeshBuilder, t0: number, t1: number, y0: number, y1: number, o0: number, o1: number, col: Color) {
        const at = this.at, d = this.d;
        this.rect(m, t0, t1, y0, y1, o1, col);
        m.quad(at(t0, y1, o0), at(t1, y1, o0), at(t1, y1, o1), at(t0, y1, o1), col, [0, 1, 0]);
        m.quad(at(t0, y0, o0), at(t1, y0, o0), at(t1, y0, o1), at(t0, y0, o1), col, [0, -1, 0]);
        m.quad(at(t0, y0, o0), at(t0, y1, o0), at(t0, y1, o1), at(t0, y0, o1), col, [-d[0], 0, -d[1]]);
        m.quad(at(t1, y0, o0), at(t1, y1, o0), at(t1, y1, o1), at(t1, y0, o1), col, [d[0], 0, d[1]]);
    }
}

export const sides = (ring: XZ[]) => ring.map((a, i) => new Side(a, ring[(i + 1) % ring.length], ring));

/** The ground floor: the median ground just outside the walls (the terrain under big roofs can be lifted). */
export function floorOf(ring: XZ[], heightAt: (x: number, z: number) => number) {
    const hs: number[] = [];
    for (const s of sides(ring)) for (const f of [0.25, 0.5, 0.75]) hs.push(heightAt(...s.xz(s.len * f, 3)));
    hs.sort((a, b) => a - b);
    return hs[Math.floor(hs.length / 2)];
}

/** An upright box anywhere (a post, a pylon): centre, size along x / z, y range. */
export function post(m: MeshBuilder, x: number, z: number, wx: number, wz: number, y0: number, y1: number, col: Color) {
    const a: V3[] = [[x - wx / 2, 0, z - wz / 2], [x + wx / 2, 0, z - wz / 2], [x + wx / 2, 0, z + wz / 2], [x - wx / 2, 0, z + wz / 2]];
    const at = (p: V3, y: number): V3 => [p[0], y, p[2]];
    for (let i = 0; i < 4; i++) {
        const p = a[i], q = a[(i + 1) % 4];
        m.quad(at(p, y0), at(q, y0), at(q, y1), at(p, y1), col, [(p[0] + q[0]) / 2 - x, 0, (p[2] + q[2]) / 2 - z]);
    }
    m.quad(at(a[0], y1), at(a[1], y1), at(a[2], y1), at(a[3], y1), col, [0, 1, 0]);
}

export type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;

/** Flat signs on walls, each its own canvas texture. Text reads left to right from outside. */
export class Signs {
    readonly meshes: Mesh[] = [];
    private made: { dispose(): void }[] = [];
    add(s: Side, t0: number, t1: number, y0: number, y1: number, out: number, draw: Draw, glow = 0.25) {
        if (typeof document === 'undefined') return;
        const W = Math.abs(t1 - t0), H = y1 - y0, ppm = Math.min(96, 2048 / W, 512 / H);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(8, Math.round(W * ppm));
        canvas.height = Math.max(8, Math.round(H * ppm));
        const c = canvas.getContext('2d');
        if (!c) return;
        draw(c, canvas.width, canvas.height);
        // seen from outside, "right" is (oz, -ox); the left end of the sign is t0 if t grows that way
        const rightward = s.d[0] * s.o[1] - s.d[1] * s.o[0] > 0;
        const tl = rightward ? Math.min(t0, t1) : Math.max(t0, t1), tr = rightward ? Math.max(t0, t1) : Math.min(t0, t1);
        const p = [s.at(tl, y0, out), s.at(tr, y0, out), s.at(tr, y1, out), s.at(tl, y1, out)].flat();
        const geo = new BufferGeometry();
        geo.setAttribute('position', new Float32BufferAttribute(p, 3));
        geo.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
        geo.setIndex([0, 1, 2, 0, 2, 3]);
        geo.computeVertexNormals();
        const tex = new CanvasTexture(canvas);
        tex.colorSpace = SRGBColorSpace;
        tex.anisotropy = 4;
        const mat = new MeshStandardMaterial({
            map: tex, transparent: true, alphaTest: 0.08, roughness: 0.6,
            emissive: new Color('#ffffff'), emissiveMap: tex, emissiveIntensity: glow,
            polygonOffset: true, polygonOffsetFactor: -2,
        });
        this.meshes.push(new Mesh(geo, mat));
        this.made.push(geo, mat, tex);
    }
    dispose() { for (const m of this.made) m.dispose(); }
}

/** Bold letters filling a canvas (transparent around them). */
export function letters(text: string, colour: string, font = 'Helvetica, Arial, sans-serif', weight = 800, italic = false): Draw {
    return (c, w, h) => {
        c.fillStyle = colour;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        let size = h * 0.92;
        c.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${font}`;
        const tw = c.measureText(text).width;
        if (tw > w * 0.98) { size *= (w * 0.98) / tw; c.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${font}`; }
        c.fillText(text, w / 2, h * 0.54);
    };
}

// ---- a whole shop building from a short description -------------------------------------
// Faces are picked by the way they look ([dx, dz] in world terms, x east, z south): the longest
// wall facing that way. `at` places a thing along a face from 0 (left end as you face it) to 1.

type Dir = [number, number];
export type ShopSpec = {
    name: string;
    /** wall height above the floor */
    H: number;
    wall: string;
    plinth?: string;
    /** vertical seams (cladding panels) or horizontal grooves (sheet metal) */
    seams?: { every: number; col: string; horizontal?: boolean };
    /** flat roof colour */
    roof?: string;
    /** a row of pitched bays over the building's oriented box, ridges across `axis` */
    gables?: { n: number; rise: number; col: string; gable?: string; axis?: 'len' | 'wid' };
    bands?: { face?: Dir; y0: number; y1: number; col: string; out?: number }[];
    glass?: { face: Dir; y0: number; y1: number; from?: number; to?: number; mullion?: number }[];
    doors?: { face: Dir; at: number; w: number; h?: number; canopy?: number }[];
    /** a block standing out of a face (an entrance portal, a tower) */
    blocks?: { face: Dir; at: number; w: number; y1: number; out: number; col: string }[];
    signs?: { face: Dir; at: number; w: number; y0: number; y1: number; text: string; colour: string; bg?: string; font?: string; out?: number; weight?: number }[];
    canopies?: { face: Dir; from?: number; to?: number; depth: number; y: number; col: string; posts?: string }[];
    extra?: (k: ShopKit) => void;
};
export type ShopKit = { ring: XZ[]; body: MeshBuilder; glass: MeshBuilder; signs: Signs; F: number; face: (d: Dir) => Side; tAt: (s: Side, at: number) => number; heightAt: (x: number, z: number) => number };

const FRAME_COL = new Color('#2d3135');

export function buildShop(g: GenBuilding, heightAt: (x: number, z: number) => number, spec: ShopSpec) {
    const ring = g.footprint as XZ[];
    const F = floorOf(ring, heightAt), LOW = F - 0.8, H = spec.H;
    const body = new MeshBuilder(), glass = new MeshBuilder(), signs = new Signs();
    const S = sides(ring);
    const face = (d: Dir) => {
        const L = Math.hypot(d[0], d[1]), dot = (s: Side) => (s.o[0] * d[0] + s.o[1] * d[1]) / L;
        const good = S.filter((s) => dot(s) > 0.6);
        return good.length ? good.reduce((b, s) => (s.len > b.len ? s : b)) : S.reduce((b, s) => (dot(s) > dot(b) ? s : b));
    };
    const rightward = (s: Side) => s.d[0] * s.o[1] - s.d[1] * s.o[0] > 0;
    const tAt = (s: Side, at: number) => (rightward(s) ? at : 1 - at) * s.len;
    const C = (c: string) => new Color(c);

    const wall = C(spec.wall), plinth = C(spec.plinth ?? '#76787a');
    for (const s of S) {
        s.rect(body, 0, s.len, LOW, F + H, 0, wall);
        s.rect(body, 0, s.len, LOW, F + 0.4, 0.03, plinth);
        s.block(body, 0, s.len, F + H - 0.25, F + H + 0.1, 0, 0.08, wall.clone().multiplyScalar(0.8));
        if (spec.seams) {
            const sc = C(spec.seams.col), e = spec.seams.every;
            if (spec.seams.horizontal) for (let y = F + 0.4 + e; y < F + H - 0.3; y += e) s.rect(body, 0, s.len, y - 0.035, y, 0.012, sc);
            else for (let t = e; t < s.len - 0.3; t += e) s.rect(body, t - 0.03, t + 0.03, F + 0.4, F + H - 0.25, 0.012, sc);
        }
    }
    addFlatRoof(body, ring, [], F + H, C(spec.roof ?? '#8f9396'));

    if (spec.gables) {
        const o = spec.gables, f = new LocalFrame(g.obb.cx, g.obb.cz, g.obb.angle, F);
        const along = o.axis === 'wid';
        const A = (along ? g.obb.wid : g.obb.len) / 2, Bw = (along ? g.obb.len : g.obb.wid) / 2;
        const P = (a: number, b: number, y: number) => (along ? f.P(b, a, y) : f.P(a, b, y));
        const rc = C(o.col), gc = C(o.gable ?? spec.wall);
        for (let k = 0; k < o.n; k++) {
            const a0 = -A + (2 * A * k) / o.n, a1 = -A + (2 * A * (k + 1)) / o.n, am = (a0 + a1) / 2;
            const y0 = H + 0.05, y1 = H + o.rise;
            body.quad(P(a0, -Bw, y0), P(a0, Bw, y0), P(am, Bw, y1), P(am, -Bw, y1), rc, [0, 1, 0]);
            body.quad(P(am, -Bw, y1), P(am, Bw, y1), P(a1, Bw, y0), P(a1, -Bw, y0), rc, [0, 1, 0]);
            for (const b of [-Bw, Bw]) {
                const n = along ? f.N(Math.sign(b), 0, 0) : f.N(0, Math.sign(b), 0);
                body.tri(P(a0, b, y0 - 0.05), P(a1, b, y0 - 0.05), P(am, b, y1 - 0.05), gc, n);
            }
        }
    }
    for (const b of spec.bands ?? []) {
        for (const s of b.face ? [face(b.face)] : S) s.block(body, -0.02, s.len + 0.02, F + b.y0, F + b.y1, 0, b.out ?? 0.06, C(b.col));
    }
    for (const b of spec.blocks ?? []) {
        const s = face(b.face), t = tAt(s, b.at);
        s.block(body, t - b.w / 2, t + b.w / 2, LOW, F + b.y1, 0, b.out, C(b.col));
    }
    for (const gl of spec.glass ?? []) {
        const s = face(gl.face), a = gl.from ?? 1, z = s.len - (gl.to ?? 1);
        if (z - a < 0.5) continue;
        s.rect(glass, a, z, F + gl.y0, F + gl.y1, 0.04, FRAME_COL);
        const n = Math.max(1, Math.round((z - a) / (gl.mullion ?? 1.8)));
        for (let k = 0; k <= n; k++) { const t = a + ((z - a) * k) / n; s.block(body, t - 0.05, t + 0.05, F + gl.y0, F + gl.y1, 0, 0.1, FRAME_COL); }
        for (const y of [gl.y0, gl.y1]) s.block(body, a, z, F + y - 0.06, F + y + 0.06, 0, 0.1, FRAME_COL);
    }
    for (const d of spec.doors ?? []) {
        const s = face(d.face), t = tAt(s, d.at), h = d.h ?? 2.6;
        const out = (spec.blocks ?? []).some((b) => face(b.face) === s && Math.abs(tAt(s, b.at) - t) < b.w / 2) ? Math.max(...(spec.blocks ?? []).map((b) => b.out)) : 0;
        s.rect(glass, t - d.w / 2, t + d.w / 2, F, F + h, out + 0.05, FRAME_COL);
        for (let k = 0; k <= 4; k++) { const x = t - d.w / 2 + (d.w * k) / 4; s.block(body, x - 0.05, x + 0.05, F, F + h, out, out + 0.12, FRAME_COL); }
        s.block(body, t - d.w / 2, t + d.w / 2, F + h, F + h + 0.15, out, out + 0.12, FRAME_COL);
        if (d.canopy) s.block(body, t - d.w / 2 - 0.8, t + d.w / 2 + 0.8, F + h + 0.4, F + h + 0.65, out, out + d.canopy, FRAME_COL);
    }
    for (const c of spec.canopies ?? []) {
        const s = face(c.face), a = c.from ?? 0, z = s.len - (c.to ?? 0), col = C(c.col);
        s.block(body, a, z, F + c.y, F + c.y + 0.3, 0, c.depth, col);
        const pc = C(c.posts ?? '#9a9ea2'), n = Math.max(1, Math.round((z - a) / 6));
        for (let k = 0; k <= n; k++) { const t = a + 0.3 + ((z - a - 0.6) * k) / n; s.block(body, t - 0.08, t + 0.08, F, F + c.y, c.depth - 0.35, c.depth - 0.19, pc); }
    }
    for (const sg of spec.signs ?? []) {
        const s = face(sg.face), t = tAt(s, sg.at);
        const draw: Draw = sg.text ? letters(sg.text, sg.colour, sg.font ?? 'Helvetica, Arial, sans-serif', sg.weight ?? 800) : () => {};
        signs.add(s, t - sg.w / 2, t + sg.w / 2, F + sg.y0, F + sg.y1, sg.out ?? 0.12, sg.bg
            ? (c, w, h) => { c.fillStyle = sg.bg!; c.fillRect(0, 0, w, h); c.save(); c.translate(w * 0.05, h * 0.1); c.scale(0.9, 0.8); draw(c, w, h); c.restore(); }
            : draw, 0.3);
    }
    spec.extra?.({ ring, body, glass, signs, F, face, tAt, heightAt });

    const bodyGeo = body.geometry(), glassGeo = glass.geometry();
    const bodyMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05 });
    const glassMat = new MeshStandardMaterial({ color: '#2d3f4e', roughness: 0.1, metalness: 0.7 });
    const bm = new Mesh(bodyGeo, bodyMat);
    bm.castShadow = bm.receiveShadow = true;
    const group = new Group();
    group.name = spec.name;
    group.add(bm, new Mesh(glassGeo, glassMat), ...signs.meshes);
    return { group, dispose() { bodyGeo.dispose(); glassGeo.dispose(); bodyMat.dispose(); glassMat.dispose(); signs.dispose(); } };
}
