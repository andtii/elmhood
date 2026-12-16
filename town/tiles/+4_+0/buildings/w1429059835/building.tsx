// Haganässkolan's pavilion by the turning place (OSM w1429059835): a low row of grey modules with
// blue-framed windows, a white door in its end and ramps along the north side. See refs.md.
import { Color } from 'three';
import { LocalFrame, MeshBuilder, blockWalls, frameBox, glaze, groundIn, solidBoxes, steelDoor, type CladWall, type GenBuilding, type SolidBox } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { GALV, WHITE } from '../../school.ts';

const DARK = new Color('#2b2e31'), STEEL = new Color('#9aa0a3');
const SHEET = new Color('#c9cccb'), POST = new Color('#5f666b'), BLUE = new Color('#2f63a8'), ROOF = new Color('#8a9094'), BAND = new Color('#7b848a'), UNIT = new Color('#9aa0a2');
/** u along the south front from the west corner eastwards, v out to the south; the floor over the ground. */
const SW: [number, number] = [1184.2, -45.6], L = 39.5, D = 13.2, FLOOR = 145.15, H = 3.3;
const frame = () => new LocalFrame(SW[0], SW[1], 0.1777, FLOOR);
/** The ramps and landings along the north side: [from u, to u]. */
const LANDINGS = [[33, 36], [20, 23], [7, 10]] as const;

export const collider = (_gen: GenBuilding) => solidBoxes(frame(), [
    [0, L, -D, 0, -2, H], ...LANDINGS.flatMap(([u0, u1]): SolidBox[] => [[u0, u1, -D - 1.6, -D, -2, 0], [u0, u1, -D - 1.65, -D - 1.55, 0, 1], [u0 - 0.05, u0 + 0.05, -D - 1.6, -D, 0, 1]]),
]);

export default detail('haganas-paviljong', (s) => {
    const { m } = s, f = frame(), gy = groundIn(s, f, FLOOR), w = blockWalls(m, f, 0, L, 0, -D);
    const long = (x: CladWall, doors: readonly number[]) => {
        for (const a of doors) steelDoor(x, a, WHITE, 1, 2.15, 0, 0);
        for (let a = 0; a + 3.2 < x.len; a += 3.29) {
            x.block(a, a + 0.22, -0.2, H - 0.45, 0, 0.06, POST);
            if (doors.some((d) => Math.abs(d - a - 1.75) < 1.3)) continue;
            glaze(x, a + 1.75, 0.95, 2.6, 1.55, { frame: BLUE, cols: 2, fw: 0.12 });
        }
    };
    long(w.front, []); long(w.back, LANDINGS.map(([u0, u1]) => L - (u0 + u1) / 2));
    steelDoor(w.right, 2.6, WHITE, 1, 2.15, 0, 0);
    for (const x of [w.front, w.back, w.left, w.right]) { x.plain(0, x.len, -1.5, -0.2, DARK); x.metal(0, x.len, -0.2, H, SHEET); x.done(); }
    for (const x of [w.front, w.back]) x.block(0, x.len, H - 0.5, H + 0.05, 0, 0.1, BAND);
    for (const x of [w.left, w.right]) x.block(0, x.len, H - 0.1, H + 0.05, 0, 0.06, BAND);
    frameBox(m, f, 0, L, -D, 0, H, H + 0.04, ROOF);
    for (const u of [30, 12]) { frameBox(m, f, u - 0.6, u + 0.6, -4.6, -3.6, H, H + 0.9, UNIT); frameBox(m, f, u - 0.7, u + 0.7, -4.7, -3.5, H + 0.9, H + 1, POST); }
    // ramps: a landing at each door, a slope away from it, rails
    for (const [u0, u1] of LANDINGS) {
        const v0 = -D - 1.6, v1 = -D, e = u1 + 4, g = gy(e, v0);
        frameBox(m, f, u0, u1, v0, v1, -0.12, 0, GALV);
        m.quad(f.P(u1, v0, 0), f.P(u1, v1, 0), f.P(e, v1, g), f.P(e, v0, g), STEEL, [0, 1, 0]);
        for (const y of [0.5, 1]) { for (const d of [-1, 1]) { m.quad(f.P(u0, v0, y), f.P(u1, v0, y), f.P(u1, v0, y + 0.05), f.P(u0, v0, y + 0.05), GALV, f.N(0, d, 0)); m.quad(f.P(u1, v0, y), f.P(e, v0, g + y), f.P(e, v0, g + y + 0.05), f.P(u1, v0, y + 0.05), GALV, f.N(0, d, 0)); m.quad(f.P(u0, v0, y), f.P(u0, v1, y), f.P(u0, v1, y + 0.05), f.P(u0, v0, y + 0.05), GALV, f.N(d, 0, 0)); } }
        for (const u of [u0, (u0 + u1) / 2, u1, (u1 + e) / 2, e]) { const y = u <= u1 ? 0 : g * ((u - u1) / (e - u1)); frameBox(m, f, u - 0.025, u + 0.025, v0 - 0.025, v0 + 0.025, -1, y + 1.05, GALV); }
    }
    frameBox(m, f, L + 2.2, L + 3.4, -12.4, -11.4, -1.2, 0.7, UNIT);
    for (const [o, y] of [[1.2, -0.02], [1.6, -0.3]]) frameBox(m, f, L, L + o, -3.3, -1.9, -1.5, y, GALV);
});
