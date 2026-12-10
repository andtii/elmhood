// Sankt Josefs katolska kapell: a red wooden house with white boards, its steep tiled gable to
// Södra Esplanaden, where the door is. See refs.md.
import { downpipe, glaze, stoop } from '@elmhood/town-kit';
import { casing, col, detail, gableOver, proud, spread } from '../../kit.tsx';

const RED = col('#7c2a1e'), WHITE = col('#eeece4'), TILE = col('#9c4a32'), STONE = col('#8b8882'), DOOR = col('#4d3524'), IRON = col('#2a2624');
const FL = 0.35, EAVE = 3.5, H = 5.2;

export default detail('Sankt Josefs kapell', (s) => {
    for (const w of s.outer) {
        w.plain(0, w.len, s.low, FL, STONE);
        w.timber(0, w.len, FL, EAVE, RED);
        for (const a of [0, w.len - 0.16]) w.block(a, a + 0.16, FL, EAVE, 0, 0.04, WHITE);
        w.block(0, w.len, FL, FL + 0.14, 0, 0.04, WHITE);
    }
    gableOver(s, [-7.02, 7.02, -5.4, 5.4], 'u', EAVE, H, { roof: TILE, wall: RED, trim: WHITE, gutter: WHITE, over: 0.5, gableOver: 0.45 });
    const ends = [...s.facing(1, 0), ...s.facing(-1, 0)], [street, back] = ends;
    for (const w of ends) {
        w.tri([0, EAVE], [w.len, EAVE], [w.len / 2, EAVE + H], RED, 0.02);
        for (const d of [-1.15, 1.15]) proud(w, w.len / 2 + d, EAVE + 0.75, 1.1, 1.3, WHITE);
    }
    for (const w of [...s.facing(0, 1), ...s.facing(0, -1)]) {
        for (const a of spread(5, 0.8, w.len - 0.8)) { glaze(w, a, 1.25, 1.1, 1.45, { frame: WHITE, cols: 2, rows: 2 }); casing(w, a, 1.25, 1.1, 1.45, WHITE); }
        downpipe(w, 0.25, FL, EAVE - 0.1, WHITE);
        downpipe(w, w.len - 0.25, FL, EAVE - 0.1, WHITE);
    }
    const a = s.near(135.66, 299.88).a;
    street.door(a, FL + 0.02, 1.7, 2.2, { colour: DOOR, casing: WHITE, double: true, glazed: 0.3 });
    stoop(s, street, a, FL, 2.4);
    for (const x of [a - 3.1, a + 3.1]) { glaze(street, x, 1.25, 1.1, 1.45, { frame: WHITE, cols: 2, rows: 2 }); casing(street, x, 1.25, 1.1, 1.45, WHITE); }
    // a little roof over the door, a cross of iron high on the gable, the name by the door
    street.block(a - 1.3, a + 1.3, 2.85, 2.97, 0, 0.9, TILE);
    for (const e of [a - 1.2, a + 1.1]) street.block(e, e + 0.1, 2.35, 2.85, 0, 0.6, WHITE);
    const c = street.len / 2;
    street.block(c - 0.07, c + 0.07, EAVE + 2.6, EAVE + 4.0, 0.02, 0.1, IRON);
    street.block(c - 0.42, c + 0.42, EAVE + 3.4, EAVE + 3.54, 0.02, 0.1, IRON);
    s.signs.on(street, a + 1.75, 1.6, 1.1, 0.22, 0.05, { text: 'Sankt Josefs kapell', fg: '#2b2522', bg: '#eeece4', font: 'Georgia, serif' });
    back.door(back.len / 2, FL + 0.02, 1.0, 2.1, { colour: DOOR, casing: WHITE });
    stoop(s, back, back.len / 2, FL);
});
