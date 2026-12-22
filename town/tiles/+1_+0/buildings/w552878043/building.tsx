// Smålandsposten's house (OSM w552878043): the yellow stone-town house on the corner of Norra
// Esplanaden and Köpmangatan, from the early 1900s. Two storeys and a green sheet-metal mansard
// with dormers, a round-headed gable with a round window over the street front, and a little
// green dome on the corner. A grey metal canopy runs over the shop floor. See refs.md.
import { component } from 'sigx';
import { Color } from 'three';
import { barrel, boxDormer, downpipe, flatRoof, frameBox, lathe, mansardFace, offsetRing, wallFan, type V3, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { handBuilding, spread } from '../../kit.ts';

const C = {
    wall: new Color('#e2cd8c'), pale: new Color('#efe3bb'), plinth: new Color('#77736c'), red: new Color('#7b342a'),
    roof: new Color('#56705c'), seam: new Color('#455c4a'), canopy: new Color('#6d6f6e'), rib: new Color('#57595a'),
    door: new Color('#4a2a20'), brick: new Color('#8a4a38'), glass: new Color('#2c3338'),
};
const PL = 0.55, BELT = 3.8, EAVE = 6.6, TOP = 8.9, IN = 1.5, K = (TOP - EAVE) / IN;
const TURRET = 2.0;
// along the street front, a from the north corner: the gable, doors
const GABLE = 19, DOORS = [8.64, 13.6, 23, 31.87];

export default component<BuildingDetailProps>((ctx) => {
    const group = handBuilding(ctx, 'Smålandspostens hus', ({ f, body, signs, ring, walls, low, ground, facing }) => {
        const front = facing(0, 1), koping = facing(-1, 0), L = front.len;
        const up: WindowOptions = { casing: C.pale, sash: C.red, casingW: 0.1, transom: 0.66, sashes: 2, crown: false, recess: 0.1 };
        const shop: WindowOptions = { ...up, casing: C.red, casingW: 0.07, transom: 0.75 };

        for (const w of walls) {
            w.plain(0, w.len, low, PL, C.plinth);
            w.plain(0, w.len, PL, EAVE, C.wall);
            if (w !== front) w.belt(0, w.len, BELT - 0.15, 0.2, C.pale);
            w.block(0, w.len, EAVE - 0.4, EAVE - 0.2, 0, 0.1, C.pale);
            w.block(0, w.len, EAVE - 0.2, EAVE, 0, 0.35, C.pale);                  // the cornice
        }

        // ---- the street front ----
        for (const a of [2.6, 5.6, 8.7, 11.8, 14.6, 23.5, 26.6, 29.6, 32.4]) front.window(a, 4.15, 1.05, 1.75, up);
        for (const d of [-1.6, 0, 1.6]) front.window(GABLE + d, 4.15, 0.85, 1.75, up);
        for (const a of [2.3, 5.4, 11.1, 16.4, 19.6, 26, 28.9]) front.window(a, 0.9, 1.6, 1.8, shop);
        // (the pavement climbs along the front: there a door stands on it)
        const sill = (d: number) => Math.max(-0.15, ground(...front.uv(d, 0.4)) + 0.05);
        for (const d of DOORS) front.door(d, sill(d), 1.15, 2.6, { colour: C.door, casing: C.red, casingW: 0.08, glazed: 0.45, crown: false, fanlight: 0.35 });
        for (const d of DOORS) front.block(d - 0.8, d + 0.8, low, sill(d), 0, 0.45, C.plinth);
        // the metal canopy, round the corner into Köpmangatan
        for (const w of [front, koping]) {
            mansardFace(body, f, w.uv(-0.55, 0.55), w.uv(w.len + (w === koping ? 0.55 : 0), 0.55), w.uv(0, 0.04), w.uv(w.len, 0.04), 2.98, 3.75, C.canopy, C.rib);
            w.block(0, w.len, 2.94, 2.98, 0, 0.55, C.rib);
        }
        const face = { font: 'Georgia, serif' };
        signs.add(front.at(27.1, 3.02, 0.58), front.at(31.1, 3.02, 0.58), 0.75, { ...face, text: 'SMÅLANDSPOSTEN', bg: '#f4f3ee', fg: '#151515', weight: '800' });
        for (const y of [3.02, 3.73]) front.block(27.1, 31.1, y, y + 0.04, 0.56, 0.6, C.glass);
        for (const a of [27.1, 31.06]) front.block(a, a + 0.04, 3.02, 3.77, 0.56, 0.6, C.glass);
        signs.add(front.at(7.2, 3.33, 0.58), front.at(10.2, 3.33, 0.58), 0.44, { ...face, text: 'Smålands', bg: '#1b1b1c', fg: '#f2f1ec', italic: true });
        signs.add(front.at(7.2, 3.02, 0.58), front.at(10.2, 3.02, 0.58), 0.31, { ...face, text: 'FASTIGHETSBYRÅ', bg: '#1b1b1c', fg: '#f2f1ec', italic: true });

        // the round-headed gable over the front, a green barrel roof behind it
        {
            const R = 2.3, yc = 7.7, out = 0.12;
            front.block(GABLE - 2.9, GABLE + 2.9, EAVE - 0.2, 7.1, -0.6, out, C.wall);
            front.block(GABLE - R, GABLE + R, 7.1, yc, -0.6, out, C.wall);
            wallFan(front, GABLE, yc, R, 0, Math.PI, out, C.wall, 18);
            barrel(front, GABLE, yc, R + 0.1, -3.2, out + 0.12, C.roof, 12);
            for (let i = 0; i < 12; i++) {
                const t0 = (i / 12) * Math.PI, t1 = ((i + 1) / 12) * Math.PI, r = R + 0.1;
                const P = (t: number, o: number): V3 => front.at(GABLE + Math.cos(t) * r, yc + Math.sin(t) * r, o);
                // the pale rim
                const q0 = front.at(GABLE + Math.cos(t0) * (R - 0.2), yc + Math.sin(t0) * (R - 0.2), out + 0.03), q1 = front.at(GABLE + Math.cos(t1) * (R - 0.2), yc + Math.sin(t1) * (R - 0.2), out + 0.03);
                body.quad(P(t0, out + 0.03), P(t1, out + 0.03), q1, q0, C.pale, front.n);
            }
            for (const s of [-1, 1]) front.block(GABLE + s * 2.6 - 0.35, GABLE + s * 2.6 + 0.35, 7.1, 7.22, -0.6, out + 0.08, C.pale);
            wallFan(front, GABLE, yc + 0.35, 0.72, 0, Math.PI * 2, out + 0.02, C.red, 18);
            wallFan(front, GABLE, yc + 0.35, 0.58, 0, Math.PI * 2, out + 0.03, C.glass, 18);
            front.block(GABLE - 0.6, GABLE + 0.6, yc + 0.33, yc + 0.38, out, out + 0.05, C.red);
            front.block(GABLE - 0.03, GABLE + 0.03, yc - 0.25, yc + 0.95, out, out + 0.05, C.red);
        }

        // ---- Köpmangatan and the yard ----
        for (const a of spread(0.5, koping.len - 0.5, 3)) { koping.window(a, 4.15, 1.05, 1.75, up); koping.window(a, 0.9, 1.5, 1.8, shop); }
        for (const w of walls) {
            if (w === front || w === koping || w.len < 3) continue;
            for (const a of spread(0.6, w.len - 0.6, 3.2)) { w.window(a, 4.2, 1.0, 1.5, up); w.window(a, 0.95, 1.0, 1.4, up); }
        }

        // ---- the mansard, its dormers and the corner dome ----
        const inner = offsetRing(ring, -IN);
        ring.forEach((p, i) => {
            const j = (i + 1) % ring.length;
            mansardFace(body, f, p, ring[j], inner[i], inner[j], EAVE, TOP, C.roof, C.seam);
        });
        flatRoof(body, f, inner, TOP, 0.12, 0.12, C.seam, C.roof, C.seam);
        const dormer = (w: typeof front, a: number) => {
            const d = boxDormer(body, f, w, a, 1.5, EAVE + 0.35 * K, 1.45, K, 0.35, C.wall, C.roof);
            d.window(0.75, EAVE + 0.35 * K + 0.25, 0.9, 1.0, { ...up, casingW: 0.06, transom: null });
            d.done();
        };
        for (const a of [6.2, 10.2, 13.8, 24.6, 28.2, 31.8]) dormer(front, a);
        for (const a of spread(3.6, koping.len - 3.4, 4.5)) dormer(koping, a);
        const su = -17.38 + 1.2, sv = 10.15 - 1.2;
        lathe(body, f, su, sv, [[TURRET, EAVE - 0.2], [TURRET, 8.3]], C.wall);
        lathe(body, f, su, sv, [[TURRET + 0.3, 8.25], [TURRET + 0.3, 8.45], [TURRET + 0.05, 8.5]], C.pale);
        lathe(body, f, su, sv, [[2.05, 8.5], [2.1, 9.0], [1.8, 9.7], [1.15, 10.3], [0.7, 10.6], [0.6, 11.2], [0.75, 11.3], [0.5, 11.75], [0.08, 12.1], [0.04, 13.0], [0, 13.05]], C.roof);
        for (const t of [0.1, 0.3, 0.5, 0.7, 0.9, 1.5]) {
            const u = su + Math.cos(t * Math.PI) * (TURRET - 0.09), v = sv + Math.sin(t * Math.PI) * (TURRET - 0.09);
            frameBox(body, f.sub(u, v, t * Math.PI), -0.05, 0.05, -0.32, 0.32, 7.0, 8.0, C.red);
            frameBox(body, f.sub(u, v, t * Math.PI), -0.05, 0.07, -0.25, 0.25, 7.07, 7.93, C.glass);
        }
        for (const [u, v] of [[-6, 4], [8, 2], [13, -5]] as const) {
            frameBox(body, f, u - 0.4, u + 0.4, v - 0.35, v + 0.35, TOP, TOP + 1.4, C.brick);
            frameBox(body, f, u - 0.46, u + 0.46, v - 0.41, v + 0.41, TOP + 1.4, TOP + 1.5, C.plinth);
        }
        for (const a of [15.6, L - 0.25]) downpipe(front, a, 3.75, EAVE - 0.2, C.rib);
    });
    return () => <primitive object={group} />;
});
