// A procedural wild boar (vildsvin) in its dark winter coat: high withers with a bristly crest,
// a wedge of a head ending in the flat snout disc, slim hindquarters and short legs. Three rigid
// parts like the deer (body, head pivoting at the neck, one leg used four times), so all boar
// are drawn by three InstancedMeshes; piglets are the same parts scaled down and tinted red-brown
// (in winter this year's young have lost their stripes). Standing on y = 0, facing -z, ~0.75 m at
// the shoulder.
import { BufferGeometry, Color, Float32BufferAttribute, LatheGeometry, MeshStandardMaterial, SphereGeometry, Vector2 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rig } from './Animals.tsx';

const LEG = 0.42;
export const BOAR_RIG: Rig = {
    neck: { y: 0.6, z: -0.4 },
    legs: [[-0.11, LEG, -0.28], [0.11, LEG, -0.28], [-0.1, LEG, 0.33], [0.1, LEG, 0.33]],
};

const COAT = new Color('#4a3f37');
const BELLY = new Color('#3a322c');
const CREST = new Color('#2a2420');
const SNOUT = new Color('#6a5550');
const BLACK = new Color('#120f0d');
/** multiplied onto the coat for piglets: red-brown */
export const PIGLET_TINT = new Color(1.55, 1.12, 0.92);

function paint(g: BufferGeometry, c: Color) {
    g.deleteAttribute('uv');
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    return g;
}

const ell = (rx: number, ry: number, rz: number, x: number, y: number, z: number, c: Color, w = 12, h = 8) =>
    paint(new SphereGeometry(1, w, h).scale(rx, ry, rz).translate(x, y, z), c);

/** Lathe hanging from y = 0 down to y = -len, radius r0 at the top and r1 at the bottom. */
function taper(r0: number, r1: number, len: number, radial = 8) {
    const pts: Vector2[] = [];
    for (let i = 0; i <= 3; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 6; pts.push(new Vector2(r1 * Math.cos(a) + 1e-4, -len + r1 * Math.sin(a))); }
    for (let i = 0; i <= 3; i++) { const a = (i * Math.PI) / 6; pts.push(new Vector2(r0 * Math.cos(a) + 1e-4, r0 * Math.sin(a))); }
    return new LatheGeometry(pts, radial);
}

function merge(parts: BufferGeometry[]) {
    const g = mergeGeometries(parts.map((p) => p.toNonIndexed()), false)!;
    g.computeVertexNormals();
    parts.forEach((p) => p.dispose());
    return g;
}

export function boarBody(): BufferGeometry {
    const tail = paint(taper(0.022, 0.012, 0.24, 5), COAT);
    tail.rotateX(0.25).translate(0, 0.66, 0.52);
    return merge([
        ell(0.21, 0.24, 0.5, 0, 0.55, 0.04, COAT, 14, 10),     // barrel
        ell(0.23, 0.29, 0.28, 0, 0.6, -0.2, COAT, 14, 10),     // high shoulders
        ell(0.18, 0.21, 0.22, 0, 0.53, 0.32, COAT),            // slim haunch
        ell(0.16, 0.1, 0.42, 0, 0.4, -0.02, BELLY),            // belly
        ell(0.05, 0.09, 0.42, 0, 0.82, -0.12, CREST, 8, 6),    // bristly crest along the back
        tail,
        ell(0.03, 0.05, 0.03, 0, 0.42, 0.58, CREST, 6, 4),     // tail tuft
    ]);
}

/** Head with the neck (at the origin) behind it; the snout points forward and a little down. */
export function boarHead(): BufferGeometry {
    const L = 0.48, tilt = 0.4;
    const wedge = paint(taper(0.17, 0.065, L, 10), COAT);
    wedge.rotateX(Math.PI / 2 - tilt);                        // hanging -y -> forward (-z), a little down
    const at = (d: number): [number, number] => [-d * Math.sin(tilt), -d * Math.cos(tilt)]; // [y, z] along the axis
    const [ty, tz] = at(L + 0.03), [ey, ez] = at(0.2);
    const ear = (s: number) => {
        const e = ell(0.04, 0.075, 0.02, 0, 0, 0, CREST, 6, 4);
        e.rotateZ(s * 0.35).rotateX(-0.25).translate(s * 0.085, 0.13, -0.02);
        return e;
    };
    const disc = ell(0.068, 0.058, 0.03, 0, 0, 0, SNOUT, 10, 6);
    disc.rotateX(-tilt).translate(0, ty, tz);
    return merge([
        ell(0.19, 0.21, 0.2, 0, 0.0, 0.06, COAT),            // thick neck into the shoulders
        wedge,
        disc,
        ell(0.016, 0.016, 0.016, 0.022, ty + 0.01, tz - 0.022, BLACK, 5, 4), // nostrils
        ell(0.016, 0.016, 0.016, -0.022, ty + 0.01, tz - 0.022, BLACK, 5, 4),
        ell(0.017, 0.017, 0.017, 0.1, ey + 0.06, ez, BLACK, 6, 4),           // eyes
        ell(0.017, 0.017, 0.017, -0.1, ey + 0.06, ez, BLACK, 6, 4),
        ear(1), ear(-1),
    ]);
}

/** One leg hanging from its hip at the origin to the trotter at y = -LEG. */
export function boarLeg(): BufferGeometry {
    return merge([
        paint(taper(0.075, 0.04, LEG * 0.5), COAT),
        paint(taper(0.035, 0.028, LEG * 0.5).translate(0, -LEG * 0.5, 0), COAT),
        paint(taper(0.03, 0.03, 0.05, 6).translate(0, -LEG + 0.05, 0), BLACK), // trotter
    ]);
}

export const boarMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
boarMaterial.defines!.NO_WEATHER = '';
