// An arcade's machines drawn and made solid: loaded by Arcade.tsx only when the player comes near
// one (the cabinets, the screens' atlas and every game's code are in this chunk), let go when they
// leave. Cabinets, pinball tables, air hockey, racing seats and skee-ball lanes in one body mesh and
// one glowing mesh, every screen from one texture (atlas.ts), one collider.
import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { MeshBuilder } from '@elmhood/town-kit';
import { Atlas, type Cell } from './atlas.ts';
import { buildMachine, solidOf, type ScreenQuad } from './cabinet.ts';
import { GAMES } from './games/index.ts';
import type { Arcade } from './types.ts';

/** Screens: two triangles per rectangle, their UVs in the atlas. */
function screenGeometry(list: { corners: ScreenQuad['corners']; cell: Cell }[]) {
    const pos: number[] = [], uv: number[] = [];
    for (const { corners: [a, b, c, d], cell: k } of list) {
        pos.push(...a, ...b, ...c, ...a, ...c, ...d);
        uv.push(k.u0, k.v0, k.u1, k.v0, k.u1, k.v1, k.u0, k.v0, k.u1, k.v1, k.u0, k.v1);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
}

export type Scene = {
    root: Group;
    atlas: Atlas;
    collider: { vertices: Float32Array; indices: Uint32Array };
    dispose(): void;
};

/** How many play a game together at one machine (1: alone against the machine). */
export const seatsOf = (game: string) => GAMES[game]?.seats ?? 1;

/** A game's name and tag for the prompt, '' for none. */
export function titleOf(game: string): { title: string; tag: string } | null {
    const d = GAMES[game];
    return d ? { title: d.title, tag: d.tag } : null;
}

export function buildScene(hall: Arcade): Scene {
    const body = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 });
    const glow = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const m = new MeshBuilder(), g = new MeshBuilder(), solid = new MeshBuilder();
    const quads: ScreenQuad[] = [];
    for (const mc of hall.machines) { quads.push(...buildMachine(m, g, mc)); solidOf(solid, mc); }
    const atlas = new Atlas(hall.machines.map((mc) => mc.game).concat(hall.screens.map((s) => s.show).filter((s) => s !== 'scores')), hall.screens.map((s) => s.show));
    atlas.update(0.5);
    const list: { corners: ScreenQuad['corners']; cell: Cell }[] = [];
    for (const q of quads) { const cell = atlas.cellOf(q.game); if (cell) list.push({ corners: q.corners, cell }); }
    for (const s of hall.screens) {
        const cell = atlas.wideOf(s.show);
        if (!cell) continue;
        const r = [s.rx * s.w, 0, s.rz * s.w] as const;
        list.push({ cell, corners: [[s.x, s.y, s.z], [s.x + r[0], s.y, s.z + r[2]], [s.x + r[0], s.y + s.h, s.z + r[2]], [s.x, s.y + s.h, s.z]] });
    }
    const collider = solid.trimesh();
    const bodyGeo = m.geometry(), glowGeo = g.geometry(), scrGeo = screenGeometry(list);
    const scrMat = new MeshBasicMaterial({ map: atlas.texture, toneMapped: false });
    const mesh = new Mesh(bodyGeo, body);
    mesh.castShadow = true; mesh.receiveShadow = true;
    const root = new Group();
    root.name = `arcade-${hall.id}`;
    root.add(mesh, new Mesh(glowGeo, glow), new Mesh(scrGeo, scrMat));
    return {
        root, atlas, collider,
        dispose() {
            atlas.dispose();
            [bodyGeo, glowGeo, scrGeo].forEach((x) => x.dispose());
            [body, glow, scrMat].forEach((x) => x.dispose());
        },
    };
}
