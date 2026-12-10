// A procedural roe deer (rådjur) in its grey-brown winter coat, as three rigid parts so every deer
// in town is drawn by three InstancedMeshes: body (with the white rump patch and tail), head +
// neck (pivots at the neck base) and one leg (pivots at the hip/shoulder, used four times).
// Built standing on y = 0, facing -z (yaw 0, like the avatars), ~0.75 m at the shoulder.
import { BufferGeometry, Color, Float32BufferAttribute, LatheGeometry, MeshStandardMaterial, SphereGeometry, Vector2 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Where the parts attach, in the deer's own frame (metres). */
export const RIG = {
    neck: { y: 0.8, z: -0.36 },
    legs: [ // [x, y, z]: left fore, right fore, left hind, right hind
        [-0.085, 0.6, -0.3], [0.085, 0.6, -0.3], [-0.09, 0.62, 0.3], [0.09, 0.62, 0.3],
    ] as [number, number, number][],
    legLength: 0.6,
};

const COAT = new Color('#8a6b52');       // winter coat: grey-brown, a little warm so it reads in the forest
const BELLY = new Color('#a6907a');
const DARK = new Color('#3b3129');
const WHITE = new Color('#ece6dc');
const BLACK = new Color('#141210');

function paint(g: BufferGeometry, c: Color) {
    g.deleteAttribute('uv');
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    return g;
}

const ell = (rx: number, ry: number, rz: number, x: number, y: number, z: number, c: Color, w = 12, h = 8) =>
    paint(new SphereGeometry(1, w, h).scale(rx, ry, rz).translate(x, y, z), c);

/** Lathe limb hanging from y = 0 down to y = -len, radius r0 at the top and r1 at the bottom. */
function taper(r0: number, r1: number, len: number, radial = 7) {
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

export function deerBody(): BufferGeometry {
    return merge([
        ell(0.15, 0.19, 0.46, 0, 0.74, 0.0, COAT, 14, 10),      // barrel
        ell(0.155, 0.2, 0.2, 0, 0.77, -0.27, COAT),             // chest / withers
        ell(0.15, 0.19, 0.2, 0, 0.76, 0.26, COAT),              // haunch
        ell(0.12, 0.08, 0.34, 0, 0.6, 0.0, BELLY),              // belly
        ell(0.13, 0.15, 0.09, 0, 0.75, 0.43, WHITE),           // rump patch ("spegel")
        ell(0.03, 0.03, 0.03, 0, 0.82, 0.48, WHITE, 6, 4),      // tail tuft
    ]);
}

/** Neck and head, with the neck base at the origin; the neck rises forward. */
export function deerHead(): BufferGeometry {
    const neck = paint(taper(0.075, 0.05, 0.36), COAT);
    neck.rotateX(-0.55 - Math.PI); // hanging -y -> pointing up and forward (-z)
    // neck tip: rotate (0, -0.36, 0) by -0.55 - pi about x
    const a = -0.55 - Math.PI, tipY = -0.36 * Math.cos(a), tipZ = -0.36 * Math.sin(a);
    const hy = tipY + 0.03, hz = tipZ - 0.06;
    const ear = (s: number) => {
        const e = ell(0.025, 0.07, 0.014, 0, 0, 0, DARK, 6, 4);
        e.rotateZ(s * 0.5).rotateX(0.2).translate(s * 0.05, hy + 0.09, hz + 0.04);
        return e;
    };
    return merge([
        neck,
        ell(0.062, 0.07, 0.12, 0, hy, hz - 0.03, COAT),          // skull
        ell(0.04, 0.045, 0.08, 0, hy - 0.025, hz - 0.13, DARK),  // muzzle
        ell(0.022, 0.02, 0.02, 0, hy - 0.022, hz - 0.205, BLACK, 6, 4), // nose
        ell(0.03, 0.025, 0.03, 0, hy - 0.07, hz - 0.1, WHITE, 6, 4),    // white chin
        ell(0.014, 0.014, 0.014, 0.055, hy + 0.02, hz - 0.06, BLACK, 6, 4),
        ell(0.014, 0.014, 0.014, -0.055, hy + 0.02, hz - 0.06, BLACK, 6, 4),
        ear(1), ear(-1),
    ]);
}

/** One leg hanging from its hip at the origin to the hoof at y = -RIG.legLength. */
export function deerLeg(): BufferGeometry {
    const L = RIG.legLength;
    return merge([
        paint(taper(0.055, 0.03, L * 0.45), COAT),
        paint(taper(0.028, 0.02, L * 0.55).translate(0, -L * 0.45, 0), COAT),
        paint(taper(0.024, 0.022, 0.05, 6).translate(0, -L + 0.05, 0), BLACK), // hoof
    ]);
}

export const deerMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
deerMaterial.defines!.NO_WEATHER = '';
