// Nicklagården, with Achima Care's health centre towards Kungsgatan: long wings of yellow brick
// round courtyards, two storeys on the hill and three below it, flat roofs. See refs.md.
import { addFlatRoof, balcony, frameBox, glaze } from '@elmhood/town-kit';
import { col, detail, spread, windows } from '../../kit.tsx';

const BRICK = col('#b99f78'), PANEL = col('#6f5b48'), WHITE = col('#eae8e0'), FOOT = col('#8c8a85'), ROOF = col('#4d5052'), EDGE = col('#3a3d40'), DARK = col('#33373a'), SLAB = col('#b9b6ae'), METAL = col('#9ea3a5');
const STOREY = 3.3, TOP = 6.9;

export default detail('Nicklagården', (s) => {
    const { m, f, g } = s;
    const clinic = s.near(260.59, 380.48), home = s.near(191.58, 301.09);
    const o = { frame: WHITE, cols: 2, fw: 0.09 };
    // the courtyard in the middle, its walls facing in
    const c = Math.cos(f.angle), n = Math.sin(f.angle);
    const hole = (g.holes?.[0] ?? []).map(([x, z]) => [(x - f.cx) * c + (z - f.cz) * n, -(x - f.cx) * n + (z - f.cz) * c] as [number, number]);
    const area = hole.reduce((a, p, i) => { const q = hole[(i + 1) % hole.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0);
    if (area < 0) hole.reverse();
    hole.forEach((p, i) => { const q = hole[(i + 1) % hole.length]; s.wall(p[0], p[1], q[0], q[1]); });

    for (const w of s.walls) {
        const inner = !s.outer.includes(w);
        const g0 = inner ? -3 : Math.min(s.gnd(w, 0.3), s.gnd(w, w.len - 0.3));
        w.plain(0, w.len, g0 - 0.6, g0 + 0.25, FOOT);
        w.brick(0, w.len, g0 + 0.25, TOP, BRICK);
        w.block(0, w.len, TOP - 0.45, TOP + 0.12, 0, 0.1, EDGE);
        if (w.len < 2.6) continue;
        // the day rooms at the west end have tall windows
        const day = !inner && w.uv(w.len / 2, 0)[0] < -42;
        const at = spread(Math.max(1, Math.round(w.len / 3.5)), 0.4, w.len - 0.4);
        for (const y of [-STOREY, 0, STOREY]) at.forEach((a, i) => {
            const ground = inner ? -3 : s.gnd(w, a);
            if (y + 0.8 < ground) return;
            for (const d of [clinic, home]) if (w === d.w && Math.abs(a - d.a) < 3.4 && y < 1) return;
            if (day) { glaze(w, a, y + 0.35, Math.min(2.4, w.len - 0.8), 2.2, { frame: WHITE, cols: 2 }); return; }
            // the south ends of the wings have balconies
            if (w.nv > 0.9 && w.len > 12 && w.len < 22 && y >= 0 && i % 2 === 0 && y - ground > 1.5) {
                glaze(w, a, y + 0.05, 1.9, 2.15, { frame: WHITE, cols: 2 });
                balcony(w, a, 3, y, { slab: SLAB, rail: PANEL, depth: 1.5 });
                return;
            }
            windows(w, [a], y + 0.85, 1.9, 1.35, o);
            if (y > 0 && w.len > 8) w.rect(a - 0.95, a + 0.95, y - 0.3, y + 0.8, 0.02, PANEL);
        });
    }
    // the two ways in: automatic glass doors under a canopy, at the ground's height
    const entrance = ({ w, a }: typeof clinic, wd: number) => {
        const y = s.gnd(w, a, 1) + 0.06;
        w.door(a, y, 2.0, 2.3, { colour: DARK, casing: DARK, double: true, glazed: 0.9, crown: false, casingW: 0.07 });
        for (const e of [-1, 1]) if (a + e * 2.3 > 0.9 && a + e * 2.3 < w.len - 0.9) glaze(w, a + e * 2.2, y, 1.9, 2.3, { frame: DARK, rows: 2 });
        w.block(a - wd / 2, a + wd / 2, y + 2.65, y + 3.2, 0, 2.6, WHITE);
        for (const e of [a - wd / 2 + 0.15, a + wd / 2 - 0.3]) w.block(e, e + 0.15, y - 0.5, y + 2.65, 2.3, 2.45, METAL);
        w.block(a - wd / 2, a + wd / 2, y - 0.5, y - 0.04, 0, 2.7, SLAB);
        return y;
    };
    const cy = entrance(clinic, 5.4), hy = entrance(home, 5.4);
    s.signs.on(clinic.w, clinic.a, cy + 2.69, 4.8, 0.47, 2.62, { text: 'Vårdcentralen Achima Care', fg: '#ffffff', bg: '#12607a' });
    s.signs.on(home.w, home.a, hy + 2.7, 3.4, 0.45, 2.62, { text: 'Nicklagården', fg: '#2f3437' });
    // roofs: flat, with the plant on them
    addFlatRoof(m, g.footprint, g.holes ?? [], g.base + TOP, ROOF);
    for (const [u, v, l, b, h] of [[-24, -25, 5, 3, 1.8], [-5, 0, 7, 4, 2.2], [10, -2, 3, 2, 1.4], [26, 6, 6, 3.5, 2.0], [50, 0, 5, 4, 2.2], [54, 34, 3, 2, 1.3], [-16, 32, 3, 2, 1.3], [26, -18, 3, 2, 1.3], [8, -20, 3, 2, 1.2]] as const) frameBox(m, f, u - l / 2, u + l / 2, v - b / 2, v + b / 2, TOP, TOP + h, METAL);
});
