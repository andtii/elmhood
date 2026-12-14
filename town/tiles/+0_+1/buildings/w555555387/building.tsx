// Norra Esplanaden 13 (OSM w555555387): the long block on the west side of Norra Esplanaden
// between Köpmangatan and the Blackbird corner. One OSM footprint, built as four parts:
//   - Lindex (south end): a single-storey shop on the Köpmangatan corner, with a grey fascia
//     and the red sign. Behind it is a three-storey block in light ribbed cladding, with
//     ribbon windows on both upper floors and a low gable facing Köpmangatan.
//   - The red brick middle: three storeys with punched white windows and shops on the ground
//     floor (montico, Olofssons kläder with red awnings).
//   - The Swedbank block (north): a ground-floor arcade with cash machines and a passage to the
//     yard, three floors of open galleries behind white parapet bands, and a steep roof ending
//     in a plain dark brick gable (Blackbird sign) at the north end.
//   - Behind all of it: a single-storey hall towards the station car park, with a red brick
//     base, high windows and light cladding above.
// Blackbird, at the arcade's north end, can be walked into (pub.ts: its measures and the collider, which
// also opens the arcade; pub-inside.ts: the room; pub-art.ts: its pictures; ../../halls.ts). See refs.md.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, Wall, addFlatRoof, createBuildingMaterial, frameBox, gableRoof, type GenBuilding, type WindowOptions } from '@elmhood/town-kit';
import { useRoom } from '../../../../../apps/client/src/hall/room.ts';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { inParts } from '../../../../../apps/client/src/world/steps.ts';
import { TileWall } from '../../wall.ts';
import { Signs } from '../../signs.ts';
import { DOOR, FLOOR, PAVING, VR as PUB_V, WINDOW, columns, pubCollider } from './pub.ts';
import { lid, roomSteps } from './pub-inside.ts';

export const collider = (g: GenBuilding) => pubCollider(g);

const C = {
    brick: new Color('#9c4c39'),
    brickDark: new Color('#6b3a2d'),
    brickArcade: new Color('#5a3a30'),
    clad: new Color('#dadcd9'),
    cladDark: new Color('#b9bcbc'),
    band: new Color('#5d6167'),
    fascia: new Color('#8c9095'),
    frame: new Color('#3e4247'),
    white: new Color('#efeee9'),
    panel: new Color('#e9e8e2'),
    roof: new Color('#3b3e43'),
    flat: new Color('#8f9294'),
    soffit: new Color('#e2ded6'),
    sign: new Color('#c8202b'),
    signBlue: new Color('#27408b'),
    awning: new Color('#b5473a'),
    metal: new Color('#9ea3a8'),
    wood: new Color('#7a5a3f'),
    atm: new Color('#2f6fae'),
};

// frame: u runs south along Norra Esplanaden, v west (v = VE is the street wall)
const UN = -46.7, UAS = 34.0, UST = 39.81;   // north end, Lindex block's south gable, street corner
const UBC = -8.0, UAB = 19.5;                // Swedbank | brick, brick | Lindex
const VE = -19.05;
const VB = -7.6, VA = -4.0;                  // back walls: brick + Swedbank part, Lindex block
const HP = 4.8;                              // single-storey hall and corner shop
const T = 0.16;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const low = (g.ground ?? g.base) - g.base - 0.3;
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const zA = ground(28, VE - 2) + 0.05, zB = ground(5, VE - 2) + 0.05, zC = ground(-28, VE - 2) + 0.05;
    const zP = Math.max(zA, zB, zC);

    const walls: Wall[] = [];
    const signs = new Signs();
    const flat = (w: Wall, a: number, y0: number, wd: number, h: number, style: Parameters<Signs['add']>[2], out = 0.05) =>
        signs.add([w.at(a - wd / 2, y0, out), w.at(a + wd / 2, y0, out)], h, style);
    const LINDEX = { bg: '#d0202e', fg: '#ffffff', weight: '700', spacing: 0.12, lines: [{ text: 'LINDEX' }] };
    /** wall from the left end (seen from outside) at (ou, ov), facing (nu, nv) */
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
        const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
        walls.push(w);
        return w;
    };
    /** wall along a footprint edge, facing away from the inside point (iu, iv) */
    const edge = (u0: number, v0: number, u1: number, v1: number, iu: number, iv: number) => {
        const L = Math.hypot(u1 - u0, v1 - v0), tu = (u1 - u0) / L, tv = (v1 - v0) / L;
        let nu = tv, nv = -tu;
        if ((iu - u0) * nu + (iv - v0) * nv > 0) { nu = -nu; nv = -nv; }
        // Wall convention: t = (nv, -nu), so start from whichever end makes that true
        return tu * nv - tv * nu > 0 ? wall(u0, v0, nu, nv, L) : wall(u1, v1, nu, nv, L);
    };
    const win: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.07, transom: null, sashes: 2, crown: false, recess: 0.14 };
    const winG: WindowOptions = { ...win, casing: C.frame, sash: C.frame, sashes: 1 };
    const sill = (w: Wall, a0: number, a1: number, y: number) => w.block(a0, a1, y - 0.06, y, -0.02, 0.08, C.metal);
    /** shop glazing between a0 and a1 in dark frames, mullions about every `bay` metres */
    const glazing = (w: Wall, a0: number, a1: number, y0: number, y1: number, bay = 1.8, col = C.frame) => {
        const n = Math.max(1, Math.round((a1 - a0) / bay)), b = (a1 - a0) / n;
        w.holes.push([a0, a1, y0, y1]);
        for (let i = 0; i < n; i++) w.pane(a0 + i * b, a0 + (i + 1) * b, y0, y1, -0.12, 0.2 + (i % 4) * 0.15);
        for (let i = 0; i <= n; i++) w.block(a0 + i * b - 0.05, a0 + i * b + 0.05, y0, y1, -0.12, 0.02, col);
        w.block(a0, a1, y0 - 0.06, y0, -0.12, 0.03, col);
        w.block(a0, a1, y1, y1 + 0.06, -0.12, 0.03, col);
    };
    /** a ribbon of windows with mullions every `bay` metres */
    const ribbon = (w: Wall, a0: number, a1: number, y0: number, y1: number, bay = 1.25) => glazing(w, a0, a1, y0, y1, bay, C.frame);

    const shown = new Group(), group = new Group();
    const way = f.P(DOOR.u, PUB_V, 0);
    const out = f.N(0, -1, 0);
    const room = useRoom({ name: 'Blackbird', door: [way[0], way[2]], out: [out[0], out[2]], place: 'n12822689801', lid: lid(f), steps: roomSteps(f) });
    group.add(shown, room.group);
    const made: { dispose(): void }[] = [];
    ctx.onUnmounted(() => { room.dispose(); for (const d of made) d.dispose(); });
    // built a part a frame (world/steps.ts): it is a lot for one
    void inParts(ctx, shown, (function* () {
        // ================================ single-storey hall ================================
        // Footprint edges in the frame, all except the street front and the parts the tall blocks cover.
        const yP = zP + HP;
        const hall: [number, number, number, number][] = [
            [39.9, 8.54, 10.79, 13.96], [10.79, 13.96, 3.08, 3.85], [3.08, 3.85, -5.27, 4.16], [-5.27, 4.16, -5.73, VB],
            [-12.01, VB, -11.77, -1.36], [-11.77, -1.36, -15.61, 6.23], [-15.61, 6.23, -15.68, 19.11],
            [-15.68, 19.11, -38.48, 18.97], [-38.48, 18.97, -38.39, -0.09], [-38.39, -0.09, -46.71, -0.12], [-46.71, -0.12, -46.70, VB],
        ];
        for (const [u0, v0, u1, v1] of hall) {
            const w = edge(u0, v0, u1, v1, -20, 5);
            w.plain(0, w.len, low, zP + 3.0, C.brick);
            w.plain(0, w.len, zP + 3.0, yP, C.clad);
            w.block(0, w.len, zP + 2.95, zP + 3.05, 0, 0.08, C.band);
            w.block(0, w.len, yP - 0.05, yP + 0.25, 0, 0.12, C.band);
            if (w.len > 8) for (let a = 2.5; a < w.len - 2.5; a += 3.2) w.window(a, zP + 1.6, 1.6, 1.1, winG);
        }
        // back of the courtyard notch, between the Swedbank and brick parts (the passage comes out here)
        {
            const w = edge(-5.73, VB, -12.01, VB, -9, -12);
            w.plain(0, w.len, low, yP, C.brickArcade);
        }
        addFlatRoof(body, g.footprint, g.holes ?? [], g.base + yP + 0.25, C.flat);

        yield;
        // ================================ Lindex: corner shop ================================
        {
            const corner: [number, number, number, number][] = [[UAS, VE, UST, VE], [UST, VE, 41.73, -16.39], [41.73, -16.39, 43.24, -14.29], [43.24, -14.29, 43.84, -10.36], [43.84, -10.36, 46.71, 7.27], [46.71, 7.27, 39.9, 8.54]];
            for (const [u0, v0, u1, v1] of corner) {
                const w = edge(u0, v0, u1, v1, 30, -5);
                w.rect(0, w.len, low, zA + 0.5, 0, C.brick);
                w.plain(0, w.len, zA + 3.35, yP, C.fascia);
                if (w.len > 4) {
                    glazing(w, 0.25, w.len - 0.25, zA + 0.5, zA + 3.3);
                    w.rect(0, 0.25, zA + 0.5, zA + 3.35, 0, C.fascia);
                    w.rect(w.len - 0.25, w.len, zA + 0.5, zA + 3.35, 0, C.fascia);
                } else w.rect(0, w.len, zA + 0.5, zA + 3.35, 0, C.fascia);
                w.block(0, w.len, zA + 3.3, zA + 3.42, 0, 0.18, C.band);
                if (w.len > 10) flat(w, w.len / 2, zA + 3.65, 2.6, 0.62, LINDEX, 0.14);   // the sign on the Köpmangatan side
                if (u0 === UAS) flat(w, w.len / 2, zA + 3.65, 2.6, 0.62, LINDEX, 0.14);   // and on Norra Esplanaden
            }
        }

        yield;
        // ================================ Lindex: three-storey block ================================
        {
            const F1 = 4.1, F2 = 7.05, EAVE = 10.0, PITCH = 0.22, W = (VA - VE) / 2, VC = (VE + VA) / 2;
            const y = (h: number) => zA + h, eave = y(EAVE), ridge = eave + W * PITCH;
            const s = wall(UAS, VE, 0, -1, UAS - UAB);           // street, a = 0 at the south gable
            const gS = wall(UAS, VA, 1, 0, VA - VE);              // south gable above the corner shop
            const b = wall(UAB, VA, 0, 1, UAS - UAB);             // back
            // ground floor: Lindex windows on a brick plinth, brick piers
            s.rect(0, s.len, low, y(0.55), 0, C.brick);
            for (let i = 0; i < 4; i++) {
                const a0 = 0.6 + i * 3.6, a1 = a0 + 3.0;
                glazing(s, a0, a1, y(0.55), y(3.3), 1.5);
                s.rect(a0 - 0.6, a0, y(0.55), y(3.3), 0, C.brick);
            }
            s.rect(0.6 + 4 * 3.6 - 0.6, s.len, y(0.55), y(3.3), 0, C.brick);
            s.rect(0, s.len, y(3.3), y(F1), 0, C.fascia);
            s.block(0, s.len, y(F1) - 0.1, y(F1), 0, 0.2, C.band);
            // the two upper floors: light cladding with ribbon windows and dark bands
            for (const w of [s, gS]) {
                w.plain(0, w.len, w === s ? y(F1) : yP + 0.25, eave - T, C.clad);
                for (const fl of [F1, F2]) {
                    const a0 = w === gS ? 1.0 : 0.6, a1 = w.len - (w === gS ? 1.0 : 0.6);
                    ribbon(w, a0, a1, y(fl + 0.9), y(fl + 2.25));
                    w.block(0, w.len, y(fl + 0.75), y(fl + 0.9), 0, 0.05, C.band);
                }
                for (let k = 1; k < 30; k++) {   // vertical ribs on the cladding between the ribbons
                    const a = k * 0.6;
                    if (a > w.len - 0.1) break;
                    w.block(a - 0.02, a + 0.02, y(F2 + 2.3), eave - T, 0, 0.03, C.cladDark);
                    w.block(a - 0.02, a + 0.02, y(F1 + 2.3), y(F2 + 0.75), 0, 0.03, C.cladDark);
                }
            }
            // the gable triangle: vertical boards
            body.tri(gS.at(0, eave - T), gS.at(gS.len, eave - T), gS.at(W, ridge - T), C.clad, gS.n);
            for (let a = 0.4; a < gS.len; a += 0.4) {
                const h = (a < W ? a : gS.len - a) * PITCH;
                gS.block(a - 0.03, a + 0.03, eave - T, eave - T + h - 0.05, 0, 0.04, C.cladDark);
            }
            b.plain(0, b.len, yP + 0.25, eave - T, C.clad);
            for (const fl of [F1, F2]) for (let a = 1.5; a < b.len - 1; a += 2.6) b.window(a, y(fl + 0.9), 1.2, 1.3, winG);
            gableRoof(body, f.sub(0, VC, 0), { u0: UAB, u1: UAS, W, eave, ridge, over: 0.3, gableOver: [0, 0.35], thick: T, colour: C.roof, under: C.soffit, fascia: C.white });
        }

        yield;
        // ================================ red brick middle ================================
        {
            const F1 = 3.7, F2 = 6.55, EAVE = 9.5, PITCH = 0.32, W = (VB - VE) / 2, VC = (VE + VB) / 2;
            const y = (h: number) => zB + h, eave = y(EAVE), ridge = eave + W * PITCH;
            const s = wall(UAB, VE, 0, -1, UAB - UBC);           // a = 0 at the Lindex side
            const b = wall(UBC, VB, 0, 1, UAB - UBC);
            s.plain(0, s.len, y(0.45), eave - T, C.brick);
            b.plain(0, b.len, yP + 0.25, eave - T, C.brick);
            s.rect(0, s.len, low, y(0.45), 0, C.brickDark);
            // ground floor: a run of shops, then the montico glazing and a stair door near the north end
            glazing(s, 0.6, 9.0, y(0.45), y(3.1), 2.1);
            glazing(s, 9.8, 14.6, y(0.45), y(3.1), 2.4);
            s.door(15.6, y(0.05), 1.2, 2.4, { colour: C.frame, casing: C.frame, glazed: 0.85, sash: C.frame, fanlight: 0.4, crown: false });
            glazing(s, 16.6, 21.0, y(0.45), y(3.1), 2.2);
            glazing(s, 21.8, s.len - 0.6, y(0.45), y(3.1), 2.2);
            // awnings over Olofssons (the north shops) and the shop sign
            for (const [a0, a1] of [[16.5, 21.1], [21.7, s.len - 0.5]] as const) {
                const A = s.at(a0, y(3.05), 0.05), B = s.at(a1, y(3.05), 0.05), Cc = s.at(a1, y(2.35), 1.1), D = s.at(a0, y(2.35), 1.1);
                body.quad(A, B, Cc, D, C.awning, f.N(0, -1, 1.2));
                body.quad(D, Cc, s.at(a1, y(2.15), 1.1), s.at(a0, y(2.15), 1.1), C.awning, s.n);
            }
            flat(s, 21.5, y(3.18), 4.4, 0.38, { bg: '#27408b', fg: '#ffffff', weight: '700', spacing: 0.1, lines: [{ text: 'OLOFSSONS KLÄDER' }] }, 0.08);
            flat(s, 12.2, y(3.2), 1.9, 0.42, { bg: '#ffffff', fg: '#1d2b4f', weight: '600', lines: [{ text: 'montico' }] }, 0.06);
            // Lindex's ground floor carries on into the brick part: the name on the glass
            flat(s, 4.8, y(2.3), 1.8, 0.4, { fg: '#c8202b', weight: '700', spacing: 0.12, lines: [{ text: 'LINDEX' }] }, 0.0);
            // upper floors: white windows in pairs, some with French balconies
            const N = 9, bay = (s.len - 1.0) / N;
            for (const fl of [F1, F2]) {
                for (let i = 0; i < N; i++) {
                    const a = 0.5 + (i + 0.5) * bay;
                    if (i % 3 === 1) {
                        s.window(a, y(fl + 0.25), 1.0, 2.1, { ...win, sashes: 1 });
                        s.block(a - 0.65, a + 0.65, y(fl + 0.2), y(fl + 1.15), 0.05, 0.3, C.panel);
                    } else { s.window(a, y(fl + 0.9), 1.2, 1.35, win); sill(s, a - 0.7, a + 0.7, y(fl + 0.9)); }
                }
                for (let a = 1.5; a < b.len - 1; a += 3.0) b.window(a, y(fl + 0.9), 1.2, 1.35, win);
            }
            gableRoof(body, f.sub(0, VC, 0), { u0: UBC, u1: UAB, W, eave, ridge, over: 0.35, gableOver: [0, 0], thick: T, colour: C.roof, under: C.soffit, fascia: C.white });
            // the brick end wall above the Lindex block's roof (its eave is a little higher), filled flush
            const e = wall(UAB, VE, 1, 0, VB - VE);
            void e;
        }

        yield;
        // ================================ Swedbank gallery block ================================
        {
            const F = [3.5, 6.4, 9.3], EAVE = 12.3, PITCH = 0.8, W = (VB - VE) / 2, VC = (VE + VB) / 2, D = 1.7;
            const y = (h: number) => zC + h, eave = y(EAVE), ridge = eave + W * PITCH;
            const VR = VE + D;                                      // recessed wall behind the galleries
            const r = wall(UBC, VR, 0, -1, UBC - UN);               // a = 0 at the south (brick) end: gallery floors
            const rG = wall(UBC, VR, 0, -1, UBC - UN);              // the same plane: the arcade
            const n = wall(UN, VE, -1, 0, VB - VE);                 // north gable, a = 0 at the street
            const b = wall(UN, VB, 0, 1, UBC - UN);
            const sEnd = wall(UBC, VB, 1, 0, VB - VE);              // south end above the brick part's roof
            // recessed wall: dark brick arcade below, light render behind the galleries
            rG.plain(0, rG.len, low, y(F[0]), C.brickArcade);
            r.plain(0, r.len, y(F[0]), eave - T, C.panel);
            // passage to the yard at the south end
            rG.holes.push([0.4, 3.4, y(0), y(3.0)]);
            rG.rect(0.4, 3.4, y(0), y(3.0), -(VB - VR) + 0.2, C.brickArcade);
            // arcade: cash machines, shop glazing, doors
            rG.block(4.6, 5.3, y(0.9), y(1.9), 0, 0.15, C.atm);
            rG.block(6.0, 6.7, y(0.9), y(1.9), 0, 0.15, C.atm);
            flat(rG, 5.65, y(2.05), 2.4, 0.32, { bg: '#ff5f00', fg: '#ffffff', weight: '700', lines: [{ text: 'Swedbank' }] }, 0.16);
            rG.door(8.2, y(0.02), 1.6, 2.4, { colour: C.frame, casing: C.frame, glazed: 0.9, sash: C.frame, fanlight: 0.5, crown: false });
            glazing(rG, 9.6, 24.0, y(0.3), y(3.0), 2.4);
            // Blackbird: its window without panes (one sees the room), its door, a ramp up to it
            {
                const a0 = UBC - WINDOW.u1, a1 = UBC - WINDOW.u0, b = (a1 - a0) / WINDOW.bays;
                rG.holes.push([a0, a1, WINDOW.y0, WINDOW.y1]);
                for (let i = 0; i <= WINDOW.bays; i++) rG.block(a0 + i * b - 0.04, a0 + i * b + 0.04, WINDOW.y0, WINDOW.y1, -0.12, 0.02, C.frame);
                for (const q of [WINDOW.y0 - 0.06, WINDOW.y1]) rG.block(a0, a1, q, q + 0.06, -0.14, 0.03, C.frame);
                rG.door(UBC - DOOR.u, FLOOR, DOOR.w, DOOR.h, { colour: C.frame, casing: C.frame, glazed: 0.9, double: true, crown: false, way: true });
                const d0 = DOOR.u - DOOR.w / 2 - 0.2, d1 = DOOR.u + DOOR.w / 2 + 0.2;
                body.quad(f.P(d0, PUB_V - 0.8, PAVING - 0.03), f.P(d1, PUB_V - 0.8, PAVING - 0.03), f.P(d1, PUB_V, FLOOR), f.P(d0, PUB_V, FLOOR), C.flat, f.N(0, 0, 1));
                body.quad(f.P(d0, PUB_V, FLOOR + 0.003), f.P(d1, PUB_V, FLOOR + 0.003), f.P(d1 - 0.2, PUB_V + 0.14, FLOOR + 0.003), f.P(d0 + 0.2, PUB_V + 0.14, FLOOR + 0.003), C.metal, f.N(0, 0, 1));
                for (const q of [d0, d1]) body.tri(f.P(q, PUB_V - 0.8, PAVING - 0.03), f.P(q, PUB_V, FLOOR), f.P(q, PUB_V, PAVING - 0.03), C.flat, f.N(q < DOOR.u ? -1 : 1, 0, 0));
            }
            // gallery floors: doors and windows behind the parapets
            for (const fl of F) {
                for (let a = 1.6; a < r.len - 1.0; a += 3.6) {
                    r.door(a, y(fl + 0.05), 0.95, 2.15, { colour: C.frame, casing: C.frame, glazed: 0.5, sash: C.frame, crown: false });
                    r.window(a + 1.7, y(fl + 0.9), 1.4, 1.3, winG);
                }
            }
            // columns along the street line, gallery slabs, white parapet bands, top fascia
            for (const u of columns()) frameBox(body, f, u - 0.18, u + 0.18, VE + 0.05, VE + 0.41, low, y(F[0]), C.panel);
            for (const fl of F) {
                frameBox(body, f, UN, UBC, VE, VR, y(fl) - 0.25, y(fl), C.panel);
                frameBox(body, f, UN, UBC, VE - 0.04, VE + 0.06, y(fl), y(fl + 1.05), C.panel);
                frameBox(body, f, UN, UBC, VE - 0.06, VE + 0.08, y(fl + 1.05), y(fl + 1.12), C.metal);
                for (let u = UN + 2.4; u < UBC; u += 2.4) frameBox(body, f, u - 0.01, u + 0.01, VE - 0.05, VE + 0.07, y(fl), y(fl + 1.05), C.cladDark);
            }
            frameBox(body, f, UN, UBC, VE, VR, eave - 0.45, eave - T, C.panel);
            // north gable: plain dark brick, the Blackbird sign low down
            n.plain(0, n.len, low, eave - T, C.brickDark);
            body.tri(n.at(0, eave - T), n.at(n.len, eave - T), n.at(W, ridge - T), C.brickDark, n.n);
            flat(n, 3.7, y(3.2), 3.0, 1.15, { bg: '#151515', fg: '#f2f2f2', font: 'Impact, "Arial Black", sans-serif', weight: '400', lines: [{ text: 'BLACKBIRD', size: 1.4 }, { text: 'BURGERS & BAR', size: 0.7 }] }, 0.06);
            sEnd.plain(0, sEnd.len, zB + 9.5, eave - T, C.brickDark);
            body.tri(sEnd.at(0, eave - T), sEnd.at(sEnd.len, eave - T), sEnd.at(W, ridge - T), C.brickDark, sEnd.n);
            // back towards the yard and the hall roof
            b.plain(0, b.len, yP + 0.25, eave - T, C.brickDark);
            for (const fl of F) for (let a = 1.8; a < b.len - 1; a += 3.0) b.window(a, y(fl + 0.9), 1.2, 1.35, winG);
            gableRoof(body, f.sub(0, VC, 0), { u0: UN, u1: UBC, W, eave, ridge, over: 0.3, gableOver: [0.12, 0], thick: T, colour: C.roof, under: C.soffit, fascia: C.white });
            // the restaurant terrace fence at the north end
            for (const [u0, u1] of [[UN + 1.0, UN + 14.0]] as const) {
                frameBox(body, f, u0, u1, VE - 3.2, VE - 3.1, ground(u0, VE - 3), ground(u0, VE - 3) + 1.1, C.wood);
            }
        }

        yield;
        // ---- assemble ----------------------------------------------------------------------------
        for (const w of walls) w.done();
        const geo = body.geometry();
        const mat = createBuildingMaterial();
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = 'Norra Esplanaden 13 (Lindex, Olofssons, Swedbank)';
        shown.add(mesh, ...signs.meshes);
        made.push({ dispose: () => { geo.dispose(); mat.dispose(); signs.dispose(); } });
    })(), 'w555555387').catch((e: unknown) => console.warn('w555555387: not built', e));
    return () => <primitive object={group} />;
});
