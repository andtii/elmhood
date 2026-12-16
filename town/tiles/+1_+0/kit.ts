// What the hand-detailed buildings of tile +1_+0 share: the scaffolding round a building (its
// frame, walls, signs, meshes and cleaning up), rows of windows and shop glazing.
import { Color, Group, Mesh } from 'three';
import {
    LocalFrame, MeshBuilder, SignSheet, createBuildingMaterial, footprintUV, glaze, ringWalls,
    type GenBuilding, type TileWall, type UV, type Wall, type WindowOptions,
} from '@elmhood/town-kit';
import { inParts } from '../../../apps/client/src/world/steps.ts';

export type Build = {
    g: GenBuilding;
    /** the building's own frame: u along the box, v across it, y above the building's base */
    f: LocalFrame;
    body: MeshBuilder;
    signs: SignSheet;
    /** the footprint in the frame, and one wall per edge of it */
    ring: UV[];
    walls: TileWall[];
    /** below the ground everywhere along the walls */
    low: number;
    /** ground height at (u, v), relative to the base */
    ground: (u: number, v: number) => number;
    /** the longest wall facing (nu, nv) */
    facing: (nu: number, nv: number) => TileWall;
};

type Ctx = { props: { gen: GenBuilding; heightAt: (x: number, z: number) => number }; onUnmounted: (fn: () => void) => void };

/** Builds a hand-detailed building once; its mesh and signs go when the tile does. */
export function handBuilding(ctx: Ctx, name: string, draw: (b: Build) => void): Group {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder(), signs = new SignSheet();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const ring = footprintUV(g) as UV[];
    const walls = ringWalls(body, f, ring);
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.4;
    const facing = (nu: number, nv: number) => walls.filter((w) => w.nu * nu + w.nv * nv > 0.95).sort((p, q) => q.len - p.len)[0];
    draw({ g, f, body, signs, ring, walls, low, ground, facing });
    for (const w of walls) w.done();
    const geo = body.geometry(), mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = name;
    const group = new Group();
    group.add(mesh);
    const sheet = signs.build();
    if (sheet) group.add(sheet);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return group;
}

/** The same, its `draw` a generator that yields between parts: built over the frames to come
 *  (world/steps.ts), shown when all of it is. `id` names it in the performance overlay. */
export function handBuildingInParts(ctx: Ctx, name: string, id: string, draw: (b: Build) => Generator<void, void, void>): Group {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder(), signs = new SignSheet();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const ring = footprintUV(g) as UV[];
    const walls = ringWalls(body, f, ring);
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.4;
    const facing = (nu: number, nv: number) => walls.filter((w) => w.nu * nu + w.nv * nv > 0.95).sort((p, q) => q.len - p.len)[0];
    const group = new Group(), made: { dispose(): void }[] = [signs];
    ctx.onUnmounted(() => { for (const m of made) m.dispose(); });
    void inParts(ctx, group, (function* () {
        yield* draw({ g, f, body, signs, ring, walls, low, ground, facing });
        yield;
        for (const w of walls) w.done();
        const geo = body.geometry(), mat = createBuildingMaterial();
        made.push(geo, mat);
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = name;
        group.add(mesh);
        const sheet = signs.build();
        if (sheet) group.add(sheet);
    })(), id).catch((e: unknown) => console.warn(`${id}: not built`, e));
    return group;
}

/** Evenly spaced places along [a0, a1], about `gap` apart, half a gap in from the ends. */
export function spread(a0: number, a1: number, gap: number): number[] {
    const n = Math.max(1, Math.round((a1 - a0) / gap)), d = (a1 - a0) / n;
    return Array.from({ length: n }, (_, i) => a0 + (i + 0.5) * d);
}

/** A row of the same window along a wall. */
export function windowRow(w: Wall, as: readonly number[], sill: number, wd: number, h: number, o: WindowOptions) {
    for (const a of as) w.window(a, sill, wd, h, o);
}

/** A plain framed window without boards round it: rendered and concrete houses. */
export const plainWindow = (frame: Color, sashes = 2): WindowOptions =>
    ({ casing: frame, sash: frame, casingW: 0.05, transom: null, sashes, crown: false, recess: 0.12 });

/** Shop glazing from a0 to a1: sheets of glass in frames, each about `bay` metres wide. */
export function glazing(w: Wall, a0: number, a1: number, y0: number, y1: number, frame: Color, bay = 2) {
    for (const a of spread(a0, a1, bay)) glaze(w, a, y0, (a1 - a0) / Math.max(1, Math.round((a1 - a0) / bay)), y1 - y0, { frame, fw: 0.06, seed: Math.abs((a * 0.37) % 1) });
}
