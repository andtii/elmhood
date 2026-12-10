// Älmhults Trafikskola, Södra Esplanaden 24: two pale rendered storeys under a hipped tiled roof;
// the driving school's door is on the Oxtorget side. See refs.md.
import { chimney, downpipe, glaze, hipRoof, stoop } from '@elmhood/town-kit';
import { col, detail, spread, windows } from '../../kit.tsx';

const WALL = col('#dcd3bd'), BELT = col('#c7bda4'), TRIM = col('#f2efe6'), ROOF = col('#6f4436'), FOOT = col('#837f78'), DOOR = col('#2f4f43');
const FL = 0.3, UP = 3.2, EAVE = 6.1, RIDGE = 8.7;

export default detail('Älmhults Trafikskola', (s) => {
    const o = { frame: TRIM, sill: TRIM, cols: 2 };
    const school = s.near(93.04, 315.93), street = s.facing(0, -1)[0];
    for (const w of s.outer) {
        w.plain(0, w.len, s.low, FL, FOOT);
        w.plain(0, w.len, FL, EAVE, WALL);
        w.block(0, w.len, UP - 0.1, UP + 0.08, 0, 0.04, BELT);
        for (const y of [FL, UP]) for (const a of spread(Math.round(w.len / 2.8), 0.6, w.len - 0.6)) {
            if (y === FL && ((w === school.w && Math.abs(a - school.a) < 3.6) || (w === street && Math.abs(a - w.len / 2) < 1.5))) continue;
            windows(w, [a], y + 0.8, 1.4, 1.4, o);
        }
        for (const a of [0.2, w.len - 0.2]) downpipe(w, a, 0, EAVE, TRIM);
    }
    const { w, a } = school;
    w.door(a, FL, 1.1, 2.2, { colour: DOOR, casing: TRIM, glazed: 0.7, crown: false });
    stoop(s, w, a, FL, 1.8);
    for (const x of [a - 2.1, a + 2.1]) glaze(w, x, FL + 0.6, 2.2, 1.7, { frame: TRIM, cols: 2 });
    s.signs.on(w, a, FL + 2.45, 4.4, 0.42, 0.06, { text: 'Älmhults Trafikskola', fg: '#ffffff', bg: '#1f6b4a' });
    s.signs.on(street, 3.2, UP - 0.75, 3.8, 0.42, 0.06, { text: 'Trafikskola', fg: '#ffffff', bg: '#1f6b4a' });
    const b = street.len / 2;
    street.door(b, FL, 1.2, 2.2, { colour: col('#5f4632'), casing: TRIM, glazed: 0.6, crown: false });
    street.block(b - 1.2, b + 1.2, FL + 2.5, FL + 2.62, 0, 1.2, ROOF);
    stoop(s, street, b, FL, 1.9);
    hipRoof(s.m, s.f, { u0: -9.5, u1: 9.4, W: 7.5, eave: EAVE, ridge: RIDGE, over: 0.6, thick: 0.16, colour: ROOF, under: TRIM, fascia: TRIM });
    chimney(s.m, s.f, 1.5, -1.2, RIDGE - 0.8, RIDGE + 0.7, col('#7b4c3b'));
});
