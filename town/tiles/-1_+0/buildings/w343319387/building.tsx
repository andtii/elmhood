// Saikok (OSM w343319387): the white wooden restaurant in its garden between Köpmangatan and
// Västergatan. A taller middle with its gables to the two streets, lower wings under grey tiles on
// both sides, and an open veranda on white posts at the west end. See refs.md.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, Signs, createBuildingMaterial, downpipe, flatRoof, frameBox, frustum, gableRoof, wallMaker, type GableRoofOptions, type GenBuilding, type Wall, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    white: new Color('#dfe2e4'),
    trim: new Color('#f3f3f0'),
    tile: new Color('#5c6064'),
    grey: new Color('#8c8f92'),
    black: new Color('#26282a'),
    steel: new Color('#b4b8ba'),
    stone: new Color('#8f8d88'),
    deck: new Color('#8b7b66'),
};

// Frame: u runs east, v south (Västergatan); Köpmangatan is north. Heights above the base.
const LOW = -1.6, EAVE = 5.0, LOWEAVE = 2.75;
/** the tall middle, its ridge along v: u from, to */
const MID = { u0: -0.6, u1: 9.1, v: 7.6 };
const roof = { over: 0.6, thick: 0.18, colour: C.tile, under: C.trim, fascia: C.trim };
/** roofs, each in a frame of its own: [centre u, centre v, turned a quarter?, options] */
const ROOFS: [number, number, boolean, GableRoofOptions][] = [
    [4.25, 0, true, { ...roof, u0: -MID.v, u1: MID.v, W: 4.85, eave: EAVE + 0.15, ridge: 7.2, gableOver: [0.7, 0.7], steps: 0.4 }],
    [0, 2.8, false, { ...roof, u0: -14.8, u1: -0.6, W: 4.8, eave: LOWEAVE + 0.15, ridge: 4.9, gableOver: [0.6, 0], steps: 0.4 }],
    [0, 0.05, false, { ...roof, u0: 9.1, u1: 14.75, W: 4.75, eave: LOWEAVE + 0.15, ridge: 4.6, gableOver: [0, 0.6], steps: 0.4 }],
];
const turned = (f: LocalFrame, u: number, v: number, quarter: boolean) => { const [x, , z] = f.P(u, v, 0); return new LocalFrame(x, z, f.angle + (quarter ? Math.PI / 2 : 0), f.base); };
const NW_RING: [number, number][] = [[-12.2, -2], [-0.6, -2], [-0.6, -7.6], [-4.3, -7.6], [-4.3, -5.7], [-12.2, -5.7]];
const win: WindowOptions = { casing: C.trim, casingW: 0.11, sash: C.trim, sashes: 2, transom: 0.5, crown: false, recess: 0.07 };

export function collider(gen: GenBuilding) {
    const m = new MeshBuilder(), f = LocalFrame.of(gen);
    frameBox(m, f, MID.u0, MID.u1, -MID.v, MID.v, LOW, EAVE, C.white);
    frameBox(m, f, -12.2, MID.u0, -5.7, MID.v, LOW, LOWEAVE, C.white);
    frameBox(m, f, MID.u1, 14.75, -4.7, 4.8, LOW, LOWEAVE, C.white);
    frameBox(m, f, MID.u1, 13.2, 4.8, MID.v, LOW, LOWEAVE, C.white);
    for (const [u, v, q, o] of ROOFS) gableRoof(m, turned(f, u, v, q), o);
    for (const v of POSTS) frameBox(m, f, -14.65, -14.5, v - 0.08, v + 0.08, LOW, LOWEAVE, C.white);
    return m.trimesh();
}
/** the veranda's posts */
const POSTS = [-1.7, 0.4, 5.2, 7.3];

export default component<BuildingDetailProps>((ctx) => {
    const gen = ctx.props.gen, f = LocalFrame.of(gen), body = new MeshBuilder(), signs = new Signs();
    const { walls, wall } = wallMaker(body, f);
    const g = (w: Wall, a: number) => { const [u, v] = w.uv(a, 0.6), [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - gen.base; };
    /** lying white boards over a stone foot */
    const boards = (w: Wall, y0: number, y1: number) => { w.plain(0, w.len, LOW, Math.max(y0, -0.35), C.stone); w.panels(0, w.len, Math.max(y0, -0.35), y1, C.white, 9, 0.18); };
    /** the gable over a wall, boarded like it */
    const gable = (w: Wall, y: number, apex: number) => {
        const h = w.len / 2, k = (apex - y) / h;
        for (let t = y; t < apex - 0.02; t += 0.18) {
            const t1 = Math.min(apex, t + 0.18), d0 = (t - y) / k, d1 = (t1 - y) / k;
            body.quad(w.at(d0, t), w.at(w.len - d0, t), w.at(w.len - d1, t1), w.at(d1, t1), C.white, w.n);
            if (w.len - 2 * d1 > 0.1) w.rect(d1, w.len - d1, t1 - 0.02, t1, 0.004, C.grey);
        }
    };
    const corners = (w: Wall, top: number) => { for (const a of [0.07, w.len - 0.07]) w.block(a - 0.07, a + 0.07, -0.35, top, 0, 0.025, C.trim); };

    // ---- the tall middle ---------------------------------------------------------------------
    const midS = wall(MID.u0, MID.v, 0, 1, 9.7), midN = wall(MID.u1, -MID.v, 0, -1, 9.7);
    for (const w of [midS, midN]) { boards(w, -0.35, EAVE); gable(w, EAVE, 7.05); corners(w, EAVE); }
    midS.window(3.6, 3.3, 1.5, 1.6, win);
    midN.window(4.85, 3.3, 1.6, 1.5, win);
    for (const a of [1.9, 4.85, 7.8]) midN.window(a, 0.35, 1.7, 1.7, win);
    // the kitchen door towards Västergatan, with its oval window, the lamp and a vent
    {
        const a = 4.1, y = g(midS, a) + 0.05;
        midS.door(a, y, 0.95, 2.1, { colour: C.trim, casing: C.trim, casingW: 0.08, crown: false });
        midS.block(a - 0.12, a + 0.12, y + 1.25, y + 1.75, -0.1, -0.07, C.black);
        midS.block(a - 0.1, a + 0.1, y + 2.4, y + 2.55, 0, 0.15, C.steel);
        midS.block(0.5, 1.3, 3.1, 4.4, 0, 0.06, C.grey);
        midS.window(7.6, 0.6, 1.2, 1.2, win);
    }
    // its sides above the wings
    const midE = wall(MID.u1, MID.v, 1, 0, 15.2), midW = wall(MID.u0, -MID.v, -1, 0, 15.2);
    for (const w of [midE, midW]) { w.panels(0, w.len, LOWEAVE - 0.2, EAVE, C.white, 9, 0.18); }
    for (const w of [midS, midN]) for (const a of [0.2, 9.5]) downpipe(w, a, -0.3, EAVE, C.black);

    // ---- the west wing and its veranda --------------------------------------------------------
    {
        const s = wall(-14.8, 7.6, 0, 1, 14.2), w = wall(-12.2, -2, -1, 0, 9.6), fr = wall(-14.75, -2, -1, 0, 9.6);
        boards(w, -0.35, LOWEAVE);
        // the south wall runs out along the veranda
        boards(s, -0.35, LOWEAVE);
        gable(fr, LOWEAVE, 4.75);
        fr.block(0, fr.len, LOWEAVE - 0.22, LOWEAVE, -0.1, 0.02, C.trim);
        for (const a of [6.4, 9.4, 12.2]) s.window(a, 0.3, 1.9, 1.5, win);
        s.window(1.4, 0.3, 1.3, 1.5, win);
        corners(s, LOWEAVE);
        for (const v of POSTS) frameBox(body, f, -14.65, -14.5, v - 0.08, v + 0.08, LOW, LOWEAVE, C.trim);
        // the deck lies flush with the lawn, the guests' door opens on it
        const y = g(w, 4.8) + 0.06;
        frameBox(body, f, -14.8, -12.2, -2, 7.57, LOW, y - 0.02, C.deck);
        w.door(4.8, y, 1.8, 2.15, { colour: C.trim, casing: C.trim, double: true, glazed: 0.75, sash: C.trim, crown: false });
        for (const a of [1.7, 7.6]) w.window(a, 0.1, 2.2, 1.8, win);
        // the low part towards Köpmangatan
        const nw = wall(-12.2, -5.7, -1, 0, 3.7), n = wall(-4.3, -5.7, 0, -1, 7.9), n2 = wall(-0.6, -7.6, 0, -1, 3.7), nn = wall(-4.3, -7.6, -1, 0, 1.9);
        for (const x of [nw, n, n2, nn]) boards(x, -0.35, LOWEAVE - 0.1);
        for (const a of [1.4, 4, 6.6]) n.window(a, 0.35, 1.8, 1.6, win);
        n2.window(1.85, 0.35, 1.8, 1.6, win);
        flatRoof(body, f, [...NW_RING], LOWEAVE - 0.1, 0.35, 0.2, C.tile, C.trim, C.trim);
        signs.add([fr.at(2.2, LOWEAVE + 0.25, 0.06), fr.at(7.4, LOWEAVE + 0.25, 0.06)], 0.75, { bg: null, fg: '#2b2b2d', lines: [{ text: 'SAIKOK' }] });
    }

    // ---- the east wing: places has the restaurant's door in it ---------------------------------
    {
        const e = wall(14.75, 4.8, 1, 0, 9.5), n = wall(14.75, -4.7, 0, -1, 5.65), s = wall(9.1, 4.8, 0, 1, 5.65);
        const s2 = wall(9.1, 7.6, 0, 1, 4.1), e2 = wall(13.2, 7.6, 1, 0, 2.8);
        for (const x of [e, n, s, s2, e2]) boards(x, -0.35, LOWEAVE);
        gable(e, LOWEAVE, 4.45);
        corners(e, LOWEAVE);
        const a = 4.75, y = g(e, a) + 0.05;
        e.door(a, y, 1.7, 2.15, { colour: C.trim, casing: C.trim, double: true, glazed: 0.75, sash: C.trim, crown: false });
        for (const k of [1.6, 7.9]) e.window(k, 0.35, 2, 1.6, win);
        for (const k of [1.6, 4.1]) n.window(k, 0.35, 1.7, 1.6, win);
        s2.window(2, 0.4, 2.2, 1.2, win);
        flatRoof(body, f, [[9.1, 7.6], [13.2, 7.6], [13.2, 4.8], [9.1, 4.8]], LOWEAVE, 0.3, 0.18, C.tile, C.trim, C.trim);
        e.block(3.4, 6.1, y + 2.4, y + 2.5, 0, 1.1, C.tile);
        signs.add([e.at(2.9, LOWEAVE + 0.15, 0.05), e.at(6.6, LOWEAVE + 0.15, 0.05)], 0.55, { bg: null, fg: '#2b2b2d', lines: [{ text: 'SAIKOK' }] });
        // the bins' shelf and a cooling unit by the kitchen
        s2.block(0.4, 1.4, g(s2, 1) - 0.1, g(s2, 1) + 0.9, 0, 0.5, C.steel);
    }

    for (const [u, v, q, o] of ROOFS) gableRoof(body, turned(f, u, v, q), o);
    // the kitchen's steel chimney on its black box
    frameBox(body, f, -2.6, -1.4, 3.5, 4.7, 3.8, 5.4, C.black);
    frustum(body, f, -2, 4.1, 0.5, 0.5, 5.4, 6.3, C.steel);
    frustum(body, f, -2, 4.1, 0.5, 0.75, 6.3, 6.6, C.steel);
    frustum(body, f, -2, 4.1, 0.75, 0.55, 6.6, 7.1, C.steel);
    frameBox(body, f, 3.6, 4.4, -3.4, -2.6, 6.2, 7.7, C.grey);

    for (const w of walls) w.done();
    const geo = body.geometry(), mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Saikok';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});
