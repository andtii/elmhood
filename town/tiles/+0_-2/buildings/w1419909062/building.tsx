// Södra Esplanaden 28: a house of a storey and a half with a steep blue-grey sheet-metal roof,
// dark boards in the gables over cream walls. See refs.md.
import { FacadeStyle, chimney, downpipe, glaze, stoop } from '@elmhood/town-kit';
import { casing, col, detail, gableOver, proud, spread } from '../../kit.tsx';

const CREAM = col('#ddd0ae'), DARK = col('#4b3d33'), WHITE = col('#edeae0'), ROOF = col('#5a6d80'), FOOT = col('#827f79'), DOOR = col('#5b3a27');
const FL = 0.35, EAVE = 3.1, H = 4.4;

export default detail('Södra Esplanaden 28', (s) => {
    for (const w of s.outer) {
        w.plain(0, w.len, s.low, FL, FOOT);
        w.timber(0, w.len, FL, EAVE, CREAM);
        if (w.len < 2.4) continue;
        const main = w.len > 8;
        for (const a of spread(Math.max(1, Math.round(w.len / 3)), 0.2, w.len - 0.2)) {
            if (main && w.nu > 0.5 && a > w.len - 3) continue;
            glaze(w, a, FL + 0.85, 1.25, 1.3, { frame: WHITE, cols: 2 });
            casing(w, a, FL + 0.85, 1.25, 1.3, WHITE);
        }
    }
    gableOver(s, [-5.02, 5.02, -2.6, 4.6], 'u', EAVE, H, { roof: ROOF, wall: DARK, trim: WHITE, gutter: WHITE, over: 0.45, gableOver: 0.45, cover: FacadeStyle.Sheet });
    for (const w of [...s.facing(1, 0), ...s.facing(-1, 0)]) if (w.len > 6) {
        w.tri([0, EAVE], [w.len, EAVE], [w.len / 2, EAVE + H], DARK, 0.02);
        proud(w, w.len / 2, EAVE + 0.8, 1.4, 1.2, WHITE);
    }
    // the bay towards the street under a lower roof of its own
    gableOver(s, [-2.2, 2.1, -4.5, 0], 'v', EAVE - 0.1, 1.9, { roof: ROOF, wall: DARK, trim: WHITE, over: 0.3, gableOver: 0.35, cover: FacadeStyle.Sheet }, [true, false]);
    const long = s.facing(0, 1)[0];
    long.door(1.4, FL, 1.0, 2.1, { colour: DOOR, casing: WHITE, glazed: 0.3, crown: false });
    long.block(0.4, 2.4, 2.5, 2.62, 0, 1.0, ROOF);
    stoop(s, long, 1.4, FL);
    downpipe(long, long.len - 0.2, 0, EAVE, WHITE);
    chimney(s.m, s.f, 1.2, 1.2, EAVE + H - 1, EAVE + H + 0.8, col('#7c3a2a'));
});
