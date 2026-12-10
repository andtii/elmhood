// A procedural wild rabbit (vildkanin) in its grey-brown coat, as three rigid parts like the deer
// (model.ts): body (with the big hind haunches and the white scut), head (with the long ears) and
// one short leg used four times. Built standing on y = 0, facing -z; about 0.4 m long.
import { BufferGeometry, Color, Float32BufferAttribute, MeshStandardMaterial, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const RABBIT_RIG = {
    neck: { y: 0.17, z: -0.12 },
    legs: [ // left fore, right fore, left hind, right hind
        [-0.04, 0.07, -0.1], [0.04, 0.07, -0.1], [-0.06, 0.07, 0.09], [0.06, 0.07, 0.09],
    ] as [number, number, number][],
};

const COAT = new Color('#8c7a66');
const BELLY = new Color('#b9ab98');
const DARK = new Color('#4a3e34');
const WHITE = new Color('#f2eee6');
const BLACK = new Color('#141210');
const PINK = new Color('#c99a92');
/** Young ones are a little lighter and greyer. */
export const KIT_TINT = new Color(1.08, 1.06, 1.08);

function paint(g: BufferGeometry, c: Color) {
    g.deleteAttribute('uv');
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    return g;
}

const ell = (rx: number, ry: number, rz: number, x: number, y: number, z: number, c: Color, w = 10, h = 7) =>
    paint(new SphereGeometry(1, w, h).scale(rx, ry, rz).translate(x, y, z), c);

function merge(parts: BufferGeometry[]) {
    const g = mergeGeometries(parts.map((p) => p.toNonIndexed()), false)!;
    g.computeVertexNormals();
    parts.forEach((p) => p.dispose());
    return g;
}

export function rabbitBody(): BufferGeometry {
    return merge([
        ell(0.075, 0.075, 0.13, 0, 0.13, 0.0, COAT, 12, 8),     // body, rounded and low
        ell(0.085, 0.085, 0.085, 0, 0.12, 0.07, COAT),          // hind haunches
        ell(0.06, 0.04, 0.1, 0, 0.08, -0.01, BELLY),            // belly
        ell(0.035, 0.035, 0.03, 0, 0.16, 0.15, WHITE, 6, 5),    // the white scut
        ell(0.03, 0.02, 0.07, -0.06, 0.04, 0.09, COAT, 6, 4),   // hind feet, folded under
        ell(0.03, 0.02, 0.07, 0.06, 0.04, 0.09, COAT, 6, 4),
    ]);
}

/** Head with its long ears, the neck at the origin. */
export function rabbitHead(): BufferGeometry {
    const ear = (s: number) => {
        const e = paint(new SphereGeometry(1, 6, 5).scale(0.018, 0.065, 0.01), DARK);
        e.rotateX(0.35).rotateZ(s * 0.15).translate(s * 0.022, 0.1, 0.02);
        const inner = paint(new SphereGeometry(1, 5, 4).scale(0.011, 0.05, 0.006), PINK);
        inner.rotateX(0.35).rotateZ(s * 0.15).translate(s * 0.022, 0.1, 0.012);
        return [e, inner];
    };
    return merge([
        ell(0.045, 0.045, 0.06, 0, 0.03, -0.03, COAT),          // head
        ell(0.03, 0.028, 0.03, 0, 0.018, -0.08, BELLY, 6, 5),   // muzzle
        ell(0.008, 0.007, 0.006, 0, 0.026, -0.108, PINK, 5, 4), // nose
        ell(0.01, 0.012, 0.01, 0.036, 0.042, -0.05, BLACK, 5, 4),
        ell(0.01, 0.012, 0.01, -0.036, 0.042, -0.05, BLACK, 5, 4),
        ...ear(1), ...ear(-1),
    ]);
}

/** One short leg hanging from its hip at the origin to the paw at y = -0.07. */
export function rabbitLeg(): BufferGeometry {
    return merge([ell(0.018, 0.04, 0.02, 0, -0.035, 0, COAT, 6, 4), ell(0.018, 0.012, 0.03, 0, -0.065, -0.012, WHITE, 6, 4)]);
}

export const rabbitMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
rabbitMaterial.defines!.NO_WEATHER = '';
