// What the animals are made of: balls drawn out into ellipsoids, and limbs.
import { Color, Float32BufferAttribute, LatheGeometry, SphereGeometry, Vector2, Vector3, type BufferGeometry } from 'three';
import { joined, painted } from '../world/painted.ts';

/** An ellipsoid of radii rx, ry, rz round (x, y, z); `w` × `h` faces. */
export const ell = (rx: number, ry: number, rz: number, x: number, y: number, z: number, c: Color, w = 12, h = 8) =>
    painted(new SphereGeometry(1, w, h).scale(rx, ry, rz).translate(x, y, z), c);

/** A limb hanging from y = 0 down to y = -len, radius r0 at the top and r1 at the bottom; `open`: without its round top, for one that begins inside something. */
export function taper(r0: number, r1: number, len: number, radial: number, open = false): BufferGeometry {
    const pts: Vector2[] = [];
    for (let i = 0; i <= 3; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 6; pts.push(new Vector2(r1 * Math.cos(a) + 1e-4, -len + r1 * Math.sin(a))); }
    for (let i = 0; i <= (open ? 0 : 3); i++) { const a = (i * Math.PI) / 6; pts.push(new Vector2(r0 * Math.cos(a) + 1e-4, r0 * Math.sin(a))); }
    return new LatheGeometry(pts, radial);
}

/** An animal's part from its pieces, each smooth. */
export const body = (pieces: readonly BufferGeometry[]) => joined(pieces);

/** Shoulders and thighs for `melted`: a ball of radii rx, ry, rz (the hind ones `hind` larger) over each of a rig's four hips, `up` over it, from which the leg comes out. */
export const thighs = (legs: readonly [number, number, number][], [rx, ry, rz]: [number, number, number], up: number, c: Color, hind = 1.15, w = 8, h = 6) =>
    legs.map(([x, y, z], i): Parameters<typeof ell> => { const k = i > 1 ? hind : 1; return [rx, ry * k, rz * k, x, y + up, z, c, w, h]; });

/**
 * Balls (what `ell` takes) under one skin: where one comes out of another its light and its colour go over into the other's within some `reach` metres,
 * so that a body is one body and a pale belly fades into the coat. The shapes themselves stay as they are: no triangle more.
 */
export function melted(balls: readonly Parameters<typeof ell>[], reach = 0.04): BufferGeometry[] {
    return balls.map((ball, me) => {
        const g = ell(...ball), p = g.attributes.position!, n = g.attributes.normal!, c = g.attributes.color!, q = new Vector3(), sum = new Vector3(), col = new Color();
        for (let i = 0; i < p.count; i++) {
            sum.set(0, 0, 0); col.setRGB(0, 0, 0);
            let all = 0;
            balls.forEach(([rx, ry, rz, x, y, z, own], k) => {
                q.set((p.getX(i) - x) / rx, (p.getY(i) - y) / ry, (p.getZ(i) - z) / rz);
                // (how far outside that one the point is, about; inside it counts as on it)
                const far = q.length(), slope = Math.hypot(q.x / rx, q.y / ry, q.z / rz) / (far || 1), out = k === me ? 0 : Math.max(0, (far - 1) / (slope || 1)), w = Math.exp(-((out / reach) ** 2));
                if (w < 1e-3) return;
                sum.addScaledVector(q.set(q.x / rx, q.y / ry, q.z / rz).normalize(), w);
                col.r += own.r * w; col.g += own.g * w; col.b += own.b * w; all += w;
            });
            sum.normalize();
            n.setXYZ(i, sum.x, sum.y, sum.z);
            c.setXYZ(i, col.r / all, col.g / all, col.b / all);
        }
        return g;
    });
}

/** A limb (a snout, a neck) where it comes out of `balls`: it takes their light and colour there, and goes over into its own within some `reach` metres. */
export function growing(limb: BufferGeometry, balls: readonly Parameters<typeof ell>[], reach = 0.04): BufferGeometry {
    const p = limb.attributes.position!, n = limb.attributes.normal!, c = limb.attributes.color!, q = new Vector3(), sum = new Vector3();
    for (let i = 0; i < p.count; i++) {
        for (const [rx, ry, rz, x, y, z, own] of balls) {
            q.set((p.getX(i) - x) / rx, (p.getY(i) - y) / ry, (p.getZ(i) - z) / rz);
            const far = q.length(), slope = Math.hypot(q.x / rx, q.y / ry, q.z / rz) / (far || 1), w = Math.exp(-((Math.max(0, (far - 1) / (slope || 1)) / reach) ** 2));
            if (w < 1e-3) continue;
            sum.set(n.getX(i), n.getY(i), n.getZ(i)).multiplyScalar(1 - w).addScaledVector(q.set(q.x / rx, q.y / ry, q.z / rz).normalize(), w).normalize();
            n.setXYZ(i, sum.x, sum.y, sum.z);
            c.setXYZ(i, c.getX(i) + (own.r - c.getX(i)) * w, c.getY(i) + (own.g - c.getY(i)) * w, c.getZ(i) + (own.b - c.getZ(i)) * w);
        }
    }
    return limb;
}

/**
 * A leg in one piece hanging from y = 0, from its rows [radius, y, colour] from below and up: the colour goes over into the next row's, and changes at once,
 * in a level line, where two rows share a height.
 */
export function shank(rows: readonly (readonly [number, number, Color])[], radial: number): BufferGeometry {
    const g = new LatheGeometry(rows.map(([r, y]) => new Vector2(r + 1e-4, y)), radial), p = g.attributes.position!, a = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) rows[i % rows.length]![2].toArray(a, i * 3);
    // (as `painted` leaves them: triangles by themselves, no uv)
    g.setAttribute('color', new Float32BufferAttribute(a, 3));
    g.deleteAttribute('uv');
    const flat = g.toNonIndexed();
    g.dispose();
    return flat;
}
