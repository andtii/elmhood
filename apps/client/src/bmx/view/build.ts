// Puts triangles together: quads, boxes, bars and pipes with the corners' colour and kind (glsl.ts), in one piece at the end.
import { BufferAttribute, BufferGeometry, Color, Matrix4, Vector3 } from 'three';

export type P = readonly [number, number, number];
const C = new Color();
export class Build {
    private p: number[] = []; private n: number[] = []; private t: number[] = []; private k: number[] = []; private u: number[] = []; private i: number[] = [];
    /** what is added next is of this kind and colour */
    kind = 0; extra = 0; private r = 1; private g = 1; private b = 1;
    as(kind: number, tint = '#ffffff', extra = 0): this { this.kind = kind; this.extra = extra; C.set(tint).convertLinearToSRGB(); this.r = C.r; this.g = C.g; this.b = C.b; return this; }
    point(p: P, n: P, ao = 1, u = 0, v = 0): number { const at = this.p.length / 3; this.p.push(...p); this.n.push(...n); this.t.push(this.r, this.g, this.b, ao); this.k.push(this.kind, this.extra); this.u.push(u, v); return at; }
    tri(a: number, b: number, c: number) { this.i.push(a, b, c); }
    /** Four corners round; `n` the way it faces (they are turned to fit); `ao` each corner's light, `uv` each corner's place. */
    quad(c: readonly [P, P, P, P], n: P, ao: readonly number[] = [1, 1, 1, 1], uv?: readonly (readonly [number, number])[]) {
        const e = [0, 1, 2].map((q) => c[1][q]! - c[0][q]!), f = [0, 1, 2].map((q) => c[2][q]! - c[0][q]!), x = [e[1]! * f[2]! - e[2]! * f[1]!, e[2]! * f[0]! - e[0]! * f[2]!, e[0]! * f[1]! - e[1]! * f[0]!], ok = x[0]! * n[0] + x[1]! * n[1] + x[2]! * n[2] > 0;
        const w = Math.hypot(...e), h = Math.hypot(...[0, 1, 2].map((q) => c[3][q]! - c[0][q]!)), at = c.map((p, i) => { const d = uv?.[i] ?? [[0, 0], [w, 0], [w, h], [0, h]][i]!; return this.point(p, n, ao[i], d[0], d[1]); });
        if (ok) this.i.push(at[0]!, at[1]!, at[2]!, at[0]!, at[2]!, at[3]!); else this.i.push(at[0]!, at[2]!, at[1]!, at[0]!, at[3]!, at[2]!);
    }
    /** `foot`: how dark its foot is, standing on a floor. */
    box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, o: { foot?: number; skip?: string } = {}) {
        const d = o.foot ?? 1, s = o.skip ?? '';
        if (!s.includes('t')) this.quad([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0]); if (!s.includes('b')) this.quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], [d, d, d, d]);
        this.quad([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1], [d, d, 1, 1]); this.quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], [d, d, 1, 1]);
        this.quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], [d, d, 1, 1]); this.quad([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [1, 0, 0], [d, d, 1, 1]);
    }
    /** A round pipe through the points, r thick; `caps` closes its ends. */
    pipe(way: readonly P[], r: number, sides = 8, caps = true) {
        const V = way.map((p) => new Vector3(...p)), up = new Vector3(0, 1, 0), a = new Vector3(), b = new Vector3(), d = new Vector3(); let last: number[] = [], along = 0;
        V.forEach((v, i) => {
            d.subVectors(V[Math.min(V.length - 1, i + 1)]!, V[Math.max(0, i - 1)]!).normalize(); if (i === 0) { a.crossVectors(Math.abs(d.y) > 0.9 ? new Vector3(1, 0, 0) : up, d).normalize(); } else a.addScaledVector(d, -a.dot(d)).normalize(); b.crossVectors(d, a); if (i) along += v.distanceTo(V[i - 1]!);
            const ring: number[] = []; for (let s = 0; s <= sides; s++) { const t = (s / sides) * Math.PI * 2, x = Math.cos(t), y = Math.sin(t), n: P = [a.x * x + b.x * y, a.y * x + b.y * y, a.z * x + b.z * y]; ring.push(this.point([v.x + n[0] * r, v.y + n[1] * r, v.z + n[2] * r], n, 1, s / sides, along)); }
            if (i) for (let s = 0; s < sides; s++) this.i.push(last[s]!, last[s + 1]!, ring[s + 1]!, last[s]!, ring[s + 1]!, ring[s]!);
            if (caps && (i === 0 || i === V.length - 1)) { const w = i ? 1 : -1, n: P = [d.x * w, d.y * w, d.z * w], m = this.point([v.x, v.y, v.z], n); const q = ring.map((_, s) => { const t = (s / sides) * Math.PI * 2, x = Math.cos(t) * r, y = Math.sin(t) * r; return this.point([v.x + a.x * x + b.x * y, v.y + a.y * x + b.y * y, v.z + a.z * x + b.z * y], n); }); for (let s = 0; s < sides; s++) if (w > 0) this.i.push(m, q[s]!, q[s + 1]!); else this.i.push(m, q[s + 1]!, q[s]!); }
            last = ring;
        });
    }
    /** A ring round the x axis (a tyre, a rim), `R` to its middle and `r` thick; `flat` squeezes it along x. */
    ring(c: P, R: number, r: number, turns = 40, sides = 8, flat = 1) {
        const at: number[][] = []; for (let i = 0; i <= turns; i++) { const t = (i / turns) * Math.PI * 2, y = Math.cos(t), z = Math.sin(t), row: number[] = []; for (let s = 0; s <= sides; s++) { const q = (s / sides) * Math.PI * 2, o = Math.cos(q), x = Math.sin(q); row.push(this.point([c[0] + x * r * flat, c[1] + y * (R + o * r), c[2] + z * (R + o * r)], [x, y * o, z * o], 1, i / turns, s / sides)); } at.push(row); }
        for (let i = 0; i < turns; i++) for (let s = 0; s < sides; s++) { const a = at[i]![s]!, b = at[i]![s + 1]!, d = at[i + 1]![s]!, e = at[i + 1]![s + 1]!; this.i.push(a, b, e, a, e, d); }
    }
    /** All of another, put where `m` says. */
    add(o: Build, m: Matrix4) { const at = this.p.length / 3, v = new Vector3(); for (let i = 0; i < o.p.length; i += 3) { v.set(o.p[i]!, o.p[i + 1]!, o.p[i + 2]!).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.set(o.n[i]!, o.n[i + 1]!, o.n[i + 2]!).transformDirection(m); this.n.push(v.x, v.y, v.z); } for (const x of o.t) this.t.push(x); for (const x of o.k) this.k.push(x); for (const x of o.u) this.u.push(x); for (const x of o.i) this.i.push(x + at); }
    get empty() { return !this.i.length; }
    done(): BufferGeometry {
        const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new BufferAttribute(Int8Array.from(this.n, (v) => Math.round(v * 127)), 3, true)); g.setAttribute('aTint', new BufferAttribute(Uint8Array.from(this.t, (v) => Math.round(Math.min(1, v) * 255)), 4, true)); g.setAttribute('aKind', new BufferAttribute(new Float32Array(this.k), 2)); g.setAttribute('aUv', new BufferAttribute(new Float32Array(this.u), 2));
        g.setIndex(this.p.length / 3 > 65535 ? new BufferAttribute(new Uint32Array(this.i), 1) : new BufferAttribute(new Uint16Array(this.i), 1)); g.computeBoundingSphere(); return g;
    }
}
