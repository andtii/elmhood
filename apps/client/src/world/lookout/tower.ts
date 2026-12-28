// A lookout tower beside the railway (places.ts): a deck on four splayed posts under a blue hood with a golden train for a weather vane,
// falu red with birch white and butter yellow, its stairs on the side away from the track. On the right of who looks at the track, by
// the post at the back, hangs the board of the trains that come by (passBoard). Its site's building.ts is `lookoutBuild(LOOKOUTS.<name>)`. Fetched with the site, never before.
import { Color, Group, Mesh, Vector3 } from 'three';
import { bar, boardTop, createBuildingMaterial, FacadeStyle, frameBox, hoodCurve, lathe, LocalFrame, manySided, MeshBuilder, type UV, type V3 } from '@elmhood/town-kit';
import { KULLER } from '../../../../../packages/protocol/src/look.ts';
import { addLamps, removeLamps } from '../../sky/lamps.ts';
import { passBoard } from '../../trains/passBoard.ts';
import type { SiteContext, SiteMade } from '../light/siteBuild.ts';
import { BOARD, EAVES, FLOOR, HALF, OPEN, RAIL, STAIR, towerAt, type Lookout } from './places.ts';

const RED = new Color(KULLER.falurott), DEEP = new Color('#8E3426'), WHITE = new Color(KULLER.bjorkvit), YELLOW = new Color(KULLER.smorgul), BLUE = new Color(KULLER.skymning);
const WOOD = new Color('#a9825a'), STONE = new Color('#8f8c86'), GLOW = new Color(KULLER.fonsterglod);
const S = STAIR, MID = FLOOR / 2, RISE = MID / S.n, RUN = (S.hi - S.lo) / S.n;
const frameOf = (l: Lookout, base: number) => { const [x, z] = towerAt(l); return new LocalFrame(x, z, Math.atan2(l.along[1], l.along[0]), base); };

/** So near the board (m) its back is let through. */
const CLOSE = 9, eye = new Vector3();

/** A round post between two points, thick enough to have eight sides. */
const post = (m: MeshBuilder, a: V3, b: V3, r: number, c: Color) => bar(m, a, b, r, c, 8);

/** A railing from (u0, v0, y0) to (u1, v1, y1), its floor there: a yellow handrail on white posts, and red boards or thin bars under it. */
function railing(m: MeshBuilder, solid: MeshBuilder, f: LocalFrame, a: V3, b: V3, boards: boolean) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (t: number, h: number): V3 => f.P(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + h);
    const nu = -(b[1] - a[1]) / L, nv = (b[0] - a[0]) / L;
    bar(m, at(0, RAIL), at(1, RAIL), 0.055, YELLOW, 6);
    // a knob on each end, which closes the rail and its post
    for (const e of [a, b]) lathe(m, f, e[0], e[1], [[0.05, e[2] + RAIL - 0.075], [0.09, e[2] + RAIL - 0.03], [0.09, e[2] + RAIL + 0.03], [0.05, e[2] + RAIL + 0.075], [0.001, e[2] + RAIL + 0.085]], YELLOW, 8);
    const posts = Math.max(1, Math.round(L / 1.5));
    for (let i = 0; i <= posts; i++) post(m, at(i / posts, -0.05), at(i / posts, RAIL - 0.03), 0.05, WHITE);
    if (boards) {
        // boards up to where a short one looks over, a gap between them, a rail above
        const n = Math.round(L / 0.2);
        for (let i = 0; i < n; i++) {
            const p = (i + 0.06) / n, q = (i + 0.94) / n, col = i % 2 ? RED : RED.clone().lerp(DEEP, 0.22);
            for (const s of [-0.018, 0.018]) {
                const o = f.N(nu * s, nv * s, 0), P = (t: number, h: number): V3 => { const e = at(t, h); return [e[0] + o[0], e[1], e[2] + o[2]]; };
                m.quad(P(p, 0.06), P(q, 0.06), P(q, 0.72), P(p, 0.72), col, o);
            }
        }
        bar(m, at(0, 0.76), at(1, 0.76), 0.035, WHITE, 4);
    } else for (let i = 1, n = Math.round(L / 0.16); i < n; i++) bar(m, at(i / n, 0.02), at(i / n, RAIL - 0.04), 0.014, WHITE, 4);
    // solid: a wall as thick as one's hand
    const k = 0.05, side = (s: number) => f.N(nu * s, nv * s, 0), P = (t: number, h: number, s: number): V3 => { const e = at(t, h), o = side(s); return [e[0] + o[0], e[1], e[2] + o[2]]; };
    for (const s of [-k, k]) solid.quad(P(0, -0.1, s), P(1, -0.1, s), P(1, RAIL + 0.05, s), P(0, RAIL + 0.05, s), RED, side(s));
    solid.quad(P(0, RAIL + 0.05, -k), P(1, RAIL + 0.05, -k), P(1, RAIL + 0.05, k), P(0, RAIL + 0.05, k), RED, [0, 1, 0]);
    for (const t of [0, 1]) solid.quad(P(t, -0.1, -k), P(t, -0.1, k), P(t, RAIL + 0.05, k), P(t, RAIL + 0.05, -k), RED);
}

/** A floor of boards from y - 0.18 to y, drawn and solid. */
function floor(m: MeshBuilder, solid: MeshBuilder, f: LocalFrame, u0: number, u1: number, v0: number, v1: number, y: number) {
    frameBox(m, f, u0, u1, v0, v1, y - 0.18, y - 0.01, DEEP, { top: false });
    boardTop(m, f, u0, u1, v0, v1, y, WOOD);
    frameBox(solid, f, u0, u1, v0, v1, y - 0.18, y, WOOD);
}

/** A flight of steps in v0..v1 from (u0, y0), going `d` along u, and the smooth slope one walks on along their edges. */
function flight(m: MeshBuilder, solid: MeshBuilder, f: LocalFrame, u0: number, d: 1 | -1, v0: number, v1: number, y0: number, foot = 0) {
    for (let i = 0; i < S.n; i++) {
        const a = u0 + d * i * RUN, b = a + d * (RUN + 0.03), y = y0 + (i + 1) * RISE;
        frameBox(m, f, Math.min(a, b), Math.max(a, b), v0 + 0.06, v1 - 0.06, y - 0.05, y, i % 2 ? WOOD : WOOD.clone().multiplyScalar(0.9));
    }
    const u1 = u0 + d * S.n * RUN, y1 = y0 + MID;
    // the strings the steps sit in
    for (const v of [v0 + 0.03, v1 - 0.03]) for (const s of [-0.03, 0.03]) m.quad(f.P(u0, v + s, y0 - 0.12), f.P(u1, v + s, y1 - 0.2), f.P(u1, v + s, y1 + 0.06), f.P(u0, v + s, y0 + 0.14), DEEP, f.N(0, s, 0));
    for (const v of [v0 + 0.03, v1 - 0.03]) m.quad(f.P(u0, v - 0.03, y0 + 0.14), f.P(u1, v - 0.03, y1 + 0.06), f.P(u1, v + 0.03, y1 + 0.06), f.P(u0, v + 0.03, y0 + 0.14), DEEP, [0, 1, 0]);
    // the slope: from the ground a step before the first one, up to the floor above
    const a = u0 - d * RUN, ya = y0 - foot;
    solid.quad(f.P(a, v0, ya), f.P(u1, v0, y1), f.P(u1, v1, y1), f.P(a, v1, ya), WOOD, [0, 1, 0]);
    solid.quad(f.P(a, v0, ya - 0.15), f.P(u1, v0, y1 - 0.15), f.P(u1, v1, y1 - 0.15), f.P(a, v1, ya - 0.15), WOOD, [0, -1, 0]);
}

/** The vane: a little engine with its chimney and a wagon, gold, on a rod; `y`: the hood's tip. */
function vane(m: MeshBuilder, f: LocalFrame, y: number) {
    bar(m, f.P(0, 0, y - 0.2), f.P(0, 0, y + 1.0), 0.03, BLUE, 6);
    lathe(m, f, 0, 0, [[0.02, y + 0.02], [0.13, y + 0.08], [0.17, y + 0.2], [0.13, y + 0.32], [0.01, y + 0.38]], YELLOW, 10);
    const b = (u0: number, u1: number, y0: number, y1: number, h = 0.05) => frameBox(m, f, u0, u1, -h, h, y + y0, y + y1, YELLOW);
    b(-0.85, 0.75, 0.98, 1.03, 0.03);
    b(0.05, 0.62, 1.09, 1.33); b(-0.12, 0.05, 1.09, 1.52); b(-0.17, 0.1, 1.52, 1.57, 0.08); b(0.42, 0.52, 1.33, 1.52); b(0.38, 0.56, 1.52, 1.57, 0.06);
    b(-0.8, -0.24, 1.09, 1.36); b(-0.24, -0.12, 1.12, 1.16, 0.02);
    for (const u of [-0.67, -0.37, 0.0, 0.25, 0.5]) for (let i = 0; i < 8; i++) {
        const t = (i / 8) * Math.PI * 2, q = ((i + 1) / 8) * Math.PI * 2, c = f.N(0, 1, 0), P = (r: number, s: number): V3 => f.P(u + Math.cos(r) * 0.085, s, y + 1.09 + Math.sin(r) * 0.085);
        for (const s of [-0.06, 0.06]) m.tri(f.P(u, s, y + 1.09), P(t, s), P(q, s), YELLOW, s > 0 ? c : f.N(0, -1, 0));
    }
}

export function* parts(l: Lookout, base: number, heightAt: (x: number, z: number) => number): Generator<void, { m: MeshBuilder; lit: MeshBuilder; solid: MeshBuilder }, void> {
    const m = new MeshBuilder(), lit = new MeshBuilder(), solid = new MeshBuilder(), f = frameOf(l, base);
    const ground = (u: number, v: number) => { const p = f.P(u, v, 0); return heightAt(p[0], p[2]) - base; };
    // the four posts, wider apart at the foot, each on a stone; braces crossing between them, none where one walks up
    const FOOT = HALF + 0.35, TOP = HALF - 0.25, corner = (su: number, sv: number, y: number): UV => { const r = FOOT + ((TOP - FOOT) * y) / FLOOR; return [su * r, sv * (sv < 0 ? TOP : r)]; };
    const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const, P = (i: number, y: number): V3 => { const [u, v] = corner(C[i % 4]![0], C[i % 4]![1], y); return f.P(u, v, y); };
    for (let i = 0; i < 4; i++) {
        const [u, v] = corner(C[i]![0], C[i]![1], 0), g = ground(u, v);
        post(m, P(i, Math.min(0, g) - 0.1), P(i, FLOOR - 0.1), 0.17, RED);
        lathe(m, f, u, v, [[0.42, g - 0.4], [0.42, g + 0.12], [0.34, g + 0.22], [0.01, g + 0.24]], STONE, 10);
        frameBox(solid, f, u - 0.28, u + 0.28, v - 0.28, v + 0.28, g - 0.3, FLOOR - 0.1, RED);
        for (const [y0, y1] of [[0.5, 3], [3, FLOOR - 0.4]] as const) { bar(m, P(i, y0), P(i + 1, y1), 0.055, WHITE, 6); bar(m, P(i + 1, y0), P(i, y1), 0.055, WHITE, 6); }
        bar(m, P(i, 3), P(i + 1, 3), 0.07, WHITE, 6);
    }
    yield;
    // the deck, a yellow band round it, its railing but where the stairs come up
    floor(m, solid, f, -HALF, HALF, -HALF, HALF, FLOOR);
    for (const [u0, u1, v0, v1] of [[-HALF - 0.05, HALF + 0.05, HALF, HALF + 0.05], [-HALF - 0.05, -HALF, -HALF, HALF], [HALF, HALF + 0.05, -HALF, HALF], [OPEN[1], HALF + 0.05, -HALF - 0.05, -HALF]] as const) frameBox(m, f, u0, u1, v0, v1, FLOOR - 0.3, FLOOR + 0.03, YELLOW);
    const E = HALF - 0.08, rail = (a: UV, b: UV, ya = FLOOR, yb = ya, boards = true) => railing(m, solid, f, [...a, ya], [...b, yb], boards);
    rail([-E, E], [E, E]); rail([E, E], [E, -E]); rail([-E, -E], [-E, E]); rail([E, -E], [S.lo, -E]);
    // the stairs: up north on the outside, a landing half way, back south along the deck, a landing by the way in
    const g = ground(S.lo - RUN, (S.v0 + S.v1) / 2);
    flight(m, solid, f, S.lo, 1, S.v0, S.v1, 0, -g + 0.02);
    floor(m, solid, f, S.hi, S.end, S.v0, S.v3, MID);
    flight(m, solid, f, S.hi, -1, S.v2, S.v3, MID, 0);
    floor(m, solid, f, -HALF, S.lo, S.v2, S.v3, FLOOR);
    yield;
    const i = 0.06;
    rail([S.lo, S.v0 + i], [S.hi, S.v0 + i], 0.05, MID, false);
    rail([S.lo, S.v1 - i], [S.hi, S.v1 - i], 0.05, MID, false);
    rail([S.hi, S.v0 + i], [S.end - i, S.v0 + i], MID, MID, false); rail([S.end - i, S.v0 + i], [S.end - i, S.v3 - i], MID, MID, false); rail([S.end - i, S.v3 - i], [S.hi, S.v3 - i], MID, MID, false);
    rail([S.hi, S.v2 + i], [S.lo, S.v2 + i], MID, FLOOR, false); rail([S.hi, S.v3 - i], [S.lo, S.v3 - i], MID, FLOOR, false);
    rail([S.lo, S.v2 + i], [-HALF + i, S.v2 + i], FLOOR, FLOOR, false); rail([-HALF + i, S.v2 + i], [-HALF + i, S.v3], FLOOR, FLOOR, false);
    // what holds the landings up
    for (const [u, v, y] of [[S.end - 0.15, S.v0 + 0.15, MID], [S.end - 0.15, S.v3 - 0.15, MID], [S.hi + 0.1, S.v0 + 0.15, MID], [-HALF + 0.15, S.v2 + 0.15, FLOOR], [S.lo - 0.15, S.v2 + 0.15, FLOOR]] as const) {
        const h = ground(u, v);
        post(m, f.P(u, v, h - 0.3), f.P(u, v, y - 0.18), 0.09, RED);
        frameBox(solid, f, u - 0.1, u + 0.1, v - 0.1, v + 0.1, h - 0.3, y - 0.18, RED);
    }
    yield;
    // the hood on four white posts: a soft curve, red under a yellow edge
    const eaves = FLOOR + EAVES, R = HALF + 0.55, tip = eaves + 2.7;
    for (const [a, b] of C) { const u = a * E, v = b * E; post(m, f.P(u, v, FLOOR), f.P(u, v, eaves), 0.09, WHITE); frameBox(solid, f, u - 0.1, u + 0.1, v - 0.1, v + 0.1, FLOOR, eaves, WHITE); }
    for (const s of [-E, E]) { frameBox(m, f, -E, E, s - 0.08, s + 0.08, eaves - 0.16, eaves + 0.06, WHITE); frameBox(m, f, s - 0.08, s + 0.08, -E, E, eaves - 0.16, eaves + 0.06, WHITE); }
    manySided(m, f, 0, 0, 4, [[R - 0.02, eaves - 0.12], [R + 0.03, eaves + 0.06], [R, eaves + 0.12]], YELLOW);
    manySided(m, f, 0, 0, 4, hoodCurve([R, eaves + 0.12], [0.06, tip], 0.62, 8), BLUE, FacadeStyle.Sheet);
    m.quad(f.P(-R, -R, eaves - 0.1), f.P(R, -R, eaves - 0.1), f.P(R, R, eaves - 0.1), f.P(-R, R, eaves - 0.1), WHITE, [0, -1, 0]);
    vane(m, f, tip);
    // two lamps: under the hood, and on the landing at the foot of the stairs
    lathe(m, f, 0, 0, [[0.2, eaves - 0.24], [0.24, eaves - 0.1]], BLUE, 10);
    lathe(lit, f, 0, 0, [[0.01, eaves - 0.36], [0.12, eaves - 0.33], [0.17, eaves - 0.24]], GLOW, 10);
    return { m, lit, solid };
}

export const lookoutBuild = (l: Lookout) => (c: SiteContext): SiteMade => {
    const f = frameOf(l, c.y), it = parts(l, c.y, c.heightAt), key = `lookout ${l.track}`;
    let r = it.next();
    while (!r.done) r = it.next();
    const { m, lit, solid } = r.value, object = new Group(), back = new MeshBuilder(), board = passBoard(l.track[0], l.track[1], BOARD.width, l.words);
    if (board) {
        const h = board.height / 2 + 0.07, w = BOARD.width / 2 + 0.07, up = BOARD.y, k = Math.sin(BOARD.lean), at = (s: number, y: number, o: number): V3 => f.P(BOARD.u + o + y * k, BOARD.v + s, FLOOR + up + y);
        // its case, and the irons it hangs in
        const plate = (b: MeshBuilder, o: number, n: 1 | -1) => b.quad(at(-w, -h, o), at(w, -h, o), at(w, h, o), at(-w, h, o), BLUE, f.N(n, 0, 0));
        plate(m, 0.03, 1);
        plate(back, -0.05, -1);
        for (const [a, b, n] of [[[-w, -h], [w, -h], [0, -1]], [[-w, h], [w, h], [0, 1]], [[-w, -h], [-w, h], [-1, 0]], [[w, -h], [w, h], [1, 0]]] as const) m.quad(at(a[0], a[1], -0.05), at(b[0], b[1], -0.05), at(b[0], b[1], 0.03), at(a[0], a[1], 0.03), BLUE, f.N(0, n[0], n[1]));
        for (const s of [-0.75, 0.75]) bar(m, at(s, h - 0.02, -0.01), f.P(BOARD.u - 0.1, BOARD.v + s, FLOOR + EAVES - 0.05), 0.03, BLUE, 6);
        board.mesh.position.set(...at(0, 0, 0.035));
        const n = f.N(1, 0, 0);
        board.mesh.rotation.set(BOARD.lean, Math.atan2(n[0], n[2]), 0, 'YXZ');
        object.add(board.mesh);
        frameBox(solid, f, BOARD.u - 0.12, BOARD.u + 0.12, BOARD.v - w, BOARD.v + w, FLOOR + up - h, FLOOR + up + h, BLUE);
    }
    // the back of its case is not drawn for a camera close behind it: who stands on the top of the stairs sees the land, not the board
    const backGeo = back.geometry(), backMat = createBuildingMaterial(), behind = new Mesh(backGeo, backMat), hung = new Vector3(...f.P(BOARD.u, BOARD.v, FLOOR + BOARD.y));
    behind.castShadow = true;
    behind.onBeforeRender = (_r, _s, camera) => { backMat.colorWrite = backMat.depthWrite = hung.distanceTo(eye.setFromMatrixPosition(camera.matrixWorld)) > CLOSE; };
    if (board) object.add(behind);
    const mat = createBuildingMaterial(), glow = createBuildingMaterial({ emissive: GLOW, emissiveIntensity: 0.9 }), geo = m.geometry(), lamp = lit.geometry();
    const body = new Mesh(geo, mat);
    body.castShadow = body.receiveShadow = true;
    object.add(body, new Mesh(lamp, glow));
    const [x, y, z] = f.P(0, 0, FLOOR + EAVES - 0.3), foot = f.P(S.lo - 0.5, S.v0, 2.4);
    addLamps(key, [{ x, y, z, r: 7, k: 0.8 }, { x: foot[0], y: foot[1], z: foot[2], r: 5, k: 0.45 }]);
    return { object, collider: solid.trimesh(), dispose() { removeLamps(key); board?.dispose(); geo.dispose(); lamp.dispose(); mat.dispose(); glow.dispose(); backGeo.dispose(); backMat.dispose(); } };
};
