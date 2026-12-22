// The three-storey block on Köpmangatan with Happy Rice in it (OSM w378370273): a red brick ground
// floor with shop windows, white-framed doors and a striped awning; above it two flats' storeys in
// beige behind balconies that run the whole front, white ribbed parapets between white screens,
// under a flat roof that covers them. See refs.md.
import { component } from 'sigx';
import { inParts } from '../../../../../apps/client/src/world/steps.ts';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, Signs, awning, barRail, createBuildingMaterial, flatRoof, footprintUV, frameBox, wallMaker, type GenBuilding, type Wall, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    brick: new Color('#8e4b3b'),
    beige: new Color('#b5a68c'),
    white: new Color('#eeeeea'),
    under: new Color('#cfcac0'),
    roof: new Color('#4a4a4c'),
    edge: new Color('#33343a'),
    steel: new Color('#9aa0a3'),
    stone: new Color('#77746f'),
    red: new Color('#b4473c'),
    chair: new Color('#2c2c2e'),
    pot: new Color('#7c4a33'),
    bush: new Color('#b5673a'),
};

// Frame: u runs west, v north; Köpmangatan is at v = -6.7. Heights above the base.
const U = 28.35, V = 6.7, LOW = -2.1, F1 = 3.1, F2 = 5.9, TOP = 8.8, OUT = 1.35;
const win: WindowOptions = { casing: C.white, casingW: 0.09, sash: C.white, sashes: 2, transom: null, crown: false, recess: 0.08 };

export function collider(gen: GenBuilding) {
    const m = new MeshBuilder(), f = LocalFrame.of(gen);
    frameBox(m, f, -U, U, -V, V, LOW, TOP, C.brick);
    for (const y of [F1, F2, TOP]) frameBox(m, f, -U, U, -V - OUT, -V, y - 0.25, y, C.white);
    return m.trimesh();
}

export default component<BuildingDetailProps>((ctx) => {
    const gen = ctx.props.gen, f = LocalFrame.of(gen), body = new MeshBuilder(), signs = new Signs();
    const { walls, wall } = wallMaker(body, f);
    const g = (w: Wall, a: number) => { const [u, v] = w.uv(a, 0.6), [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - gen.base; };
    // the front runs east (a = 0 at the west corner)
    const front = wall(U, -V, 0, -1, 2 * U), back = wall(-U, V, 0, 1, 2 * U);
    const west = wall(U, V, 1, 0, 2 * V), east = wall(-U, -V, -1, 0, 2 * V);
    for (const w of walls) {
        w.plain(0, w.len, LOW, -0.15, C.stone);
        w.brick(0, w.len, -0.15, F1, C.brick);
        w.plain(0, w.len, F1, TOP, C.beige);
    }

    // built a part a frame (world/steps.ts): all of it at once was a stall of its own
    const group = new Group(), mat = createBuildingMaterial(), made: { dispose(): void }[] = [];
    void inParts(ctx, group, (function* () {
        // ---- the shops ---------------------------------------------------------------------------
        const door = (w: Wall, a: number, wd = 1.1) => {
            const y = g(w, a) + 0.04;
            w.door(a, y, wd, 2.2, { colour: C.white, casing: C.white, casingW: 0.09, double: wd > 1.5, glazed: 0.8, sash: C.white, crown: false });
        };
        for (const a of [3, 6.4, 14.6, 18, 26.6, 43, 49.8, 53.2]) front.window(a, 0.85, 2.2, 1.45, win);
        for (const a of [9.9, 30.4, 34.9, 46.4]) front.window(a, 0.55, 2.6, 1.85, { ...win, sashes: 1 });
        for (const a of [12.3, 23.2, 32.7, 37.6, 40.4]) door(front, a, a === 23.2 || a === 40.4 ? 1.8 : 1.1);
        awning(body, front, 26.6, 3.2, 2.95, C.white, 1.1, 0.45, 0.22);
        for (let a = 25.2; a < 28.1; a += 0.46) body.quad(front.at(a, 2.935, 0.06), front.at(a + 0.2, 2.935, 0.06), front.at(a + 0.2, 2.515, 1.11), front.at(a, 2.515, 1.11), C.red, front.n);
        // the ramp's railing by two of the doors, a chair and a pot of heather at another
        barRail(front, 33.8, 37, g(front, 35) + 0.02, 0.9, 1.25, C.steel, 0.4);
        front.block(21, 21.5, g(front, 21), 0.25, 0.25, 0.7, C.chair);
        front.block(21, 21.5, 0.25, 0.7, 0.25, 0.3, C.chair);
        for (const a of [24.5, 38.9]) {
            const y = g(front, a);
            front.block(a - 0.2, a + 0.2, y - 0.1, y + 0.4, 0.2, 0.6, C.pot);
            front.block(a - 0.26, a + 0.26, y + 0.4, y + 0.8, 0.14, 0.66, C.bush);
        }

        yield;
        // ---- the balconies ------------------------------------------------------------------------
        const bay = front.len / 8;
        for (const y of [F1, F2]) {
            front.block(0, front.len, y - 0.22, y, 0, OUT, C.under);
            front.block(0, front.len, y - 0.3, y + 0.95, OUT, OUT + 0.06, C.white);
            // the parapet's ribs: a thin shadow line each
            for (let a = 0.3; a < front.len; a += 0.6) front.rect(a, a + 0.025, y - 0.28, y + 0.93, OUT + 0.066, C.under);
            for (const e of [-0.06, front.len]) front.block(e, e + 0.06, y - 0.3, y + 0.95, 0, OUT + 0.06, C.white);
            front.block(0, front.len, y + 1.0, y + 1.04, OUT, OUT + 0.05, C.edge);
            for (let i = 0; i < 8; i++) {
                const a = (i + 0.5) * bay;
                front.window(a - 1.5, y + 0.95, 2.7, 1.25, win);
                front.window(a + 1.15, y + 0.95, 1.5, 1.25, { ...win, sashes: 1 });
                front.door(a + 2.55, y + 0.05, 0.85, 2.15, { colour: C.white, casing: C.white, casingW: 0.07, glazed: 0.75, sash: C.white, crown: false });
                if (i) front.block(i * bay - 0.04, i * bay + 0.04, y, y + 2.5, 0, OUT - 0.1, C.white);
            }
        }

        yield;
        // ---- the back and the ends ------------------------------------------------------------------
        for (let i = 0; i < 16; i++) {
            const a = (i + 0.5) * (back.len / 16);
            const stair = i % 4 === 1;
            for (const y of [0.9, F1 + 0.85, F2 + 0.85]) {
                if (stair && y < 1) door(back, a);
                else back.window(a, stair ? y - 0.9 : y, stair ? 1.1 : 1.7, 1.3, win);
            }
            if (stair) back.block(a - 0.9, a + 0.9, 2.5, 2.62, 0, 1, C.edge);
        }
        for (const w of [west, east]) for (const y of [F1 + 0.85, F2 + 0.85]) w.window(9.4, y, 1.6, 1.25, win);
        // places has Happy Rice's door at the west end
        door(west, 8.57, 1.1);
        for (const a of [4.2, 11.2]) west.window(a, 0.75, 2.2, 1.55, { ...win, sashes: 1 });
        west.block(5.4, 11.8, 2.55, 2.98, 0, 0.08, C.edge);
        signs.add([west.at(5.5, 2.58, 0.09), west.at(11.7, 2.58, 0.09)], 0.37, { bg: null, fg: '#f2efe6', lines: [{ text: 'Happy Rice' }] });

        yield;
        // ---- the roof ---------------------------------------------------------------------------------
        flatRoof(body, f, footprintUV(gen), TOP, 0.1, 0.22, C.roof, C.under, C.edge);
        front.block(-0.06, front.len + 0.06, TOP - 0.06, TOP + 0.245, 0, OUT + 0.25, C.edge);
        front.rect(0, front.len, TOP + 0.05, TOP + 0.2, OUT + 0.256, C.edge);
        for (const u of [-18, -4, 10, 22]) frameBox(body, f, u - 0.5, u + 0.5, 0.5, 2, TOP, TOP + 1.1, C.beige);

        for (const w of walls) w.done();
        yield;
        const geo = body.geometry();
        made.push(geo);
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = 'Köpmangatan, Happy Rice';
        group.add(mesh, ...signs.meshes);
    })(), 'w378370273').catch((e: unknown) => console.warn('w378370273: not built', e));
    ctx.onUnmounted(() => { for (const d of made) d.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});
