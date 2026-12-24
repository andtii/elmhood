// Tiny indexed-geometry builder for procedural vegetation and props: positions, normals, uvs and
// vertex colours (linear), with helpers for tubes, cards, blobs and boxes.
import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, IcosahedronGeometry, OctahedronGeometry, Vector3, SRGBColorSpace } from 'three';

export type V3 = [number, number, number];
const _c = new Color();

export class Geo {
    pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; idx: number[] = [];

    get count() { return this.pos.length / 3; }

    vert(p: V3 | Vector3, n: V3 | Vector3, u: number, v: number, c: Color) {
        const P = p instanceof Vector3 ? [p.x, p.y, p.z] : p, N = n instanceof Vector3 ? [n.x, n.y, n.z] : n;
        const l = Math.hypot(N[0], N[1], N[2]) || 1;
        this.pos.push(P[0], P[1], P[2]); this.nor.push(N[0] / l, N[1] / l, N[2] / l); this.uv.push(u, v); this.col.push(c.r, c.g, c.b);
        return this.count - 1;
    }

    /** Open tapered tube from a to b, uv u in [u0, u1] around, v in [v0, v1] along. */
    tube(a: V3, b: V3, r0: number, r1: number, seg: number, c: Color, u0 = 0, u1 = 0.5, v0 = 0, v1 = 1, cTop?: Color) {
        const ax = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
        const t1 = new Vector3().crossVectors(ax, Math.abs(ax.y) < 0.95 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)).normalize();
        const t2 = new Vector3().crossVectors(ax, t1);
        const base = this.count;
        for (let i = 0; i <= seg; i++) {
            const ang = (i / seg) * Math.PI * 2, cs = Math.cos(ang), sn = Math.sin(ang);
            const n = new Vector3().addScaledVector(t1, cs).addScaledVector(t2, sn);
            const u = u0 + (u1 - u0) * (i / seg);
            this.vert([a[0] + n.x * r0, a[1] + n.y * r0, a[2] + n.z * r0], n, u, v0, c);
            this.vert([b[0] + n.x * r1, b[1] + n.y * r1, b[2] + n.z * r1], n, u, v1, cTop ?? c);
        }
        for (let i = 0; i < seg; i++) {
            const k = base + i * 2;
            this.idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
        }
    }

    /** One bent tube through points that lie in a plane (`across`: the way straight out of it), whole at its bends. */
    pipe(pts: readonly V3[], across: V3, r: number, seg: number, c: Color) {
        const out = new Vector3(...across).normalize(), base = this.count, at = pts.map((p) => new Vector3(...p));
        at.forEach((p, i) => {
            const a = p.clone().sub(at[i - 1] ?? at[1]!.clone().sub(p).negate().add(p)).normalize(), b = (at[i + 1] ? at[i + 1]!.clone().sub(p).normalize() : a), way = a.clone().add(b).normalize();
            const side = new Vector3().crossVectors(way, out), wide = 1 / Math.max(0.5, way.dot(b));
            for (let k = 0; k <= seg; k++) {
                const t = (k / seg) * Math.PI * 2, n = out.clone().multiplyScalar(Math.cos(t)).addScaledVector(side, Math.sin(t));
                this.vert(p.clone().addScaledVector(out, Math.cos(t) * r).addScaledVector(side, Math.sin(t) * r * wide), n, 0, 0, c);
            }
        });
        for (let i = 0; i + 1 < at.length; i++) for (let k = 0; k < seg; k++) { const j = base + i * (seg + 1) + k, u = j + seg + 1; this.idx.push(j, j + 1, u, u, j + 1, u + 1); }
    }

    /** Quad from centre + two half-extent vectors; all four corners get the given normals. */
    card(c: Vector3, ex: Vector3, ey: Vector3, uv: [number, number, number, number], normalOf: (p: Vector3) => Vector3, colOf: (p: Vector3) => Color) {
        const base = this.count;
        const corners: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
        for (const [sx, sy] of corners) {
            const p = c.clone().addScaledVector(ex, sx).addScaledVector(ey, sy);
            this.vert(p, normalOf(p), sx < 0 ? uv[0] : uv[2], sy < 0 ? uv[1] : uv[3], colOf(p));
        }
        this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }

    /** The same ellipsoid with a piece of a picture on each of its faces, a triangle of its own turned any way in the disc round (u, v) that is `du`, `dv` out: at the scale of the
     *  cards round it, so that what is seen of it between them is leaves too. Each face a little lighter or darker (`mottle`), by chances of its `own`. As many triangles, more corners. */
    leafyBlob(c: V3, r: V3, detail: number, noise: number, rnd: () => number, colOf: (ny: number) => Color, [u, v, du, dv]: [number, number, number, number], own: () => number, mottle = 0.22) {
        const whole = new Geo();
        whole.blob(c, r, detail, noise, rnd, colOf);
        const three = (a: readonly number[], i: number): V3 => [a[i * 3]!, a[i * 3 + 1]!, a[i * 3 + 2]!];
        for (let f = 0; f < whole.idx.length; f += 3) {
            const turn = own() * 6.283, tone = 1 + (own() - 0.5) * 2 * mottle, k = this.count;
            for (let q = 0; q < 3; q++) {
                const i = whole.idx[f + q]!, a = turn + q * 2.094;
                this.vert(three(whole.pos, i), three(whole.nor, i), u + Math.cos(a) * du, v + Math.sin(a) * dv, new Color(...three(whole.col, i)).multiplyScalar(tone));
                this.idx.push(k + q);
            }
        }
    }

    /** Noisy ellipsoid (icosphere; detail -1: an octahedron, eight triangles) with normals from the ellipsoid; uvs at uv[0..1], spread by uv[2..3] over the sphere. */
    blob(c: V3, r: V3, detail: number, noise: number, rnd: () => number, colOf: (ny: number) => Color, uv: [number, number] | [number, number, number, number] = [0, 0]) {
        const ico = detail < 0 ? new OctahedronGeometry(1) : new IcosahedronGeometry(1, detail);
        // merge duplicated vertices so the noise does not tear the surface
        const p = ico.getAttribute('position');
        const map = new Map<string, number>();
        const base = this.count;
        const remap: number[] = [];
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
            const key = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
            let k = map.get(key);
            if (k === undefined) {
                const f = 1 + (rnd() - 0.5) * 2 * noise;
                k = this.vert([c[0] + x * r[0] * f, c[1] + y * r[1] * f, c[2] + z * r[2] * f], [x / r[0], y / r[1], z / r[2]], uv[0] + (uv[2] ?? 0) * (x + z) * 0.7, uv[1] + (uv[3] ?? 0) * y, colOf(y));
                map.set(key, k);
            }
            remap.push(k);
        }
        for (let i = 0; i < remap.length; i += 3) this.idx.push(remap[i], remap[i + 1], remap[i + 2]);
        ico.dispose();
        return base;
    }

    /** Axis-aligned box (min/max corners), flat normals. `shown`: whether one of its faces, from corner to corner and facing `n`, is drawn (all are). */
    box(min: V3, max: V3, c: Color, uvAt: [number, number] = [0, 0], shown?: (from: V3, to: V3, n: V3) => boolean) {
        const [x0, y0, z0] = min, [x1, y1, z1] = max;
        const faces: [V3, V3, V3, V3, V3][] = [
            [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]],
            [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [-1, 0, 0]],
            [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]],
            [[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [0, -1, 0]],
            [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]],
            [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]],
        ];
        for (const [a, b, cc, d, n] of faces) {
            if (shown && !shown(a, cc, n)) continue;
            const k = this.count;
            for (const v of [a, b, cc, d]) this.vert(v, n, uvAt[0], uvAt[1], c);
            this.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
        }
    }

    /** Flat polygon (fan) in a plane, both given in order; normal n. */
    fan(pts: V3[], n: V3, c: Color) {
        const k = this.count;
        for (const p of pts) this.vert(p, n, 0, 0, c);
        for (let i = 1; i + 1 < pts.length; i++) this.idx.push(k, k + i, k + i + 1);
    }

    /** Append another builder, transformed by translate + yaw. */
    append(o: Geo, t: V3 = [0, 0, 0], yaw = 0) {
        const k = this.count, cs = Math.cos(yaw), sn = Math.sin(yaw);
        for (let i = 0; i < o.pos.length; i += 3) {
            const x = o.pos[i], y = o.pos[i + 1], z = o.pos[i + 2], nx = o.nor[i], nz = o.nor[i + 2];
            this.pos.push(t[0] + x * cs + z * sn, t[1] + y, t[2] - x * sn + z * cs);
            this.nor.push(nx * cs + nz * sn, o.nor[i + 1], -nx * sn + nz * cs);
        }
        this.uv.push(...o.uv); this.col.push(...o.col);
        for (const i of o.idx) this.idx.push(i + k);
    }

    geometry() {
        const g = new BufferGeometry();
        g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
        g.setAttribute('normal', new Float32BufferAttribute(this.nor, 3));
        g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
        g.setAttribute('color', new Float32BufferAttribute(this.col, 3));
        g.setIndex(this.idx);
        g.computeBoundingSphere();
        return g;
    }
}

/** The same geometry with its normals in a third of the memory (a hundredth of their length is near enough). */
export function smallNormals(g: BufferGeometry): BufferGeometry {
    const n = g.getAttribute('normal'), small = new Int8Array(n.count * 4);   // (four of each: the graphics card reads them by fours)
    for (let i = 0; i < n.count; i++) for (let k = 0; k < 3; k++) small[i * 4 + k] = Math.round(n.getComponent(i, k) * 127);
    return g.setAttribute('normal', new BufferAttribute(small, 4, true));
}

/** A colour by hue, saturation and lightness of the *linear* values, as three takes them: much lighter and paler than the
 *  same numbers in a colour picker. What was matched by eye with it keeps it; a new colour is `picked` or `hex`. */
export const hsl = (h: number, s: number, l: number) => new Color().setHSL(h, s, l);
/** The same as a colour picker has it (sRGB). */
export const picked = (h: number, s: number, l: number) => new Color().setHSL(h, s, l, SRGBColorSpace);
export const hex = (s: string) => new Color(s);
export const mul = (c: Color, k: number) => _c.copy(c).multiplyScalar(k).clone();
