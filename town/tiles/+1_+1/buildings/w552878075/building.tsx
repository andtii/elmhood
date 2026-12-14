// Norra Esplanaden 14 (OSM w552878075): the long row of shops and flats on the east side of Norra
// Esplanaden, from Köpmangatan north to Brunnstigen. Two houses:
//   - the north one: three storeys of yellow-brown brick, shops in a pale band along the pavement
//     (Krikor's behind blue tiles at the north end, aoptik, Two Guys), balconies with white bars,
//     and a red tile roof with gabled dormers; low shop rooms behind it;
//   - the south one, round the corner of Köpmangatan: yellow render with French windows over grey
//     stone along the esplanade; terracotta panels over a dark glazed ground floor with awnings
//     along Köpmangatan, glazed balconies at the corner, and a grey attic storey.
// Two Guys can be walked into (pub.ts: its rooms' measures and the collider; pub-inside.ts: the rooms;
// pub-front.ts: its front; ../../halls.ts). See refs.md.
import { component } from 'sigx';
import { Color, Group } from 'three';
import { dormer, gableRoof, type GableRoofOptions, type GenBuilding } from '@elmhood/town-kit';
import { useRoom } from '../../../../../apps/client/src/hall/room.ts';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { inParts } from '../../../../../apps/client/src/world/steps.ts';
import { CladWall, Site, awning, balcony, clipU, downpipe, flatRoof, frenchRail, glaze, mansard, shopDoor, shopWindows, spread } from '../../kit.ts';
import { pubCollider } from './pub.ts';
import { pubFront } from './pub-front.ts';
import { lid, roomSteps } from './pub-inside.ts';

export const collider = (g: GenBuilding) => pubCollider(g);

const C = {
    brick: new Color('#b89a68'), brickDark: new Color('#8d7450'), tiles: new Color('#8b4636'), white: new Color('#e9e7e1'),
    shop: new Color('#c4c5c3'), blue: new Color('#34568c'), black: new Color('#242628'), frame: new Color('#3b3f43'),
    yellow: new Color('#d9a343'), stone: new Color('#93938f'), plinth: new Color('#a9a7a1'),
    panel: new Color('#b5705e'), panelGrey: new Color('#6a6e73'), dark: new Color('#4a4d51'), attic: new Color('#55595e'), roof: new Color('#4b4d50'),
    awning: new Color('#3e4247'), glassRail: new Color('#9fb0b6'), court: new Color('#d8c9a6'),
};

const U_SPLIT = 5.7, V_BACK = 12.6;            // between the two houses; behind the north one's main block
const SHOP = 3.3, EAVE_N = 9.1, RIDGE_N = 12.8;
const G_S = 3.9, FLOOR_S = 3.05, EAVE_S = 10, TOP_S = 12.5;

export default component<BuildingDetailProps>((ctx) => {
    const s = new Site(ctx.props.gen, ctx.props.heightAt);
    const { f, m, low } = s;
    const ends = { u0: Math.min(...s.ring.map((p) => p[0])), v1: Math.max(...s.ring.map((p) => p[1])) };

    // the pub's rooms (its floors and stairs are the module's collider, which the tile makes at
    // load) are set up here and shown at once; the houses round it a part a frame (world/steps.ts)
    const shown = new Group(), group = new Group();
    const way = f.P(-25.9, 24, 0);
    const out = f.N(0, 1, 0);
    const room = useRoom({ name: 'Two Guys', halls: ['Two Guys', 'Two Guys, källaren'], door: [way[0], way[2]], out: [out[0], out[2]], place: 'n13141363447', lid: lid(f), steps: roomSteps(f) });
    group.add(shown, room.group);
    const made: { dispose(): void }[] = [];
    ctx.onUnmounted(() => { room.dispose(); for (const d of made) d.dispose(); });
    void inParts(ctx, shown, (function* () {
        // ---- the north house: the main block along the esplanade, low rooms behind it ----
        const back = clipU(s.ring, ends.u0 - 1, U_SPLIT).map(([u, v]) => [u, Math.min(v, V_BACK)] as [number, number]);
        const main: [number, number][] = [[ends.u0, V_BACK], [ends.u0, ends.v1], [U_SPLIT, ends.v1], [U_SPLIT, V_BACK]];
        const nWalls = s.raise(wound(main));
        const front = nWalls.find((w) => w.nv > 0.9)!, gable = nWalls.find((w) => w.nu < -0.9)!, rear = nWalls.find((w) => w.nv < -0.9)!;
        for (const w of nWalls) {
            if (w.nu > 0.9) continue;             // against the south house
            if (w !== front) w.brick(0, w.len, low, SHOP, C.brick);
            w.brick(0, w.len, SHOP, EAVE_N, C.brick);
            w.block(0, w.len, EAVE_N - 0.22, EAVE_N, 0, 0.08, C.brickDark);
        }
        const at = (x: number, z: number) => s.along(front, x, z);
        const krikor = at(291.93, -312.51), aoptik = at(288.48, -303.39), guys = at(285.69, -296.03), blue1 = krikor + 4.6;
        // the shops along the pavement: blue tiles round Krikor's; Two Guys' own front is in pub-front.ts
        front.plain(0, blue1, low, SHOP, C.blue);
        front.plain(blue1, guys - 4.4, low, SHOP, C.shop);
        front.plain(guys + 4.4, front.len, low, SHOP, C.shop);
        const doorsN = [krikor, aoptik, guys, 37.5, 50.2];
        for (const d of doorsN) if (d !== guys) shopDoor(s, front, d, 2.55, C.frame);
        for (const [a0, a1] of [[0.8, blue1 - 0.3], [blue1 + 0.3, guys - 4.7], [guys + 4.7, front.len - 0.8]]) shopWindows(s, front, a0, a1, 2.6, C.frame, 2.5, 0.5, doorsN);
        // the fascia over them, a sign per shop
        front.block(0, front.len, SHOP - 0.55, SHOP, 0, 0.14, C.shop);
        front.block(0, blue1, SHOP - 0.55, SHOP, 0.14, 0.16, C.blue);
        pubFront(s, front);
        s.signs.on(front, krikor, SHOP - 0.5, 3.6, 0.46, 0.18, { text: "Krikor's Pizza & Kebab", fg: '#3a1408', bg: '#f2b632' });
        s.signs.on(front, aoptik, SHOP - 0.5, 2.2, 0.44, 0.17, { text: 'aoptik', fg: '#1d1f22', weight: '600' });
        // two floors of flats: windows, and two stacks of balconies
        const stacks = [10.5, 33, 48];
        for (const y of [SHOP + 0.3, SHOP + 3.15]) {
            for (const a of spread(1.2, front.len - 1.2, 3.0)) {
                const near = stacks.find((c) => Math.abs(c - a) < 2.2);
                if (near === undefined) glaze(front, a, y + 0.75, 1.35, 1.35, { frame: C.white, cols: 2, sill: C.white });
            }
            for (const c of stacks) {
                glaze(front, c - 0.6, y, 0.9, 2.1, { frame: C.white, reveal: C.brickDark });
                glaze(front, c + 0.65, y + 0.75, 1.3, 1.35, { frame: C.white, cols: 2, sill: C.white });
                balcony(front, c, 3.4, y - 0.05, { slab: C.white, rail: C.white, bars: true, depth: 1.25 });
            }
            for (const a of [2.6, 6.2, 9.8]) glaze(gable, a, y + 0.75, 1.2, 1.35, { frame: C.white, cols: 2, sill: C.white });
            for (const a of spread(1, rear.len - 1, 3.4)) glaze(rear, a, y + 0.75, 1.25, 1.35, { frame: C.white, cols: 2, sill: C.white });
        }
        glaze(gable, gable.len - 2.4, s.groundAt(gable, gable.len - 2.4) + 0.5, 2.6, 2.2, { frame: C.frame, cols: 2 });
        for (const a of [0.15, 21.5, 40.5]) downpipe(front, a, SHOP, EAVE_N, C.frame);
        // the roof
        const W = (ends.v1 - V_BACK) / 2, half = (U_SPLIT - ends.u0) / 2;
        const rf = f.sub((ends.u0 + U_SPLIT) / 2, (ends.v1 + V_BACK) / 2, 0);
        const roof: GableRoofOptions = { u0: -half, u1: half, W, eave: EAVE_N, ridge: RIDGE_N, over: 0.5, gableOver: [0.3, 0], colour: C.tiles, under: C.white };
        gableRoof(m, rf, roof);
        gable.tri([0, EAVE_N], [gable.len, EAVE_N], [gable.len / 2, RIDGE_N], C.brick);
        for (const u of [-20, -7, 6, 19]) {
            const fw = dormer(m, rf, roof, { u, side: 1, halfWidth: 1.1, inset: 1.1, eave: EAVE_N + 2.0, ridge: EAVE_N + 3.0, colour: C.tiles, under: C.white, wall: C.white, over: 0.25 });
            fw.window(1.1, EAVE_N + 0.95, 1.2, 0.95, { casing: C.white, sash: C.white, casingW: 0.06, transom: null, crown: false });
            fw.done();
        }
        for (const u of [-13, 12]) m.quad(rf.P(u, 0.4, RIDGE_N + 1), rf.P(u + 0.9, 0.4, RIDGE_N + 1), rf.P(u + 0.9, -0.4, RIDGE_N + 1), rf.P(u, -0.4, RIDGE_N + 1), C.brickDark, [0, 1, 0]);
        for (const u of [-13, 12]) for (const [p, q, n] of [[[u, 0.4], [u + 0.9, 0.4], [0, 1]], [[u, -0.4], [u + 0.9, -0.4], [0, -1]], [[u, -0.4], [u, 0.4], [-1, 0]], [[u + 0.9, -0.4], [u + 0.9, 0.4], [1, 0]]] as const)
            m.quad(rf.P(p[0], p[1], RIDGE_N - 0.4), rf.P(q[0], q[1], RIDGE_N - 0.4), rf.P(q[0], q[1], RIDGE_N + 1), rf.P(p[0], p[1], RIDGE_N + 1), C.brickDark, rf.N(n[0], n[1], 0));
        // the low rooms behind
        const backRing = wound(tidy(back));
        for (const w of s.raise(backRing)) {
            if (w.nv > 0.9 && Math.abs(w.ov - V_BACK) < 0.1) continue;
            w.brick(0, w.len, low, 3.9, C.brick);
            if (w.len > 4) for (const a of spread(1, w.len - 1, 4)) glaze(w, a, s.groundAt(w, a) + 1.3, 1.4, 1.0, { frame: C.white, cols: 2, sill: C.white });
        }
        flatRoof(m, f, backRing, 3.9, 0.15, 0.25, C.roof, C.white, C.brickDark);

        yield;
        // ---- the south house ----
        const ringS = wound(tidy(clipU(s.ring, U_SPLIT, 1e3)));
        const sWalls = s.raise(ringS);
        const west = sWalls.find((w) => w.nv > 0.9 && w.len > 30)!;
        const { w: street } = s.wallBy(283, -219, sWalls);          // along Köpmangatan
        for (const w of sWalls) {
            const party = w.nu < -0.9 && Math.abs(w.ou - U_SPLIT) < 0.1;
            const upper = w === street ? C.panel : w === west ? C.yellow : C.court;
            const base = w === street ? C.dark : w === west ? C.stone : C.court;
            w.plain(0, w.len, low, 0.35, C.plinth);
            w.plain(0, w.len, 0.35, G_S, base);
            if (w === street) { w.panels(0, 43.2, G_S, EAVE_S, C.panel, 1.8, 0.45); w.panels(43.2, w.len, G_S, EAVE_S, C.panelGrey, 1.8, 0.9); } else w.plain(0, w.len, G_S, EAVE_S, party ? C.yellow : upper);
            w.block(0, w.len, EAVE_S - 0.1, EAVE_S + 0.06, 0, 0.3, C.attic);
        }
        const inner = mansard(m, f, ringS, 0.95, EAVE_S, TOP_S, C.attic);
        flatRoof(m, f, inner, TOP_S - 0.05, 0.1, 0.12, C.roof, C.attic, C.attic);
        const atticWindow = (w: CladWall, a: number, wd = 1.5) => {
            w.block(a - wd / 2 - 0.15, a + wd / 2 + 0.15, EAVE_S + 0.05, EAVE_S + 2.15, -1.2, -0.12, C.panelGrey);
            w.rect(a - wd / 2 - 0.02, a + wd / 2 + 0.02, EAVE_S + 0.5, EAVE_S + 1.95, -0.11, C.white);
            w.pane(a - wd / 2 + 0.05, a + wd / 2 - 0.05, EAVE_S + 0.57, EAVE_S + 1.88, -0.1, (a * 0.37) % 1);
        };

        // the esplanade side: yellow, French windows over a tall stone ground floor
        {
            const at = (x: number, z: number) => s.along(west, x, z);
            const teeth = at(274.17, -265.56), avanova = at(267.06, -246.74), broker = at(262.33, -234.22);
            for (const d of [teeth, avanova, broker]) shopDoor(s, west, d, 3.1, C.frame);
            shopWindows(s, west, teeth + 1.1, broker - 1.0, 3.1, C.frame, 3.1, 0.75, [teeth, avanova, broker]);
            for (let y = G_S; y < EAVE_S - 1; y += FLOOR_S) for (const a of spread(1, west.len - 3.2, 3.1)) {
                const tall = Math.round(a / 3.1) % 3 !== 1;
                glaze(west, a, y + (tall ? 0.25 : 0.95), tall ? 1.5 : 1.3, tall ? 2.15 : 1.45, { frame: C.panelGrey, cols: 2, sill: tall ? undefined : C.stone });
                if (tall) frenchRail(west, a, y + 0.22, 1.5, C.panelGrey);
            }
            for (const a of spread(1, west.len - 3, 4.6)) atticWindow(west, a);
            west.block(0, west.len, G_S - 0.12, G_S + 0.1, 0, 0.06, C.stone);
            s.signs.on(west, teeth + 0.1, G_S - 0.62, 3.0, 0.42, 0.03, { text: 'Tandhälsan Älmhult', fg: '#ffffff', bg: '#2f7f8f' });
            s.signs.on(west, avanova, G_S - 0.62, 2.4, 0.42, 0.03, { text: 'avanova', fg: '#ffffff', bg: '#31566f' });
            s.signs.on(west, broker - 0.4, G_S - 0.64, 2.9, 0.46, 0.04, { text: 'Fastighetsbyrån', fg: '#ffffff', bg: '#34373b', dot: '#f2922c' });
            for (const a of [0.2, 13.2, 25.4]) downpipe(west, a, 0, EAVE_S, C.stone);
        }
        // the Köpmangatan side: terracotta panels in tall bays, dark glazing and awnings below
        {
            s.signs.on(street, 2.7, G_S - 0.66, 3.2, 0.5, 0.04, { text: 'Fastighetsbyrån', fg: '#ffffff', bg: '#34373b', dot: '#f2922c' });
            const groups: [number, number][] = [[1, 5], [6.5, 18], [20.5, 29], [31, 40]];
            for (const [a0, a1] of groups) {
                for (const a of spread(a0, a1, 1.45)) { const y = Math.max(0.55, s.groundAt(street, a) + 0.5); glaze(street, a, y, 1.3, 3.1 - y, { frame: C.frame, fw: 0.05, rows: 1 }); }
                if (a0 > 5) for (const a of spread(a0, a1, (a1 - a0) / Math.round((a1 - a0) / 3))) awning(m, street, a, 2.9, 3.35, C.awning, 1.0, 0.75, 0.12);
            }
            shopDoor(s, street, 19.3, 2.9, C.frame);
            shopDoor(s, street, 41.6, 2.9, C.frame);
            const boxes = [2.8, 25, 46.4];
            for (let y = G_S, k = 0; y < EAVE_S - 1; y += FLOOR_S, k++) {
                for (const c of boxes) {
                    glaze(street, c, y + 0.15, 2.6, 2.3, { frame: C.frame, cols: 3 });
                    balcony(street, c, 4.6, y, { slab: C.panelGrey, rail: C.glassRail, glass: 1.45, depth: 1.35 });
                }
                for (const a of spread(5.8, street.len - 1, 1.55)) {
                    if (boxes.some((c) => Math.abs(c - a) < 3.2)) continue;
                    const i = Math.round(a / 1.55);
                    if (i % 4 === 3) continue;
                    if (i % 4 === 1) { street.rect(a - 0.45, a + 0.45, y + 0.1, y + FLOOR_S - 0.1, 0.015, C.panelGrey); continue; }
                    glaze(street, a, y + 0.5, 0.75, 2.0, { frame: C.frame, rows: 2 });
                }
            }
            for (const c of boxes) balcony(street, c, 4.6, EAVE_S, { slab: C.panelGrey, rail: C.glassRail, depth: 1.35 });
            for (const a of spread(7, street.len - 5, 3.9)) atticWindow(street, a, 1.2);
            for (const a of [5.4, 18.6, 30, 42.6]) downpipe(street, a, 0, EAVE_S, C.panelGrey);
        }
        // round the yard: plain flats
        for (const w of sWalls) {
            if (w === west || w === street || w.len < 4 || (w.nu < -0.9 && Math.abs(w.ou - U_SPLIT) < 0.1)) continue;
            const hair = Math.abs(s.along(w, 303.46, -243.96) - 14.6) < 1.2 && w.nu > -0.5 && w.len > 25 ? s.along(w, 303.46, -243.96) : undefined;
            const bal = w.len > 12 ? spread(4, w.len - 4, 9) : [];
            for (let y = 0.3, k = 0; k < 3; y = G_S + k * FLOOR_S, k++) for (const a of spread(1, w.len - 1, 3.2)) {
                if (k === 0 && hair !== undefined && Math.abs(a - hair) < 2.4) continue;
                const b = k > 0 && bal.some((c) => Math.abs(c - a) < 1.7);
                glaze(w, a, y + (b ? 0.1 : 0.95), 1.3, b ? 2.15 : 1.35, { frame: C.white, cols: 2, sill: b ? undefined : C.white });
            }
            for (const c of bal) for (let k = 0; k < 2; k++) balcony(w, c, 3.6, G_S + k * FLOOR_S + 0.02, { slab: C.white, rail: C.panelGrey, depth: 1.4 });
            if (hair !== undefined) {
                shopDoor(s, w, hair, 2.4, C.frame);
                glaze(w, hair - 1.9, s.groundAt(w, hair - 1.9) + 0.6, 1.9, 1.8, { frame: C.frame });
                s.signs.on(w, hair - 0.8, 2.6, 3.2, 0.5, 0.05, { text: 'Shingal Salong', fg: '#ffffff', bg: '#5a2346', font: 'Georgia, serif', italic: true });
            }
            for (const a of spread(1, w.len - 1, 5)) atticWindow(w, a);
        }
        yield;
        const built = s.finish('Norra Esplanaden 14');
        made.push(built);
        shown.add(built.group);
    })(), 'w552878075').catch((e: unknown) => console.warn('w552878075: not built', e));
    return () => <primitive object={group} />;
});

/** A ring wound so its walls face out, as footprintUV winds it. */
function wound(r: [number, number][]) {
    let a = 0;
    for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; }
    return a > 0 ? r.slice().reverse() : r;
}
/** Without its zero-length edges. */
function tidy(r: [number, number][]) {
    return r.filter((p, i) => { const q = r[(i + 1) % r.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05; });
}
