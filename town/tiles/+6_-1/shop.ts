// Helpers for the big shop buildings of Älmhult's handelsområde in this tile: straight wall
// pieces along a footprint (facing out of it), the ground floor height, and flat signs drawn on a
// canvas. Plain geometry into a MeshBuilder; the signs are their own small meshes.
// (A copy lives in each tile that uses it: tiles don't import from each other.)
import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three';
import type { MeshBuilder, V3, XZ } from '@elmhood/town-kit';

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
