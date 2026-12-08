// The kinds of loose prop: physical shape and material, and a small vertex-coloured model each
// (drawn as one InstancedMesh per kind). Shapes are primitives only (cheap contacts).
import { BufferGeometry, Color, ConeGeometry, BoxGeometry, IcosahedronGeometry, Float32BufferAttribute, CylinderGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type PropKind = 'ball' | 'bin' | 'crate' | 'cone';

export type KindSpec = {
    shape: { ball: number } | { box: [number, number, number] } | { cone: [number, number] }; // radius | half extents | [half height, radius]
    /** height of the body origin above the ground when resting upright (m) */
    rest: number;
    mass: number;            // kg
    friction: number;
    restitution: number;
    linearDamping: number;
    angularDamping: number;
    ccd?: boolean;           // fast and small: continuous collision detection
    /** how hard a running player kicks it (0 = only pushed) */
    kick: number;
    /** rolling resistance (deceleration / g) while it rolls on the ground; Rapier has none */
    rolling?: number;
};

export const KINDS: Record<PropKind, KindSpec> = {
    // a size 5 football
    // (rolling 0.06: a ball on grass stops on slopes under ~3°, a kick rolls a few seconds)
    ball: { shape: { ball: 0.11 }, rest: 0.11, mass: 0.43, friction: 0.6, restitution: 0.7, linearDamping: 0.3, angularDamping: 0.8, ccd: true, kick: 1, rolling: 0.06 },
    // a 240 l wheelie bin (sopkärl)
    bin: { shape: { box: [0.29, 0.535, 0.365] }, rest: 0.535, mass: 14, friction: 0.7, restitution: 0.05, linearDamping: 0.3, angularDamping: 0.6, kick: 0 },
    // a wooden crate, 60 cm
    crate: { shape: { box: [0.3, 0.3, 0.3] }, rest: 0.3, mass: 9, friction: 0.8, restitution: 0.05, linearDamping: 0.2, angularDamping: 0.5, kick: 0.15 },
    // a traffic cone, 50 cm (Rapier's cone has its origin half-way up)
    cone: { shape: { cone: [0.25, 0.17] }, rest: 0.25, mass: 1.2, friction: 0.7, restitution: 0.1, linearDamping: 0.2, angularDamping: 0.4, kick: 0.4 },
};

function paint(g: BufferGeometry, colour: (x: number, y: number, z: number, i: number) => Color): BufferGeometry {
    const geo = g.index ? g.toNonIndexed() : g;
    const p = geo.getAttribute('position');
    const c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
        const col = colour(p.getX(i), p.getY(i), p.getZ(i), Math.floor(i / 3));
        c.set([col.r, col.g, col.b], i * 3);
    }
    geo.setAttribute('color', new Float32BufferAttribute(c, 3));
    geo.deleteAttribute('uv');
    return geo;
}

const C = (h: string) => new Color(h);

/** The model of a kind, origin at the body origin. */
export function propGeometry(kind: PropKind): BufferGeometry {
    switch (kind) {
        case 'ball': {
            const white = C('#f2f2ee'), black = C('#1d1d1f');
            // black patches on a 12-vertex pattern: faces near the icosahedron's vertices
            const tips = new IcosahedronGeometry(1, 0).getAttribute('position');
            const dirs: [number, number, number][] = [];
            for (let i = 0; i < tips.count; i++) dirs.push([tips.getX(i), tips.getY(i), tips.getZ(i)]);
            const g = new IcosahedronGeometry(0.11, 2);
            const out = paint(g, () => white);
            const p = out.getAttribute('position'), col = out.getAttribute('color');
            for (let f = 0; f < p.count / 3; f++) {
                let cx = 0, cy = 0, cz = 0;
                for (let k = 0; k < 3; k++) { cx += p.getX(f * 3 + k); cy += p.getY(f * 3 + k); cz += p.getZ(f * 3 + k); }
                const l = Math.hypot(cx, cy, cz) || 1;
                const near = dirs.some(([x, y, z]) => (x * cx + y * cy + z * cz) / (l * Math.hypot(x, y, z)) > 0.95);
                if (near) for (let k = 0; k < 3; k++) col.setXYZ(f * 3 + k, black.r, black.g, black.b);
            }
            return out;
        }
        case 'bin': {
            const green = C('#2f5a3a'), lid = C('#244a2f'), wheel = C('#151515');
            const body = paint(new BoxGeometry(0.56, 0.98, 0.7).translate(0, -0.05, 0), () => green);
            const top = paint(new BoxGeometry(0.6, 0.06, 0.74).translate(0, 0.5, 0.01), () => lid);
            const w1 = paint(new CylinderGeometry(0.1, 0.1, 0.05, 10).rotateZ(Math.PI / 2).translate(-0.25, -0.43, -0.3), () => wheel);
            const w2 = paint(new CylinderGeometry(0.1, 0.1, 0.05, 10).rotateZ(Math.PI / 2).translate(0.25, -0.43, -0.3), () => wheel);
            return mergeGeometries([body, top, w1, w2])!;
        }
        case 'crate': {
            const wood = C('#a4733f'), dark = C('#6e4a26');
            return paint(new BoxGeometry(0.6, 0.6, 0.6), (x, y, z) => {
                // darker frame along the edges
                const e = [Math.abs(x), Math.abs(y), Math.abs(z)].filter((v) => v > 0.24).length;
                return e >= 2 ? dark : wood;
            });
        }
        case 'cone': {
            const orange = C('#f0601e'), white = C('#f4f4f4'), base = C('#222');
            const cone = paint(new ConeGeometry(0.15, 0.48, 14, 3, true).translate(0, 0.02, 0), (_x, y) => (y > 0.0 && y < 0.12 ? white : orange));
            const foot = paint(new BoxGeometry(0.36, 0.03, 0.36).translate(0, -0.235, 0), () => base);
            return mergeGeometries([cone, foot])!;
        }
    }
}
