// A bicycle's parts: a wheel around X, opposed pedals around the crank centre, its frame and what turns with its handlebars.
import { BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, Quaternion, TorusGeometry, Vector3, type Color } from 'three';
import { joined, painted, rod } from './painted.ts';

const steel = '#9aa0a6', dark = '#26304A';
export function spokedWheel(radius: number, tyre: number, rubber = dark, rim?: string, spokes = 4) {
    const r = radius - tyre;
    const parts = [
        painted(new TorusGeometry(r, tyre, 6, 22).rotateY(Math.PI / 2), rubber),
        painted(new CylinderGeometry(.03, .03, .1, 8).rotateZ(Math.PI / 2), steel),
    ];
    if (rim) parts.push(painted(new TorusGeometry(r - tyre, .012, 4, 22).rotateY(Math.PI / 2), rim));
    for (let i = 0; i < spokes; i++) {
        const a = i / spokes * Math.PI;
        const end = new Vector3(0, Math.cos(a), Math.sin(a)).multiplyScalar(r - tyre * .4);
        parts.push(painted(rod(end, end.clone().negate(), .004), steel));
    }
    return joined(parts);
}

export function pedals(length: number, tread = dark) {
    return joined([1, -1].flatMap(s => [
        painted(rod(new Vector3(s * .06, 0, 0), new Vector3(s * .06, s * length, 0), .012), steel),
        painted(new BoxGeometry(.1, .02, .08).translate(s * .12, s * length, 0), tread),
    ]));
}

type P = readonly [x: number, y: number, z: number];
/** A thin tube from a to b, open at its ends: they are inside something, or nobody sees that they are. `n`: its sides. */
function tube(a: P, b: P, r: number, colour: Color | string, n = 3, r1 = r) {
    const from = new Vector3(...a), to = new Vector3(...b), way = to.clone().sub(from), long = way.length();
    return painted(new CylinderGeometry(r1, r, long, n, 1, true).applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.divideScalar(long))).translate(...from.add(to).multiplyScalar(0.5).toArray()), colour);
}
/** A strip over a wheel about (y, z), from angle `a0` to `a1` (0: straight up, + backwards), seen from outside. */
function guard(y: number, z: number, r: number, a0: number, a1: number, colour: Color | string, n = 4) {
    const g = new BufferGeometry(), pos: number[] = [], nor: number[] = [], idx: number[] = [], W = 0.024;
    for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; for (const x of [-W, W]) { pos.push(x, y + Math.cos(a) * r, z + Math.sin(a) * r); nor.push(x * 12, Math.cos(a), Math.sin(a)); } if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); } }
    return painted(g.setAttribute('position', new Float32BufferAttribute(pos, 3)).setAttribute('normal', new Float32BufferAttribute(nor, 3)).setIndex(idx), colour);
}
/** A wheel's radius, and its tyre's (m); where the wheels stand along z is bikes/pose.ts'. */
export const WHEEL = 0.325, TYRE = 0.018;
/** A light wheel round (0, 0, 0) for a bicycle nobody rides: a thin tyre and spokes. */
export const plainWheel = () => [painted(new TorusGeometry(WHEEL - TYRE, TYRE, 3, 14).rotateY(Math.PI / 2), dark),
    ...[0, 1, 2].map((i) => { const a = (i * Math.PI) / 3 + 0.2, y = Math.cos(a) * (WHEEL - TYRE), z = Math.sin(a) * (WHEEL - TYRE); return tube([0, y, z], [0, -y, -z], 0.0045, steel); })];

/** A bicycle that faces −z, its wheels' middles at `front` and `rear` along z, without its wheels: what is fixed, and what turns with the handlebars. */
export function bikeParts(paint: Color | string, front: number, rear: number): { frame: BufferGeometry[]; fore: BufferGeometry[] } {
    const crank: P = [0, 0.3, 0.05], seat: P = [0, 0.74, 0.21], neck: P = [0, 0.7, -0.37], collar: P = [0, 0.8, -0.345];
    const saddle = new BoxGeometry(0.17, 0.05, 0.25), at = saddle.getAttribute('position');
    // (its nose is narrow)
    for (let i = 0; i < at.count; i++) if (at.getZ(i) < 0) at.setX(i, at.getX(i) * 0.3);
    return {
        frame: [
            tube(crank, seat, 0.017, paint), tube(crank, neck, 0.02, paint), tube([0, 0.62, 0.166], collar, 0.017, paint),
            ...[-1, 1].flatMap((s) => [tube([s * 0.02, 0.3, 0.05], [s * 0.045, WHEEL, rear], 0.01, paint), tube([s * 0.012, 0.62, 0.166], [s * 0.045, WHEEL, rear], 0.008, paint)]),
            painted(saddle.translate(0, 0.765, 0.22), dark),
            // the chain in its case, and the mudguard behind
            painted(new BoxGeometry(0.022, 0.07, rear - 0.02).translate(0.05, 0.31, 0.05 + (rear - 0.05) / 2), dark),
            guard(WHEEL, rear, WHEEL + 0.018, -0.75, 1.5, paint),
        ],
        fore: [
            tube(neck, [0, 0.95, -0.305], 0.018, paint), ...[-1, 1].map((s) => tube([0, 0.7, -0.37], [s * 0.045, WHEEL, front], 0.011, paint)),
            tube([-0.2, 0.985, -0.32], [0.2, 0.985, -0.32], 0.012, steel), ...[-1, 1].map((s) => tube([s * 0.2, 0.985, -0.32], [s * 0.29, 0.975, -0.2], 0.016, dark)),
        ],
    };
}
/** The carrier over the hind wheel, and what holds it up. */
export const carrier = (rear: number) => [painted(new BoxGeometry(0.1, 0.02, 0.32).translate(0, 0.69, rear - 0.05), dark), ...[-1, 1].map((s) => tube([s * 0.045, 0.69, rear + 0.04], [s * 0.05, WHEEL, rear], 0.007, steel))];
