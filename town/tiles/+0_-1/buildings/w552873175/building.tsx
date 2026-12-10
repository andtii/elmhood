// Qstar, Södra Esplanaden 5: the petrol station's red canopy with its pumps, the little payment
// hut and the price sign. See refs.md.
import { type LocalFrame, MeshBuilder, LocalFrame as Frame, flatRoof, frameBox, type GenBuilding } from '@elmhood/town-kit';
import { col, detail } from '../../kit.tsx';

const RED = col('#c8202a'), WHITE = col('#ecebe6'), DARK = col('#2b2d30'), STONE = col('#8f8c86'), YELLOW = col('#f2c230'), UNDER = col('#e4e4e0');
const LOW = 4.5, TOP = 5.5;
const POSTS = [[-5.2, 0], [0, 0], [5.2, 0]], PUMPS = [[-2.6, 0], [2.6, 0]];
// the sign by the street and the hut beyond the canopy, as (u, v)
const PYLON = [2.5, 15.5], HUT = [11.6, 1.5];

/** What you walk into, from y0 up: the same shapes are drawn and collide. */
function solids(m: MeshBuilder, f: LocalFrame, y0: number) {
    for (const [u, v] of POSTS) frameBox(m, f, u - 0.22, u + 0.22, v - 0.22, v + 0.22, y0, LOW + 0.1, RED);
    for (const [u, v] of PUMPS) {
        frameBox(m, f, u - 0.45, u + 0.45, v - 0.28, v + 0.28, y0, 1.35, WHITE);
        frameBox(m, f, u - 0.45, u + 0.45, v - 0.28, v + 0.28, 1.35, 1.75, RED);
    }
    frameBox(m, f, HUT[0] - 2.2, HUT[0] + 2.2, HUT[1] - 1.2, HUT[1] + 1.2, y0, 2.3, WHITE);
    for (const s of [-0.85, 0.85]) frameBox(m, f, PYLON[0] + s - 0.09, PYLON[0] + s + 0.09, PYLON[1] - 0.09, PYLON[1] + 0.09, y0 - 0.3, 2.2, DARK);
    frameBox(m, f, -7.4, 7.4, -4.6, 4.6, LOW, TOP - 0.01, UNDER);
}

export function collider(g: GenBuilding) {
    const m = new MeshBuilder();
    solids(m, Frame.of(g), -1);
    return m.trimesh();
}

export default detail('Qstar', (h) => {
    const { m, f, signs } = h;
    solids(m, f, h.low);
    // the canopy's red edge, higher than its roof
    for (const w of h.walls) {
        w.block(0, w.len, LOW - 0.1, TOP + 0.15, 0, 0.1, RED);
        w.block(0, w.len, LOW + 0.02, LOW + 0.1, 0.1, 0.12, YELLOW);
        if (w.len > 10) signs.on(w, w.len - 2.4, LOW + 0.25, 3.4, 0.75, 0.13, { text: 'Qstar', bg: '#c8202a', fg: '#f7d23a' });
        else signs.on(w, w.len / 2, LOW + 0.25, 3.4, 0.75, 0.13, { text: 'Qstar', bg: '#c8202a', fg: '#f7d23a' });
    }
    flatRoof(m, f, h.ring, TOP, 0, 0.1, STONE, UNDER, RED);
    // the island, the pumps' screens and hoses
    const g = Math.max(...POSTS.map(([u, v]) => h.ground(u, v)));
    frameBox(m, f, -6.2, 6.2, -0.75, 0.75, h.low, g + 0.14, STONE);
    for (const [u, v] of PUMPS) for (const s of [-1, 1]) {
        const a = v + s * 0.28, b = v + s * 0.31;
        frameBox(m, f, u - 0.3, u + 0.3, Math.min(a, b), Math.max(a, b), 0.95, 1.25, DARK);
        frameBox(m, f, u + 0.32, u + 0.4, Math.min(a, v + s * 0.4), Math.max(a, v + s * 0.4), 0.2, 1.1, DARK);
    }
    // lights under the canopy
    for (const u of [-4, 0, 4]) for (const v of [-2.4, 2.4]) frameBox(m, f, u - 0.35, u + 0.35, v - 0.35, v + 0.35, LOW - 0.04, LOW + 0.02, col('#fbf7e8'));
    // the hut: a red band, a door
    frameBox(m, f, HUT[0] - 2.25, HUT[0] + 2.25, HUT[1] - 1.25, HUT[1] + 1.25, 2.3, 2.6, RED);
    frameBox(m, f, HUT[0] - 2.23, HUT[0] - 2.2, HUT[1] - 0.45, HUT[1] + 0.45, h.ground(HUT[0], HUT[1]) + 0.02, 2.0, DARK);
    // the price sign: red with the Q over yellow figures
    const [pu, pv] = PYLON, y = h.ground(pu, pv);
    frameBox(m, f, pu - 1, pu + 1, pv - 0.14, pv + 0.14, y + 1.9, y + 4.9, RED);
    for (const [p, q] of [[[pu + 1, pv - 0.14], [pu - 1, pv - 0.14]], [[pu - 1, pv + 0.14], [pu + 1, pv + 0.14]]] as const) for (const flip of [false, true]) {
        const w = flip ? h.wall([q[0], q[1]], [p[0], p[1]]) : h.wall([p[0], p[1]], [q[0], q[1]]);
        // only the face whose normal points away from the board
        if ((w.nv > 0) !== (p[1] > pv)) continue;
        signs.on(w, 1, y + 4.05, 1.8, 0.75, 0.02, { text: 'Q STAR', bg: '#c8202a', fg: '#f7d23a' });
        ['95', '98', 'Diesel'].forEach((t, i) => signs.on(w, 1, y + 3.35 - i * 0.6, 1.7, 0.5, 0.02, { text: t, bg: '#1e2022', fg: '#f2f2ee' }));
    }
});
