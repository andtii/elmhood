// The concert's trailer stage, its lamps, the dance floor laid on the grass and the band's instruments, all in the
// stage's own frame (x to the band's right, -z out from the front, y from the ground under it).
import { BoxGeometry, CircleGeometry, Color, CylinderGeometry, PlaneGeometry, Vector3, type BufferGeometry } from 'three';
import { joined, painted, placed, rod } from '../world/painted.ts';
import { DECK, FLOOR } from './place.ts';

const { w: W, d: D, h: H } = DECK;
/** The roof over the deck (m), and the poles that hold it. */
const ROOF = H + 3.05, POST = 0.06;
const BLUE = '#2e3a5c', WOOD = '#8a6a48', BOARD = '#a5825a', CREAM = '#efe6d4', RED = '#c9503a', YELLOW = '#f2c14e', STEEL = '#8b929c', BLACK = '#26272c', GREY = '#4a4d55', SKIN = '#efe9dc', BRASS = '#d8b04a';

const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, turn?: readonly [number, number, number]) => placed(painted(new BoxGeometry(w, h, d), c), [x, y, z], undefined, turn);
const drum = (r: number, h: number, x: number, y: number, z: number, c: string, lying = false) => {
    const turn = lying ? [Math.PI / 2, 0, 0] as const : undefined;
    const lid = (s: number) => placed(painted(new CylinderGeometry(r * 0.94, r * 0.94, 0.012, 14), SKIN), lying ? [x, y, z + (s * h) / 2] : [x, y + (s * h) / 2, z], undefined, turn);
    return [placed(painted(new CylinderGeometry(r, r, h, 14, 1), c), [x, y, z], undefined, turn), lid(1), lid(-1)];
};
const line = (a: readonly [number, number, number], b: readonly [number, number, number], r: number, c: string) => painted(rod(new Vector3(...a), new Vector3(...b), r), c);

/** Where the lamps under the roof's front edge hang, and where the band stands: singer, guitar, bass, drums. */
export const LAMPS = [-2.6, -1.55, -0.5, 0.5, 1.55, 2.6].map((x) => ({ x, y: ROOF - 0.32, z: -D / 2 + 0.05 }));
export const BAND = [{ x: 0, z: -1.05 }, { x: 1.75, z: -0.65 }, { x: -1.75, z: -0.55 }, { x: 0, z: 1.12 }] as const;

export function stage(): BufferGeometry {
    const p: BufferGeometry[] = [
        // the trailer: its bed, down to the ground whatever the lawn does, the boards of the deck, a red edge in front
        box(W, H + 0.75, D, 0, (H - 0.75) / 2 - 0.02, 0, BLUE), box(W, 0.05, D, 0, H - 0.005, 0, WOOD), box(W + 0.04, 0.1, 0.05, 0, H - 0.03, -D / 2, RED),
        // its back, in broad stripes
        ...Array.from({ length: 6 }, (_, i) => box(W / 6, ROOF - H, 0.08, -W / 2 + (W / 6) * (i + 0.5), (ROOF + H) / 2, D / 2 - 0.06, i % 2 ? CREAM : i % 4 ? YELLOW : RED)),
        // the roof, a little higher in front, and what holds it
        box(W + 0.5, 0.1, D + 0.5, 0, ROOF + 0.1, 0, CREAM, [0.05, 0, 0]), box(W + 0.5, 0.2, 0.06, 0, ROOF + 0.18, -D / 2 - 0.24, BLUE),
        ...[-1, 1].map((s) => box(POST * 2, ROOF - H + 0.1, POST * 2, s * (W / 2 - 0.08), (ROOF + H) / 2 + 0.05, -D / 2 + 0.1, STEEL)),
        line([-W / 2, ROOF - 0.14, -D / 2 + 0.1], [W / 2, ROOF - 0.14, -D / 2 + 0.1], 0.035, STEEL),
        ...LAMPS.map((l) => placed(painted(new CylinderGeometry(0.075, 0.12, 0.26, 10), BLACK), [l.x, l.y + 0.06, l.z], undefined, [0.75, 0, 0])),
        // the wheels, the drawbar and two steps up at the side
        ...[-0.55, 0.55].flatMap((z) => [-1, 1].map((s) => placed(painted(new CylinderGeometry(0.36, 0.36, 0.2, 14), BLACK), [s * (W / 2 - 0.02), 0.3, z], undefined, [0, 0, Math.PI / 2]))),
        box(1.3, 0.1, 0.12, -W / 2 - 0.6, 0.42, 0.9, STEEL), box(0.5, 0.32, 0.8, W / 2 + 0.25, 0.14, 1.15, GREY),
        // the loudspeakers, on the grass at either side
        ...[-1, 1].flatMap((s) => [
            box(0.72, 1.9, 0.62, s * (W / 2 + 0.62), 0.6, -D / 2 + 0.2, BLACK),
            ...[0.3, 0.85, 1.3].map((y, i) => placed(painted(new CircleGeometry(i === 2 ? 0.12 : 0.24, 14), GREY), [s * (W / 2 + 0.62), y, -D / 2 - 0.115], undefined, [0, Math.PI, 0])),
        ]),
        // amplifiers, the wedges in front of the band, the microphone
        box(0.62, 0.62, 0.34, 1.75, H + 0.33, 0.75, BLACK), box(0.56, 0.42, 0.02, 1.75, H + 0.3, 0.57, GREY), box(0.66, 0.9, 0.36, -1.75, H + 0.47, 0.8, BLACK), box(0.6, 0.72, 0.02, -1.75, H + 0.45, 0.61, GREY),
        ...[-0.9, 0.9].map((x) => box(0.5, 0.26, 0.3, x, H + 0.13, -D / 2 + 0.28, BLACK, [0.5, 0, 0])),
        line([0, H, -1.5], [0, H + 1.3, -1.5], 0.012, STEEL), placed(painted(new CylinderGeometry(0.13, 0.15, 0.03, 12), BLACK), [0, H + 0.02, -1.5]),
        line([0, H + 1.3, -1.52], [0, H + 1.36, -1.4], 0.028, BLACK),
        // the drums: on a mat, the big one lying, two on it, one on the floor, a small one, the hi-hat and a cymbal, the stool
        box(2, 0.02, 1.35, 0, H + 0.03, 0.85, RED),
        ...drum(0.29, 0.4, 0, H + 0.33, 0.5, RED, true), ...drum(0.14, 0.17, -0.17, H + 0.76, 0.5, RED), ...drum(0.15, 0.18, 0.17, H + 0.76, 0.5, RED),
        ...drum(0.2, 0.34, 0.56, H + 0.36, 0.9, RED), ...drum(0.17, 0.13, -0.42, H + 0.58, 0.78, CREAM),
        ...([[-0.74, 0.62, 0.86, 0.17], [0.74, 0.42, 1.18, 0.22]] as const).flatMap(([x, z, y, r]) => [line([x, H, z], [x, H + y, z], 0.012, STEEL), placed(painted(new CylinderGeometry(0.01, r, 0.025, 14), BRASS), [x, H + y, z], undefined, [0.12, 0, 0])]),
        placed(painted(new CylinderGeometry(0.17, 0.14, 0.48, 12), BLACK), [BAND[3].x, H + 0.26, BAND[3].z]),
    ];
    return joined(p);
}
/** The lamps' glasses, which shine by themselves. */
export const glasses = () => joined(LAMPS.map((l) => placed(painted(new CircleGeometry(0.11, 12), '#ffffff'), [l.x, l.y - 0.045, l.z - 0.095], undefined, [0.75 - Math.PI / 2 + Math.PI, 0, 0])));

/** The dance floor's boards on the lawn: `up(x, z)`: how high the ground is there over the stage's own. */
export function danceFloor(up: (x: number, z: number) => number): BufferGeometry {
    const n = 11, g = new PlaneGeometry(W, FLOOR, n, 5).rotateX(-Math.PI / 2).translate(0, 0, -D / 2 - FLOOR / 2), pos = g.attributes.position!;
    for (let i = 0; i < pos.count; i++) pos.setY(i, up(pos.getX(i), pos.getZ(i)) + 0.05);
    const flat = painted(g.toNonIndexed(), BOARD), c = flat.attributes.color!, dark = new Color(WOOD);
    // (two triangles a piece, the pieces across first: every other board is darker)
    for (let i = 0; i < c.count; i++) if (Math.floor(i / 6) % n % 2) c.setXYZ(i, dark.r, dark.g, dark.b);
    flat.computeVertexNormals();
    g.dispose();
    return flat;
}

/** An electric guitar, or a bass: longer, held across the belly, its neck to the player's left. In the figure's frame, from its feet. */
export function guitar(bass: boolean): BufferGeometry {
    const c = bass ? '#3f8f7a' : RED, long = bass ? 0.86 : 0.7, z = -0.27, at = (s: number): [number, number, number] => [0.08 - Math.cos(0.42) * s, 0.8 + Math.sin(0.42) * s, z];
    return joined([
        placed(painted(new CylinderGeometry(0.15, 0.15, 0.05, 14), c), at(0), [1, 1, 0.86], [Math.PI / 2, 0, 0]), placed(painted(new CylinderGeometry(0.115, 0.115, 0.05, 12), c), at(0.15), undefined, [Math.PI / 2, 0, 0]),
        line(at(0.1), at(long), 0.02, '#6b4a2f'), placed(painted(new BoxGeometry(0.13, 0.065, 0.03), BLACK), at(long + 0.05), undefined, [0, 0, -0.42]),
        placed(painted(new BoxGeometry(0.03, 0.1, 0.012), BLACK), [at(0.02)[0], at(0.02)[1], z - 0.03], undefined, [0, 0, -0.42]),
    ]);
}
/** A pair of drumsticks' one, in the hand's own frame. */
export const stick = () => line([0, 0, 0.05], [0, 0.03, -0.3], 0.011, BOARD);
