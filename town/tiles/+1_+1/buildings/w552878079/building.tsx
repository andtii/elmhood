// Norra Esplanaden 18 (OSM w552878079): the red brick block of flats north of Brunnstigen.
//   - On the esplanade: a cream ground floor at the south end, white shop fronts with pilasters at
//     the north end (hairdressers Saxess and Klippet, Pernillas Hälsa), two floors of brick above,
//     and two glazed stair towers rising through a barrel roof.
//   - A long wing behind it along Brunnstigen, with Föreningshuset (ABF) on the ground floor.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color } from 'three';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { type CladWall, Site, balcony, barrel, downpipe, flatRoof, frenchRail, glaze, hipRoof, shopDoor, shopWindows, spread, wallFan } from '../../kit.ts';

const C = {
    brick: new Color('#8a5442'), cream: new Color('#e2d8ba'), white: new Color('#e6e6e2'), frame: new Color('#3d4145'), win: new Color('#eceae4'),
    roof: new Color('#3f4145'), sill: new Color('#77716a'), plinth: new Color('#8b8880'), grey: new Color('#8e9396'), rail: new Color('#2c2e31'),
};
const G = 3.1, F = 2.95, EAVE = G + 2 * F;

export default component<BuildingDetailProps>((ctx) => {
    const s = new Site(ctx.props.gen, ctx.props.heightAt);
    const { f, m, low } = s;
    const walls = s.raise();
    const front = walls.reduce((a, w) => (w.nu < -0.9 && w.len > a.len ? w : a), walls.find((w) => w.nu < -0.9)!);
    const south = walls.find((w) => w.nv > 0.9 && w.len > 30)!;
    for (const w of walls) {
        if (w === front) { w.plain(0, 20.2, low, G, C.white); w.plain(20.2, w.len, low, G, C.cream); } else { w.plain(0, w.len, low, 0.3, C.plinth); w.plain(0, w.len, 0.3, G, C.cream); }
        w.brick(0, w.len, G, EAVE, C.brick);
        w.block(0, w.len, EAVE - 0.15, EAVE, 0, 0.12, C.roof);
        w.block(0, w.len, G - 0.06, G + 0.08, 0, 0.05, C.plinth);
    }
    const upper = (w: CladWall, a: number, k: number, wd = 1.3) => glaze(w, a, G + k * F + 0.85, wd, 1.45, { frame: C.win, cols: 2, sill: C.sill });

    // ---- the esplanade ----
    const towers = [4.2, 21.6];
    const saxess = s.along(front, 307.11, -354.46), klippet = s.along(front, 301.72, -340.41), halsa = s.along(front, 300.25, -336.57);
    for (const d of [saxess, klippet, halsa]) shopDoor(s, front, d, 2.5, C.frame);
    shopWindows(s, front, 6.2, 19.8, 2.6, C.win, 2.2, 0.55, [saxess]);
    for (let a = 6.2; a < 20; a += 2.267) front.block(a - 0.14, a + 0.14, low, G - 0.3, 0, 0.08, C.white);
    front.block(5.8, 20.2, G - 0.42, G, 0, 0.35, C.white);
    for (const a of [24, 27.6, 32]) if (Math.abs(a - klippet) > 1.4 && Math.abs(a - halsa) > 1.4) glaze(front, a, s.groundAt(front, a) + 1.15, 1.5, 1.35, { frame: C.win, cols: 2, sill: C.sill });
    s.signs.on(front, saxess, G - 0.38, 1.9, 0.34, 0.37, { text: 'SAXESS', fg: '#1d1d1f', weight: '600' });
    s.signs.on(front, klippet, 2.62, 1.7, 0.36, 0.03, { text: 'Klippet', fg: '#6c2138', font: 'Georgia, serif', italic: true });
    s.signs.on(front, halsa, 2.62, 2.4, 0.34, 0.03, { text: 'Pernillas Hälsa', fg: '#3f5f3a', font: 'Georgia, serif' });
    s.signs.on(front, 13.5, G - 0.38, 2.6, 0.34, 0.37, { text: 'LÅSAKUTEN', fg: '#1f4f8f' });
    for (let k = 0; k < 2; k++) for (const a of spread(0.8, front.len - 0.8, 2.65)) {
        if (towers.some((t) => Math.abs(t - a) < 2)) continue;
        if (Math.round(a / 2.65) % 4 === 3) { glaze(front, a, G + k * F + 0.15, 1.2, 2.15, { frame: C.win, cols: 2 }); frenchRail(front, a, G + k * F + 0.12, 1.2, C.rail); } else upper(front, a, k, 1.35);
    }
    // the glazed stair towers: a door, glass up past the eaves, a round top
    for (const t of towers) {
        const r = 1.25, top = EAVE + 0.5, y0 = s.groundAt(front, t);
        front.block(t - r, t + r, y0 - 0.4, top, 0, 0.45, C.grey);
        front.door(t, y0 + 0.06, 1.2, 2.1, { colour: C.frame, casing: C.grey, glazed: 0.85, sash: C.frame, crown: false });
        front.rect(t - 0.6, t + 0.6, y0 + 0.06, y0 + 2.16, 0.46, C.frame);
        front.pane(t - 0.5, t + 0.5, y0 + 0.2, y0 + 2.06, 0.47, 0.3);
        const rows = 5, gy = y0 + 2.5;
        for (let i = 0; i < rows; i++) for (const c of [-1, 1]) {
            const ya = gy + ((top - gy) * i) / rows, yb = gy + ((top - gy) * (i + 1)) / rows;
            front.pane(t + (c < 0 ? -r + 0.1 : 0.04), t + (c < 0 ? -0.04 : r - 0.1), ya + 0.04, yb - 0.04, 0.46, 0.25 + i * 0.05);
        }
        wallFan(front, t, top, r, 0, Math.PI, 0.45, C.grey, 12);
        wallFan(front, t, top, r - 0.16, 0, Math.PI, 0.47, C.sill, 12);
        for (const p of [0.25, 0.5, 0.75]) { const c = Math.cos(p * Math.PI), q = Math.sin(p * Math.PI); m.quad(front.at(t, top, 0.49), front.at(t + 0.06, top, 0.49), front.at(t + 0.06 + c * (r - 0.1), top + q * (r - 0.1), 0.49), front.at(t + c * (r - 0.1), top + q * (r - 0.1), 0.49), C.grey, front.n); }
        barrel(front, t, top, r + 0.08, -5, 0.6, C.roof);
        for (const e of [-1, 1]) front.block(t + e * r - 0.03, t + e * r + 0.03, EAVE, top, -5, 0.45, C.brick);
    }
    for (const a of [2.4, 20.1, 33.9]) downpipe(front, a, 0.3, EAVE, C.frame);

    // ---- Brunnstigen: Föreningshuset ----
    {
        const abf = s.along(south, 320.12, -324.13), y = s.groundAt(south, abf, 0.8) + 0.1;
        south.door(abf, y, 1.7, 2.2, { colour: C.frame, casing: C.grey, double: true, glazed: 0.7, sash: C.frame, crown: false });
        south.block(abf - 1.5, abf + 1.5, y + 2.45, y + 2.6, 0, 1.3, C.grey);
        s.signs.on(south, abf, y + 2.68, 2.8, 0.36, 0.03, { text: 'FÖRENINGSHUSET', fg: '#ffffff', bg: '#8d2f2b' });
        for (const a of spread(1, south.len - 1, 3)) if (Math.abs(a - abf) > 2) glaze(south, a, 0.75, 1.7, 1.5, { frame: C.win, cols: 2, sill: C.sill });
    }
    const stacks = [8, 26, 38];
    for (let k = 0; k < 2; k++) {
        for (const a of spread(1, south.len - 1, 3)) {
            const c = stacks.find((q) => Math.abs(q - a) < 2);
            if (c === undefined) upper(south, a, k);
        }
        for (const c of stacks) { glaze(south, c, G + k * F + 0.1, 2.2, 2.2, { frame: C.win, cols: 3 }); balcony(south, c, 3.6, G + k * F + 0.06, { slab: C.grey, rail: C.white, depth: 1.4 }); }
    }
    // ---- the other sides ----
    for (const w of walls) {
        if (w === front || w === south || w.len < 3) continue;
        for (const a of spread(0.8, w.len - 0.8, 3.1)) {
            glaze(w, a, 0.95, 1.2, 1.3, { frame: C.win, cols: 2, sill: C.sill });
            for (let k = 0; k < 2; k++) upper(w, a, k, 1.2);
        }
    }
    // ---- the roofs ----
    const us = s.ring.map((p) => p[0]), vs = s.ring.map((p) => p[1]), u0 = Math.min(...us), v0 = Math.min(...vs), v1 = Math.max(...vs), over = { eave: EAVE + 0.24, over: 0.4, colour: C.roof, under: C.frame };
    flatRoof(m, f, s.ring, EAVE, 0.45, 0.16, C.roof, C.frame, C.frame);
    hipRoof(m, f.sub(u0 + 8.73, (v0 + v1) / 2, Math.PI / 2), { u0: -(v1 - v0) / 2, u1: (v1 - v0) / 2, W: 8.73, ridge: EAVE + 3.6, ...over });
    hipRoof(m, f.sub((u0 + 19.35) / 2, v1 - 8.9, 0), { u0: -(19.35 - u0) / 2, u1: (19.35 - u0) / 2, W: 8.9, ridge: EAVE + 3.6, ...over });

    const built = s.finish('Norra Esplanaden 18');
    ctx.onUnmounted(built.dispose);
    return () => <primitive object={built.group} />;
});
