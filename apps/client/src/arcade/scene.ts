// An arcade's machines drawn and made solid: loaded by Arcade.tsx only when the player comes near
// one (the cabinets, the screens, the people and the cabinet previews are in this chunk), let go when they
// leave. Cabinets, pinball tables, air hockey, racing seats and skee-ball lanes in one body mesh and
// one glowing mesh, the screens in the picture tube's material (screens.ts, crt.ts), the people
// who work there and their guests (people.ts), one collider.
import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Material } from 'three';
import { MeshBuilder, type V3 } from '@elmhood/town-kit';
import { Screens, INSET, type Cell } from './screens.ts';
import { buildMachine, solidOf, type ScreenQuad } from './cabinet.ts';
import { CABINETS } from './games/cabinets.ts';
import { People } from './people.ts';
import type { Arcade } from './types.ts';

type Quad = { corners: ScreenQuad['corners']; cell: Cell };

/** Screens: two triangles per rectangle, their UVs in their texture, `crt` where on the screen. */
function screenGeometry(list: Quad[]) {
    const pos: number[] = [], uv: number[] = [], crt: number[] = [];
    for (const { corners: [a, b, c, d], cell: k } of list) {
        pos.push(...a, ...b, ...c, ...a, ...c, ...d);
        uv.push(k.u0, k.v0, k.u1, k.v0, k.u1, k.v1, k.u0, k.v0, k.u1, k.v1, k.u0, k.v1);
        crt.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setAttribute('crt', new Float32BufferAttribute(crt, 2));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
}

/** A point on a quad (bl, br, tr, tl) at (s across, t up). */
function on([a, b, c, d]: ScreenQuad['corners'], s: number, t: number): V3 {
    const lo = [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
    const hi = [d[0] + (c[0] - d[0]) * s, d[1] + (c[1] - d[1]) * s, d[2] + (c[2] - d[2]) * s];
    return [lo[0]! + (hi[0]! - lo[0]!) * t, lo[1]! + (hi[1]! - lo[1]!) * t, lo[2]! + (hi[2]! - lo[2]!) * t];
}
/** The quad's own part from s0..s1 across and t0..t1 up, moved `out` metres towards its viewer. */
function part(q: ScreenQuad['corners'], s0: number, s1: number, t0: number, t1: number, out: number): ScreenQuad['corners'] {
    const [a, b, , d] = q, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!], l = Math.hypot(n[0]!, n[1]!, n[2]!) || 1;
    const mv = (p: V3): V3 => [p[0] + (n[0]! / l) * out, p[1] + (n[1]! / l) * out, p[2] + (n[2]! / l) * out];
    return [mv(on(q, s0, t0)), mv(on(q, s1, t0)), mv(on(q, s1, t1)), mv(on(q, s0, t1))];
}

export type Scene = {
    root: Group;
    screens: Screens;
    people: People;
    /** where each game is shown: its machines' and wall screens' places */
    shownAt: { game: string; x: number; z: number }[];
    collider: { vertices: Float32Array; indices: Uint32Array };
    dispose(): void;
};

/** How many play a game together at one machine (1: alone against the machine). */
export const seatsOf = (game: string) => CABINETS[game]?.seats ?? 1;

/** A game's name and tag for the prompt, '' for none. */
export function titleOf(game: string): { title: string; tag: string } | null {
    const d = CABINETS[game];
    return d ? { title: d.title, tag: d.tag } : null;
}

/** An arcade's scene all at once. */
export function buildScene(hall: Arcade): Scene {
    const it = sceneParts(hall);
    for (;;) { const r = it.next(); if (r.done) return r.value; }
}

/** Machines built in one part, and games whose first picture is drawn in one. */
const MACHINES = 6, GAMES_A_PART = 3;

/** The same a part at a time (Arcade.tsx runs one a step, world/slots.ts): the machines a few at a
 *  time, the screens' first pictures a few games at a time, then the meshes and the people. */
export function* sceneParts(hall: Arcade): Generator<void, Scene, void> {
    const body = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 });
    const glow = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const m = new MeshBuilder(), g = new MeshBuilder(), solid = new MeshBuilder();
    const quads: ScreenQuad[] = [];
    let n = 0;
    for (const mc of hall.machines) {
        if (++n % MACHINES === 0) yield;
        quads.push(...buildMachine(m, g, mc)); solidOf(solid, mc);
    }
    yield;
    const screens = new Screens(hall.machines.map((mc) => mc.game).concat(hall.screens.map((s) => s.show)), hall.screens.map((s) => s.show));
    // the first pictures, as one update of half a second would draw them: the time, the top list and
    // the panels first, then each game's demo played on and drawn, a few games a part
    screens.update(0.5, () => Infinity);
    const ids = [...screens.games.keys()];
    for (let i = 0; i < ids.length; i += GAMES_A_PART) {
        yield;
        const now = new Set(ids.slice(i, i + GAMES_A_PART));
        screens.update(0, (id) => (now.has(id) ? 0 : Infinity));
    }
    yield;
    // the quads by the material they are drawn in
    const by = new Map<Material, Quad[]>();
    const put = (mat: Material, q: Quad) => { const l = by.get(mat); if (l) l.push(q); else by.set(mat, [q]); };
    const shownAt: Scene['shownAt'] = [];
    for (const q of quads) { const s = screens.games.get(q.game); if (s) put(s.mat, { corners: q.corners, cell: screens.whole }); }
    for (const mc of hall.machines) shownAt.push({ game: mc.game, x: mc.x, z: mc.z });
    for (const s of hall.screens) {
        const r = [s.rx * s.w, 0, s.rz * s.w] as const;
        const corners: ScreenQuad['corners'] = [[s.x, s.y, s.z], [s.x + r[0], s.y, s.z + r[2]], [s.x + r[0], s.y + s.h, s.z + r[2]], [s.x, s.y + s.h, s.z]];
        if (s.show === 'scores') { put(screens.scoreMat, { corners, cell: screens.whole }); continue; }
        const panel = screens.panelOf(s.show), game = screens.games.get(s.show);
        if (!panel || !game) continue;
        put(screens.panelMat, { corners, cell: panel });
        // the game itself in the panel's middle, a hair in front of it
        put(game.mat, { corners: part(corners, INSET.x0, INSET.x1, INSET.y0, INSET.y1, 0.006), cell: screens.whole });
        shownAt.push({ game: s.show, x: s.x + r[0] / 2, z: s.z + r[2] / 2 });
    }
    const collider = solid.trimesh();
    const bodyGeo = m.geometry(), glowGeo = g.geometry();
    const mesh = new Mesh(bodyGeo, body);
    mesh.castShadow = true; mesh.receiveShadow = true;
    const root = new Group();
    root.name = `arcade-${hall.id}`;
    root.add(mesh, new Mesh(glowGeo, glow));
    const scrGeos: BufferGeometry[] = [];
    for (const [mat, list] of by) { const geo = screenGeometry(list); scrGeos.push(geo); root.add(new Mesh(geo, mat)); }
    const people = new People(hall);
    root.add(people.root);
    return {
        root, screens, people, shownAt, collider,
        dispose() {
            people.dispose();
            screens.dispose();
            [bodyGeo, glowGeo, ...scrGeos].forEach((x) => x.dispose());
            [body, glow].forEach((x) => x.dispose());
        },
    };
}
