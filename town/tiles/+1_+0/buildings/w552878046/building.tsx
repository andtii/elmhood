// Norra Esplanaden 6 (OSM w552878046): the long concrete block on the east side of the street.
// Shops behind dark stone along the whole ground floor; two storeys of flats above, with deep
// balconies between concrete fins behind unbroken concrete parapets; a low-pitched roof whose
// bare grey gable faces the green plot to the south. See refs.md.
import { component } from 'sigx';
import { Color } from 'three';
import { TileWall, awning, barRail, clipU, downpipe, flatRoof, frameBox, gableRoof, type SignOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { glazing, handBuildingInParts, plainWindow, spread, windowRow } from '../../kit.ts';

const C = {
    concrete: new Color('#97938a'), parapet: new Color('#a39e93'), back: new Color('#b8b2a5'), fin: new Color('#8a867e'),
    stone: new Color('#4a4b4e'), frame: new Color('#2a2b2d'), dark: new Color('#1f2022'), white: new Color('#dcdad4'),
    roof: new Color('#4c4e50'), wood: new Color('#6b4a33'), metal: new Color('#85888b'), slab: new Color('#7c7972'),
    blue: new Color('#27407a'), red: new Color('#9c3a34'), green: new Color('#00663d'),
};

// heights above the base (m); a on the front runs north to south
const SHOP = 3.05, F1 = 3.5, STOREY = 2.8, EAVE = F1 + 2 * STOREY + 0.2, DEEP = 1.35;
const END = -31.95;   // the narrow north end of the house lies beyond this u

type Shop = { a0: number; a1: number; doors?: number[]; band?: Color; sign?: [number, number, SignOptions] };
const word = (text: string, bg: string, fg: string, font?: string): SignOptions => ({ bg, fg, font, text });
const SHOPS: Shop[] = [
    { a0: 0.4, a1: 9.2, doors: [4.3, 7.46], band: C.dark, sign: [1.45, 3.9, word('Synoptik', '#1f2022', '#f2f2f0')] },
    { a0: 9.6, a1: 16.6, doors: [11.3], band: C.dark, sign: [12.25, 3.9, word('Handelsbanken', '#1f2022', '#5f86ff')] },
    { a0: 17, a1: 20.4, doors: [18.6], band: C.red },
    { a0: 20.8, a1: 26.6, doors: [21.84], band: C.stone, sign: [23, 2.6, word('FONUS', '#4a4b4e', '#f0efe9')] },
    { a0: 27, a1: 37, doors: [30.37], band: C.green, sign: [29.45, 3.9, word('SYSTEMBOLAGET', '#00663d', '#ffd200')] },
    { a0: 37.5, a1: 45.2, doors: [41] },
    { a0: 45.6, a1: 52.4, doors: [48.8], band: C.dark },
    { a0: 52.8, a1: 59.6, doors: [57] },
    { a0: 60, a1: 63.1, doors: [61.88], band: C.dark, sign: [60.2, 2.7, word('LÅSAKUTTEN', '#1f2022', '#ffd23c')] },
    { a0: 63.3, a1: 72.6, doors: [64.38], band: C.white, sign: [65.35, 3.9, word('Länsförsäkringar', '#dcdad4', '#005aa0')] },
];

export default component<BuildingDetailProps>((ctx) => {
    // built a part a frame (kit.ts, world/steps.ts): it is a lot for one
    const group = handBuildingInParts(ctx, 'Norra Esplanaden 6', 'w552878046', function* ({ f, body, signs, ring, walls, low, facing }) {
        const front = facing(0, 1), L = front.len;
        const win = plainWindow(C.white), winDark = plainWindow(C.wood, 2);

        // ---- the shops ----
        front.panels(0, L, low, SHOP, C.stone, 0.9, 0.6);
        for (const s of SHOPS) {
            // glass between the doors, a doorway round each
            let a = s.a0;
            for (const d of [...(s.doors ?? []), Infinity]) {
                const stop = Math.min(d - 0.75, s.a1);
                if (stop - a > 0.6) glazing(front, a, stop, 0.4, 2.65, C.frame, 2.1);
                if (d === Infinity) break;
                front.door(d, -0.1, 1.15, 2.45, { colour: C.frame, casing: C.frame, casingW: 0.07, glazed: 0.85, crown: false, fanlight: 0.3 });
                a = d + 0.75;
            }
            if (s.band) front.block(s.a0, s.a1, 2.75, 3.42, 0, 0.32, s.band);
            if (s.sign) {
                const [at, len, style] = s.sign;
                signs.on(front, at + len / 2, 2.82, len, 0.5, 0.34, style);
            }
        }
        for (const [a, wd] of [[49, 5.6], [68.6, 6.6]] as const) awning(body, front, a, wd, 2.75, C.blue, 1.0, 0.45, 0.22);
        // Systembolaget's sign out from the wall
        front.block(27.2, 27.3, 3.6, 4.3, 0.3, 1.5, C.green);

        yield;
        // ---- the flats: the wall behind the balconies, floors, fins and parapets ----
        const back = new TileWall(body, f, ...front.uv(0, -DEEP), front.tu, front.tv, front.nu, front.nv, L);
        const bays = 14, b = L / bays;
        front.block(0, L, SHOP, F1 - 0.1, 0, 0.12, C.concrete);
        for (const k of [0, 1]) {
            const y = F1 + k * STOREY, top = y + STOREY - 0.2;
            back.plain(0, L, y, top, C.back);
            front.block(0.02, L - 0.02, y - 0.1, y, -DEEP, 0, C.slab);
            front.block(0.02, L - 0.02, top, top + 0.1, -DEEP, 0, C.back);
            front.block(-0.03, L + 0.03, y - 0.25, y + 0.95, -0.06, 0.28, C.parapet);
            front.block(0, L, y + 0.4, y + 0.46, 0.28, 0.3, C.fin);                  // the seam in the concrete
            front.block(0, 0.3, y, top, -DEEP, 0, C.concrete);
            front.block(L - 0.3, L, y, top, -DEEP, 0, C.concrete);
            for (let i = 0; i < bays; i++) {
                const a = i * b;
                if (i > 0) front.block(a - 0.1, a + 0.1, y, top, -DEEP, 0.1, C.fin);
                // a room out to the front at one end of the bay, the balcony along the rest of it
                const r0 = a + (i % 2 ? b - 1.9 : 0.1), r1 = r0 + 1.8, o0 = i % 2 ? a + 0.1 : r1, o1 = i % 2 ? r0 : a + b - 0.1;
                front.plain(r0, r1, y + 0.9, top, C.concrete);
                front.window((r0 + r1) / 2, y + 1.05, 1.3, 1.2, winDark);
                for (const e of [r0, r1]) front.block(e - 0.06, e + 0.06, y, top + 0.02, -DEEP, -0.01, C.concrete);
                const m = (o0 + o1) / 2;
                back.door(m - 0.85, y + 0.05, 0.9, 2.15, { colour: C.wood, casing: C.white, casingW: 0.05, glazed: 0.75, crown: false });
                back.window(m + 0.5, y + 0.85, 1.4, 1.35, winDark);
            }
        }
        back.done();
        front.block(-0.03, L + 0.03, EAVE - 0.35, EAVE + 0.35, -DEEP, 0.38, C.parapet);

        yield;
        // ---- the other sides: grey render, the flats' windows, the shops' back doors ----
        for (const w of walls) {
            if (w === front) continue;
            w.plain(0, w.len, low, 0.15, C.slab);
            w.plain(0, w.len, 0.15, EAVE, C.concrete);
            if (w.nu > 0.9 || w.len < 3) continue;                                  // the bare south gable
            const at = spread(1, w.len - 1, 3.2);
            for (const y of [F1, F1 + STOREY]) windowRow(w, at, y + 0.95, 1.4, 1.25, win);
            if (w.len > 30) {
                at.forEach((a, i) => {
                    if (i % 5 === 2) w.door(a, -0.75, 1.0, 2.1, { colour: C.metal, casing: C.frame, casingW: 0.06, crown: false });
                    else w.window(a, 1.3, 1.1, 0.7, win);
                    if (i % 4 === 1) for (const y of [F1, F1 + STOREY]) {
                        w.block(a - 1.5, a + 1.5, y - 0.15, y, 0, 1.2, C.slab);
                        barRail(w, a - 1.5, a + 1.5, y, 1.0, 1.15, C.metal, 0.5, 1.5);
                        for (const e of [a - 1.5, a + 1.45]) w.block(e, e + 0.05, y, y + 1.0, 0, 1.17, C.metal);
                    }
                });
            }
        }
        // the north end's balconies towards the street have bar railings
        const north = facing(-1, 0);
        for (const y of [F1, F1 + STOREY]) barRail(north, 0.3, north.len - 0.3, y, 1.0, 0.1, C.metal, 0.4, 2);

        yield;
        // ---- roofs ----
        const mid = -0.4, W = 10.9, ridge = EAVE + 1.9;
        gableRoof(body, f.sub(0, mid, 0), { u0: END, u1: 36.73, W, eave: EAVE + 0.15, ridge, over: 0.3, gableOver: [0.1, 0.12], thick: 0.18, colour: C.roof, under: C.slab, fascia: C.dark });
        for (const [u, s] of [[END, -1], [36.73, 1]] as const)
            body.tri(f.P(u, mid - W, EAVE), f.P(u, mid + W, EAVE), f.P(u, mid, ridge - 0.15), C.concrete, f.N(s, 0, 0));
        flatRoof(body, f, clipU(ring, -40, END + 0.02), EAVE, 0.1, 0.18, C.roof, C.slab, C.dark);
        for (const u of [-24, -7, 12, 29]) {
            frameBox(body, f, u, u + 1.1, mid - 0.4, mid + 0.4, ridge - 0.5, ridge + 0.7, C.slab);
            frameBox(body, f, u - 0.06, u + 1.16, mid - 0.46, mid + 0.46, ridge + 0.7, ridge + 0.78, C.dark);
        }
        downpipe(facing(1, 0), 0.4, low + 0.4, EAVE, C.metal);
    });
    return () => <primitive object={group} />;
});
