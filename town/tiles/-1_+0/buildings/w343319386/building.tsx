// IKEA1 (OSM w343319386): the big block between the IKEA Museum and Västergatan, the old store's
// halls. Dark grey, ribbed steel from a concrete plinth to a flat roof, nearly blind towards the
// streets: a row of square windows high on Västergatan, steel doors, a stair tower, an escape
// balcony and ducts. Lower with windows in the south; a glazed wall under the museum's canopy in
// the north-west. See refs.md. The generated massing and the stair tower are the collider.
import { component } from 'sigx';
import { Color, Mesh } from 'three';
import { LocalFrame, MeshBuilder, addBuilding, barRail, canopy, createBuildingMaterial, flatRoof, footprintUV, frameBox, ringWalls, type GenBuilding, type Wall, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    steel: new Color('#4b4f54'),
    trim: new Color('#33373b'),
    plinth: new Color('#8b8a86'),
    frame: new Color('#24272a'),
    door: new Color('#3d4b57'),
    roller: new Color('#767b80'),
    roof: new Color('#5c5f62'),
    galv: new Color('#a9aeb2'),
    yellow: new Color('#e3b722'),
};

// Frame: u runs south, v west (Västergatan is at v = -41). Heights above the building's base,
// which stands at the highest ground round it: the ground falls to -4 in the west.
const LOW = -4.6, HIGH = 8, MAIN = 7.4, SOUTH = 4.8;
/** the main halls' corner with the lower south part */
const SU = 47.4;
/** flat roofs, each ring wound like footprintUV's */
const NORTH_ROOF: [number, number][] = [[-51.9, -10.5], [-34.5, -10.5], [-34.4, -33.5], [-41, -33.5], [-40.9, -40.8], [-59.7, -40.9], [-64.5, -35.1], [-64.9, -10.7]];
const MAIN_ROOF: [number, number][] = [[-26.3, 41.6], [54.5, 41.7], [54.4, 30.6], [SU, 30.6], [SU, -9.1], [44.2, -9.3], [44.6, -40.9], [-24.4, -41.6], [-24.4, -10.4], [-51.9, -10.5], [-51.6, 30.9], [-26.7, 30.5]];
const SOUTH_ROOF: [number, number][] = [[SU, 30.6], [64.9, 30.4], [64.3, -1.9], [SU, -9.1]];

/** the stair tower on Västergatan: u from, u to, how far it stands out */
const TOWER = [-17, -13, 0.5] as const;

const win: WindowOptions = { casing: C.frame, casingW: 0.06, sash: C.frame, sashes: 2, transom: null, crown: false, recess: 0.1 };

export function collider(gen: GenBuilding) {
    const m = new MeshBuilder(), f = LocalFrame.of(gen);
    addBuilding(m, gen);
    frameBox(m, f, TOWER[0], TOWER[1], -41.4 - TOWER[2], -41, LOW, MAIN, C.steel);
    return m.trimesh();
}

/** A steel roller door with a dark head, and yellow bollards beside it. */
function rollerDoor(w: Wall, a: number, y: number, wd: number, h: number) {
    w.block(a - wd / 2, a + wd / 2, y, y + h, 0, 0.04, C.roller);
    for (let yy = y + 0.35; yy < y + h - 0.1; yy += 0.35) w.block(a - wd / 2, a + wd / 2, yy, yy + 0.03, 0, 0.055, C.galv);
    w.block(a - wd / 2 - 0.15, a + wd / 2 + 0.15, y + h, y + h + 0.3, 0, 0.12, C.trim);
    for (const s of [-1, 1]) w.block(a + s * (wd / 2 + 0.35) - 0.08, a + s * (wd / 2 + 0.35) + 0.08, y - 0.4, y + 0.9, 0.5, 0.66, C.yellow);
}

/** A plain steel door with a lamp over it. */
function steelDoor(w: Wall, a: number, y: number, wd = 1.0) {
    w.block(a - wd / 2, a + wd / 2, y, y + 2.1, 0, 0.05, C.door);
    w.block(a - 0.15, a + 0.15, y + 2.3, y + 2.42, 0, 0.14, C.galv);
}

export default component<BuildingDetailProps>((ctx) => {
    const gen = ctx.props.gen, f = LocalFrame.of(gen), body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - gen.base; };
    const ring = footprintUV(gen), walls = ringWalls(body, f, ring);
    /** the wall whose middle is nearest (u, v) */
    const edge = (u: number, v: number) => {
        let best = walls[0], bd = Infinity;
        for (const w of walls) { const [a, b] = w.uv(w.len / 2), d = Math.hypot(a - u, b - v); if (d < bd) { bd = d; best = w; } }
        return best;
    };
    /** ground under the wall at a */
    const g = (w: Wall, a: number) => ground(...w.uv(a, 0.6));

    // ---- walls: ribbed steel on a concrete plinth --------------------------------------------
    for (const w of walls) {
        const [u, v] = w.uv(w.len / 2);
        const top = u > SU - 1 && v < 35 ? SOUTH : MAIN;
        // the plinth follows the ground down the slope in steps
        const n = Math.max(1, Math.round(w.len / 8));
        for (let i = 0; i < n; i++) {
            const a0 = (w.len * i) / n, a1 = (w.len * (i + 1)) / n, y = Math.max(g(w, a0 + 0.3), g(w, a1 - 0.3)) + 0.45;
            w.plain(a0, a1, LOW, y, C.plinth);
            w.panels(a0, a1, y, top, C.steel, 9, 0.22);
        }
        w.block(0, w.len, top - 0.12, top + 0.12, 0, 0.07, C.trim);
        for (const a of [0.06, w.len - 0.06]) w.block(a - 0.06, a + 0.06, LOW, top, 0, 0.03, C.trim);
    }
    // the main halls' wall above the lower south part
    body.quad(f.P(SU, 30.6, SOUTH), f.P(SU, -9.1, SOUTH), f.P(SU, -9.1, MAIN - 0.06), f.P(SU, 30.6, MAIN - 0.06), C.steel, f.N(1, 0, 0));

    // ---- Västergatan (a runs north from the south corner) -------------------------------------
    {
        const w = edge(10, -41), at = (u: number) => 44.6 - u;
        for (let i = 0; i < 4; i++) w.window(at(-22.9 + i * 1.75), 3.1, 1.25, 1.0, win);
        for (const u of [12, 14.4, 22, 30.5, 33, 38]) w.window(at(u), 3.1, 1.2, 1.0, win);
        steelDoor(w, at(-18.4), g(w, at(-18.4)), 1.1);
        for (const u of [6.2, 9.2, 26]) steelDoor(w, at(u), g(w, at(u)), 1.2);
        // a lean-to roof with a fence under it by the courtyard's corner
        canopy(body, w, at(-19.6), at(-24), g(w, at(-22)) + 2.5, 0.9, C.trim, C.galv);
        // the stair tower
        const [t0, t1, out] = TOWER;
        w.block(at(t1), at(t0), LOW, MAIN - 0.8, 0, out, C.steel);
        for (let y = -1; y < MAIN - 0.9; y += 0.3) w.block(at(t1) - 0.005, at(t0) + 0.005, y, y + 0.03, 0, out + 0.012, C.trim);
        w.block(at(t1) - 0.05, at(t0) + 0.05, MAIN - 0.85, MAIN - 0.7, 0, out + 0.06, C.trim);
        // the escape balcony with its door and ladder
        const bu = 2, by = 2.4;
        steelDoor(w, at(bu), by + 0.02, 1.0);
        w.block(at(bu + 1.6), at(bu - 1.6), by - 0.12, by, 0, 0.95, C.galv);
        barRail(w, at(bu + 1.6), at(bu - 1.6), by, 1.05, 0.92, C.galv, 0.3);
        for (const a of [at(bu + 1.9), at(bu + 2.35)]) w.block(a - 0.03, a + 0.03, g(w, a) + 0.3, by + 1.1, 0.1, 0.16, C.galv);
        for (let y = g(w, at(bu)) + 0.6; y < by; y += 0.3) w.block(at(bu + 2.35), at(bu + 1.9), y, y + 0.03, 0.11, 0.14, C.galv);
        // ducts
        w.block(at(16.6), at(16), 0.6, MAIN + 0.9, 0, 0.55, C.steel);
        w.block(at(19.4), at(16), 0.6, 1.2, 0, 0.55, C.steel);
        w.block(at(28.4), at(28), g(w, at(28)), 1.1, 0, 0.35, C.galv);
    }

    // ---- the north wing: blind to the street, the office door at the north-east -------------
    {
        const w = edge(-50, -40.9), a = -40.9 + 50.3, y = g(w, a);
        w.door(a, y, 1.8, 2.2, { colour: C.frame, casing: C.frame, double: true, glazed: 0.85, sash: C.frame, crown: false });
        w.block(a - 1.6, a + 1.6, y + 2.45, y + 2.6, 0, 1.2, C.trim);
        for (const k of [-5, -2.9, 2.9, 5]) w.window(a + k, y + 0.7, 1.5, 1.5, win);
        for (let k = -6; k <= 6.1; k += 2.4) w.window(a + k, 3.4, 1.4, 1.1, win);
    }
    // the yard off Västergatan: loading doors
    for (const [u, v] of [[-29.5, -10.4], [-24.4, -26]] as const) {
        const w = edge(u, v);
        const n = Math.floor(w.len / 6);
        for (let i = 0; i < n; i++) { const a = (w.len * (i + 0.5)) / n; rollerDoor(w, a, g(w, a), 3.2, 3.4); }
    }

    // ---- under the canopy: glass, and the museum restaurant's door ---------------------------
    {
        const w = edge(-39, 30.7), y = Math.max(g(w, 0.5), g(w, w.len - 0.5)) - 0.05;
        // places has the restaurant's door at u = -41
        const [u0] = w.uv(0), [u1] = w.uv(w.len), da = (w.len * (-41.3 - u0)) / (u1 - u0);
        for (let a = 1.3; a < w.len - 1; a += 2.4) {
            if (Math.abs(a - da) < 2.1) continue;
            w.window(a, y + 0.1, 2.2, 2.9, { ...win, sashes: 1 });
        }
        w.door(da, y, 2.0, 2.4, { colour: C.frame, casing: C.frame, double: true, glazed: 0.88, sash: C.frame, crown: false });
        w.block(0, w.len, y + 3.1, y + 3.5, 0, 0.1, C.trim);
        const n = edge(-26.5, 36);
        n.window(n.len / 2, g(n, n.len / 2) + 0.3, 7, 2.6, { ...win, sashes: 5 });
    }

    // ---- the south part: offices in two rows of windows, the yard's loading doors ------------
    for (const [u, v] of [[64.6, 14], [56, -5.5], [60, 30.5]] as const) {
        const w = edge(u, v);
        for (let a = 1.6; a < w.len - 1; a += 2.7) w.window(a, 2.5, 1.9, 1.25, win);
        for (let a = 1.6; a < w.len - 1; a += 2.7) w.window(a, g(w, w.len / 2) + 0.95, 1.9, 1.5, win);
    }
    {
        const w = edge(44.4, -25);
        for (const k of [0.2, 0.5, 0.8]) rollerDoor(w, w.len * k, g(w, w.len * k), 3.4, 3.6);
        steelDoor(w, w.len * 0.35, g(w, w.len * 0.35));
    }

    // ---- roofs and what stands on them -------------------------------------------------------
    flatRoof(body, f, NORTH_ROOF, MAIN, 0, HIGH - MAIN, C.roof, C.roof, C.trim);
    flatRoof(body, f, MAIN_ROOF, MAIN - 0.02, 0, 0.02, C.roof, C.roof, C.trim);
    flatRoof(body, f, SOUTH_ROOF, SOUTH - 0.02, 0, 0.02, C.roof, C.roof, C.trim);
    for (const [u, v, hu, hv, h] of [[-8, -20, 3, 2, 1.8], [4, 10, 2, 4, 1.6], [26, -12, 4, 2.2, 2], [30, 22, 2, 2, 1.5]] as const)
        frameBox(body, f, u - hu, u + hu, v - hv, v + hv, MAIN, MAIN + h, C.galv);

    for (const w of walls) w.done();
    const geo = body.geometry(), mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'IKEA1';
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={mesh} />;
});
