// The mallards and the swan as they lie on the water: one mesh each, y = 0 where the water comes to, facing -z. A drake with his green head and white collar, a
// streaked brown hen, a duckling in its down, a mute swan with its neck in a bend and the knob over its bill; a cygnet is the same, smaller, in a colour laid over. A little larger than life.
import { BufferGeometry, Color, ConeGeometry, MeshStandardMaterial, TubeGeometry, CatmullRomCurve3, Vector3 } from 'three';
import { painted } from '../world/painted.ts';
import { body, ell, melted } from './shapes.ts';

const c = (s: string) => new Color(s);
const GREY = c('#a9a8a3'), WING = c('#857d74'), BREAST = c('#4f3428'), BLACK = c('#17161a'), GREEN = c('#1f5a3c'), WHITE = c('#f1efe9'), YELLOW = c('#d3b23c'), INK = c('#0d0c0c');
const BROWN = c('#7a5c3f'), DARK = c('#43321f'), BUFF = c('#8d6c4a'), FACE = c('#a08058'), RUST = c('#b0713a'), ORANGE = c('#d9762b'), BLUE = c('#3a5fa6');
const DOWNY = c('#e3c257'), DOWN_BACK = c('#6a5130'), DOWN_BILL = c('#5b5148');
/** Laid over a cygnet. */
export const CYGNET = new Color(0.5, 0.46, 0.42);

const eyes = (x: number, y: number, z: number, r: number) => [-1, 1].map((s) => ell(r * 0.7, r * 1.2, r, s * x, y, z, INK, 5, 3));
/** Feathers with dark middles: its corners lighter and darker by turns. */
function streaked(g: BufferGeometry): BufferGeometry {
    const p = g.attributes.position!, a = g.attributes.color!;
    for (let i = 0; i < p.count; i++) { const k = 1 + 0.42 * Math.sin(p.getX(i) * 71 + p.getZ(i) * 58) * Math.sin(p.getY(i) * 83 + p.getZ(i) * 37 + 1); a.setXYZ(i, a.getX(i) * k, a.getY(i) * k, a.getZ(i) * k); }
    return g;
}

type Coat = { back: Color; side: Color; front: Color; stern: Color; tail: Color; head: Color; bill: Color; extra: BufferGeometry[]; feathers: (g: BufferGeometry) => BufferGeometry };
/** What they all are: the hull, folded wings, breast, stern and tail, neck and head, bill and eyes. */
function duck({ back, side, front, stern, tail, head, bill, extra, feathers }: Coat): BufferGeometry {
    return body([
        ...melted([
            [0.1, 0.085, 0.19, 0, 0.035, 0.02, side, 11, 8],
            [0.078, 0.052, 0.155, 0, 0.085, 0.05, back, 9, 6],    // the folded wings
            [0.082, 0.08, 0.09, 0, 0.04, -0.13, front, 8, 6],     // breast
            [0.055, 0.045, 0.09, 0, 0.065, 0.19, stern, 7, 5],    // stern
        ], 0.02).map(feathers),
        ell(0.03, 0.012, 0.06, 0, 0.088, 0.27, tail, 6, 3),
        ...melted([
            [0.038, 0.075, 0.04, 0, 0.12, -0.165, head, 7, 5],
            [0.045, 0.045, 0.055, 0, 0.195, -0.19, head, 8, 6],
        ], 0.015),
        ell(0.022, 0.01, 0.042, 0, 0.18, -0.265, bill, 6, 4),
        ...extra, ...eyes(0.042, 0.205, -0.207, 0.009),
    ]);
}
const plain = (g: BufferGeometry) => g;
/** The blue in the wing: a bar slanting up and back along its lower edge. */
const mirror = () => [-1, 1].map((s) => ell(0.006, 0.011, 0.04, 0, 0, 0, BLUE, 6, 3).rotateX(-0.3).translate(s * 0.08, 0.075, 0.08));
/** A dark cap, and a dark stripe through the eye. */
const capped = (dark: Color) => [ell(0.031, 0.022, 0.047, 0, 0.222, -0.184, dark, 9, 4), ell(0.0465, 0.007, 0.05, 0, 0.205, -0.192, dark, 8, 3)];

export const drakeGeometry = () => duck({ back: WING, side: GREY, front: BREAST, stern: BLACK, tail: WHITE, head: GREEN, bill: YELLOW, feathers: plain, extra: [ell(0.044, 0.01, 0.045, 0, 0.095, -0.16, WHITE, 8, 3), ...mirror()] });
export const henGeometry = () => duck({ back: DARK, side: BROWN, front: BUFF, stern: BROWN, tail: DARK, head: FACE, bill: RUST, feathers: streaked, extra: [...capped(DARK), ...mirror()] });
/** One of some weeks, in down: yellow below and in the face, brown on its back; a short neck, a large head. */
export const ducklingGeometry = (): BufferGeometry => body([
    ...melted([
        [0.1, 0.09, 0.16, 0, 0.045, 0.02, DOWNY, 8, 6],
        [0.084, 0.065, 0.14, 0, 0.09, 0.045, DOWN_BACK, 8, 5],
        [0.062, 0.062, 0.066, 0, 0.165, -0.115, DOWNY, 8, 6],
    ], 0.02),
    ell(0.043, 0.03, 0.055, 0, 0.202, -0.105, DOWN_BACK, 7, 4), ell(0.064, 0.008, 0.05, 0, 0.176, -0.125, DOWN_BACK, 8, 3),
    ell(0.024, 0.011, 0.034, 0, 0.152, -0.188, DOWN_BILL, 6, 3),
    ...eyes(0.056, 0.177, -0.143, 0.012),
]);

export function swanGeometry(): BufferGeometry {
    const neck = new TubeGeometry(new CatmullRomCurve3([[0, 0.08, -0.32], [0, 0.18, -0.49], [0, 0.36, -0.52], [0, 0.53, -0.41], [0, 0.66, -0.4], [0, 0.71, -0.48]].map((p) => new Vector3(...(p as [number, number, number])))), 11, 0.046, 7).toNonIndexed();
    neck.deleteAttribute('uv');
    return body([
        ...melted([
            [0.2, 0.17, 0.42, 0, 0.08, 0.02, WHITE, 12, 8],
            [0.14, 0.13, 0.2, 0, 0.1, -0.29, WHITE, 8, 6],        // breast
            [0.1, 0.13, 0.31, 0.095, 0.2, 0.1, WHITE, 8, 6],      // the wings, a little lifted
            [0.1, 0.13, 0.31, -0.095, 0.2, 0.1, WHITE, 8, 6],
            [0.1, 0.12, 0.34, 0, 0.21, 0.1, WHITE, 6, 5],         // and the back between them
        ], 0.04),
        ell(0.07, 0.035, 0.16, 0, 0.14, 0.45, WHITE, 6, 4),
        painted(neck, WHITE),
        ell(0.052, 0.055, 0.085, 0, 0.71, -0.52, WHITE, 8, 6),
        painted(new ConeGeometry(0.028, 0.12, 6).rotateX(-Math.PI / 2 - 0.25).translate(0, 0.68, -0.64), ORANGE),
        ell(0.02, 0.022, 0.026, 0, 0.725, -0.59, BLACK, 6, 4),    // the knob
        ...eyes(0.046, 0.72, -0.555, 0.011),
    ]);
}

export const fowlMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0 });
fowlMaterial.defines!.NO_WEATHER = '';
