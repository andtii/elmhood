// What a train has on it: brake dust from below and on the roof, and snow where snow lies. A train by a platform fills the picture, so nothing of it
// is worked out on the pixel: how much there is stands in the vertices' colours, in their fourth number, which nothing else uses (a car is not seen
// through). 1: clean; under it: that much dust (made with the model, build.ts); over it: that much snow (laid on in the vertex shader, material.ts).
import { FITTING, MARK, NUMBER, PAINT, PANE, RIBS, STRIPES, WORD, type V3 } from './build.ts';

/** What is outside on a car: its walls, its roof and what hangs under them, not its lamps, panes and inside. */
export const outside = (kind: number) => kind === PAINT || kind === MARK || kind === NUMBER || kind === WORD || kind === RIBS || kind === STRIPES || kind === FITTING;
/** Never so much that what is under the floor is all one brown. */
const MOST = 0.36;

const slow = (x: number, k: number) => Math.sin(x * 2.3 + k) * Math.sin(x * 0.9 + 1.7 * k);
/** How much dust there is at a place on the car (x along it, y from the top of the rail): most by the rail, none by the windows, some on the roof. */
export function dustAt([x, y, z]: V3): number {
    const w = slow(x, z > 0 ? 1 : 4);
    if (y < 2.4) { const t = Math.min(1, Math.max(0, (2.05 + 0.25 * w - y) / 1.5)); return Math.min(MOST, 0.62 * t * t); }
    return y > 3.3 ? Math.min(1, (y - 3.3) / 0.4) * (0.24 + 0.1 * w) : 0;
}

/** The fourth number of a pane that looks along the train, not out from its side: for the drops of rain on it. (A windscreen drawn on the paint of a nose has the paint's, which is less.) */
export const ENDWAYS = 0.99;
/** So far off (m) drops are drawn on the panes. */
export const PANE_DROPS = 8;

/** The fourth number at a corner of a surface: `ahead`, how much it looks along the train; `turns`: it is on a bogie, where there is more to see than dust. */
export const wearAt = (kind: number, p: V3, ahead: number, turns = false) => outside(kind) ? Math.min(ENDWAYS - 0.01, 1 - dustAt(p) * (turns ? 0.5 : 1)) : kind === PANE && Math.abs(ahead) > 0.6 ? ENDWAYS : 1;

/** In the vertex shader, after the colour is read: snow on what looks up, and frozen here and there to the bogies (not to their wheels). Needs `uGround` and `aKind`. */
export const SNOWED = (bogie: number, wheels: number) => /* glsl */ `
if ( uGround.x > 0.3 && vColor.a < ${(ENDWAYS - 0.005).toFixed(3)} ) {
    float lies = smoothstep( 0.45, 0.75, normal.y ) * ( 0.93 + 0.06 * sin( position.x * 1.7 + 3.0 * position.z ) );
    if ( aKind.y > ${bogie}.0 - 0.5 && aKind.y < ${wheels}.0 - 0.5 ) lies = max( lies, 0.65 * max( 0.0, sin( position.x * 2.7 + 4.0 * position.y ) * sin( position.z * 3.1 + position.x ) ) );
    vColor.a = mix( vColor.a, 2.0, smoothstep( 0.3, 0.7, uGround.x ) * lies );
}
`;
/** On the pixel: the colour under what lies on it; dust is greyer where the roads are salted. */
export const WORN = /* glsl */ `
#ifdef WORLD_SHADING
diffuseColor.rgb = mix( diffuseColor.rgb, vColor.a > 1.0 ? vec3( 0.86, 0.89, 0.93 ) : mix( vec3( 0.15, 0.105, 0.075 ), vec3( 0.34, 0.33, 0.32 ), 0.7 * max( uGround.x, uGround.z ) ), abs( vColor.a - 1.0 ) * ( 1.0 - glassy ) );
#endif
`;
