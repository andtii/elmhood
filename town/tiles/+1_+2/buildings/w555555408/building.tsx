// The white garages of Skolgatan 11A, north of the house: flat roof, a dark side door. See refs.md.
import { flatRoof } from '@elmhood/town-kit';
import { bigDoor, col, detail, row, win } from '../../kit.tsx';

const WHITE = col('#e8e7e2'), TRIM = col('#b9b9b4'), DARK = col('#43303c'), ROOF = col('#5c5f61');
const TOP = 2.75;

export default detail('Skolgatan 11A garages', (s) => {
    const { m, f, walls, ring } = s;
    for (const w of walls) { w.plain(0, w.len, s.low, TOP, WHITE); w.block(0, w.len, TOP - 0.2, TOP + 0.05, 0, 0.12, TRIM); }
    flatRoof(m, f, ring, TOP - 0.1, 0.05, 0.12, ROOF, TRIM, TRIM);
    const front = s.near(357.5, -700.5).w, north = s.near(364, -707).w, side = s.near(363.5, -701.5).w;
    for (const a of [2.3, 6.2]) bigDoor(front, a, s.gnd(front, a) + 0.02, 2.6, 2.1, col('#d4d3cd'));
    north.door(2.2, s.gnd(north, 2.2) + 0.03, 0.95, 2.0, { colour: DARK, casing: TRIM, glazed: 0, crown: false });
    row(north, 1, 1.4, 1.1, 0.7, win(TRIM, 2), 4, north.len);
    row(side, 2, 1.4, 1.1, 0.7, win(TRIM, 2));
    for (const w of walls) w.done();
});
