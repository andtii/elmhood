// What stands along the streets: Norra Esplanaden's trees, bowls and seats, the direction signs at
// the roundabout (roundabout.ts has the rest of it), and the corners round Missionskyrkan and Röde
// Stugan. See refs.md.
import { Color } from 'three';
import {
    armchairs, bed, bench, bikeHoops, bollard, bowl, frameBox, litterBin, picnicTable, shrubs, sortingBin, spot, summer, treePit,
    type SignSheet, type Yard,
} from '@elmhood/town-kit';

type P2 = [number, number];
const BROWN = new Color('#6b4a35'), BLUE = '#1c56a5', BOARD = new Color(BLUE), POST = new Color('#6f7375');
const PINK = new Color('#c9537d'), WHITE = new Color('#eeeae4');

/** The zebra crossing on Norra Esplanaden's centre line, and the way the street runs south from it. */
const X0 = 204.4, Z0 = 4.3, SOUTH: P2 = [-0.1718, 0.9851];
const ANGLE = Math.atan2(SOUTH[1], SOUTH[0]);
/** World place `s` metres south along the street from the crossing, `w` metres east of its centre line. */
const street = (s: number, w: number): P2 => [X0 + SOUTH[0] * s + SOUTH[1] * w, Z0 + SOUTH[1] * s - SOUTH[0] * w];

/** Seats look at the street: their backs to the houses (a bench's back is on its frame's +v). */
const seat = (w: number) => (w < 0 ? ANGLE : ANGLE + Math.PI);

export const STREET_TREES: P2[] = [...[10, 23.5, 37.5, 51.5, 65, 78].map((s) => street(s, -6)), ...[12, 26.5, 40, 54.5, 68, 79.5].map((s) => street(s, 6.2))];

export function esplanaden(b: Yard) {
    for (const [x, z] of STREET_TREES) treePit(b, x, z, ANGLE);
    const bowls: P2[] = [[14, -6], [19, -6], [45.6, -6], [15.4, 6.4], [20.4, 6.6], [57.6, 6.4], [63, 6.4]];
    for (const [i, p] of bowls.entries()) bowl(b, ...street(...p), i);
    for (const [s, w] of [[16.5, -6], [17.9, 6.8], [60.3, 6.8]] as P2[]) armchairs(b, ...street(s, w), seat(w));
    for (const [s, w] of [[42.6, -6], [58.2, -6], [45, 6.8], [73.6, 6.8]] as P2[]) bench(b, ...street(s, w), seat(w), 2, undefined, true);
    for (const [s, w] of [[27, -5.8], [56.2, -5.8], [30, 6], [71.6, 6]] as P2[]) litterBin(b, ...street(s, w), ANGLE);
    sortingBin(b, ...street(7, 6.6), ANGLE);
    // the planting and the bollards at the crossing
    bed(b, ...street(3.4, -5.7), ANGLE + Math.PI / 2, 1.9, 1.2);
    bed(b, ...street(3.4, 7.2), ANGLE + Math.PI / 2, 2.8, 1.2);
    for (const w of [-3.9, 3.9]) bollard(b, ...street(2.2, w));
    bikeHoops(b, ...street(31.5, -5.9), ANGLE, 5, 0.6);
    bikeHoops(b, ...street(71.5, -5.9), ANGLE, 5, 0.6);
    bikeHoops(b, ...street(34.6, 6.2), ANGLE, 4, 0.5);

    // the brown fence along no. 1's garden, bushes behind it
    const rail: P2[] = [[214.4, 21], [210.6, 42.4]];
    fence(b, rail[0], rail[1]);
    shrubs(b, [215.4, 22.4], [212, 41.6], 12, 0.6, WHITE);
}

/** A low brown fence of upright boards. */
function fence(b: Yard, p: P2, q: P2) {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.round(L / 2.2), ang = Math.atan2(q[1] - p[1], q[0] - p[0]), s = L / n / 2;
    for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, f = spot(b, p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, ang);
        frameBox(b.m, f, -s - 0.06, -s + 0.06, -0.06, 0.06, -0.3, 1.0, BROWN);
        for (const y of [0.25, 0.7]) frameBox(b.m, f, -s, s, -0.06, -0.02, y, y + 0.1, BROWN);
        for (let u = -s + 0.2; u < s - 0.08; u += 0.24) frameBox(b.m, f, u, u + 0.11, -0.02, 0.01, 0.1, 0.92, BROWN);
        frameBox(b.solid, f, -s, s, -0.06, 0.06, -0.3, 1, BROWN);
    }
}

/** A road sign on two posts facing along `face` (radians from east towards south). */
function roadSign(b: Yard, signs: SignSheet, x: number, z: number, face: number, wd: number, y0: number, rows: string[]) {
    const f = spot(b, x, z, face - Math.PI / 2), h = rows.length * 0.42 + 0.1;   // u along the board to its reader's right, v the way it faces
    for (const u of [-wd * 0.3, wd * 0.3]) { frameBox(b.m, f, u - 0.04, u + 0.04, -0.12, -0.04, -0.3, y0 + h, POST); frameBox(b.solid, f, u - 0.06, u + 0.06, -0.14, 0, -0.3, y0 + h, POST); }
    frameBox(b.m, f, -wd / 2, wd / 2, -0.04, 0, y0, y0 + h, BOARD);
    rows.forEach((text, i) => signs.add(f.P(-wd / 2, 0.01, y0 + 0.05 + (rows.length - 1 - i) * 0.42), f.P(wd / 2, 0.01, y0 + 0.05 + (rows.length - 1 - i) * 0.42), 0.42, { text, bg: BLUE, fg: '#ffffff' }));
}

export function hallandsvagen(b: Yard, signs: SignSheet) {
    roadSign(b, signs, 214.4, 155.4, Math.PI * 0.94, 3.4, 1.1, ['120 Tingsryd', '23  124', 'IKEA Älmhult']);
    roadSign(b, signs, 161, 123.6, 0.12, 2.6, 1.3, ['120 Traryd', 'Stena', 'IKEA museum']);
}

/** Round Missionskyrkan and Röde Stugan. */
export function corners(b: Yard) {
    // the parish hall's door: a seat and bicycles on its paving, bushes along its south wall
    bench(b, 114.4, 103.4, 1.75 - Math.PI, 1.8);
    bikeHoops(b, 115.2, 95.4, 1.75, 4, 0.5);
    shrubs(b, [95, 103.8], [104, 105.4], 6, 0.5, PINK);
    // Röde Stugan: Fontänhuset has tables on its lawn in summer
    if (summer(b)) for (const [x, z] of [[50.4, 97.4], [49.4, 101.8]] as P2[]) picnicTable(b, x, z, 1.75);
    bench(b, 50, 92.6, 1.75 - Math.PI, 1.8);
    bikeHoops(b, 54, 83.6, 1.75, 4, 0.6);
}
