// The mallards and the swan as they lie on the water: one mesh each, y = 0 where the water comes to, facing -z. A drake with his green head and white collar, a
// brown hen, a mute swan with its neck in a bend and the knob over its bill. The young are the same, smaller, in a colour laid over. A little larger than life.
import { BufferGeometry, Color, ConeGeometry, MeshStandardMaterial, TubeGeometry, CatmullRomCurve3, Vector3 } from 'three';
import { painted } from '../world/painted.ts';
import { body, ell, melted } from './shapes.ts';
import type { Bird } from './waterfowl.ts';

const c = (s: string) => new Color(s);
const GREY = c('#a9a8a3'), WING = c('#857d74'), BREAST = c('#4f3428'), BLACK = c('#17161a'), GREEN = c('#1f5a3c'), WHITE = c('#f1efe9'), YELLOW = c('#d3b23c'), INK = c('#0d0c0c');
const BROWN = c('#8a6b49'), DARK = c('#5d452f'), BUFF = c('#a78a64'), OLIVE = c('#8b6f33'), ORANGE = c('#d9762b');
/** Laid over the young ones. */
export const DOWN: Record<Bird['model'], Color> = { drake: new Color(1, 1, 1), hen: new Color(1.5, 1.45, 1.05), swan: new Color(0.5, 0.46, 0.42) };

const eyes = (x: number, y: number, z: number, r: number) => [-1, 1].map((s) => ell(r * 0.7, r * 1.2, r, s * x, y, z, INK, 5, 3));

function mallard(back: Color, side: Color, front: Color, stern: Color, head: Color, bill: Color, ring: Color | null): BufferGeometry {
    return body([
        ...melted([
            [0.1, 0.085, 0.19, 0, 0.035, 0.02, side, 10, 7],
            [0.075, 0.05, 0.15, 0, 0.085, 0.05, back, 8, 6],      // the folded wings
            [0.082, 0.08, 0.09, 0, 0.04, -0.13, front, 8, 6],     // breast
            [0.055, 0.045, 0.09, 0, 0.065, 0.19, stern, 7, 5],    // stern and tail
        ], 0.02),
        ell(0.03, 0.012, 0.06, 0, 0.088, 0.27, ring ?? back, 6, 3),
        ...melted([
            [0.038, 0.075, 0.04, 0, 0.12, -0.165, head, 7, 5],
            [0.045, 0.045, 0.055, 0, 0.195, -0.19, head, 8, 6],
        ], 0.015),
        ...(ring ? [ell(0.044, 0.01, 0.045, 0, 0.095, -0.16, ring, 8, 3)] : []),
        ell(0.022, 0.01, 0.042, 0, 0.18, -0.265, bill, 6, 4),
        ...eyes(0.042, 0.205, -0.207, 0.009),
    ]);
}
export const drakeGeometry = () => mallard(WING, GREY, BREAST, BLACK, GREEN, YELLOW, WHITE);
export const henGeometry = () => mallard(DARK, BROWN, BUFF, BROWN, BUFF, OLIVE, null);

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
