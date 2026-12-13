// Light ground (lightWork.ts): the land between the towns drawn near the player, or a rider, in 250 m
// cells where no full tile is: the far block's ground smoothed and graded to the rail, in the tiles'
// own ground material (grass, field, forest floor, road by the land's colour; the season), with the
// forest's trees. Drawn only, for now: nothing is solid out there yet. Streamed like the tiles
// (stream/plan.ts), each cell made in the light worker; the far layer hides under them (MidLayer.tsx).
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { BufferAttribute, BufferGeometry, DataTexture, Group, LinearFilter, Mesh, RGBAFormat, SRGBColorSpace, Vector3 } from 'three';
import { tileId, parseTileId } from '@elmhood/protocol';
import { useTimedFrame } from '../../meter/timing.ts';
import { me } from '../../state.ts';
import { LOAD_RADIUS, TILE_CAP, UNLOAD_RADIUS } from '../../config.ts';
import { planLevel, type Cell, type Level } from '../stream/plan.ts';
import { lineGraph, loadLine } from '../../trains/lineGraph.ts';
import { terrainMaterial } from '../ground/materials.ts';
import { buildTrees } from '../nature/trees.ts';
import { placeTrees } from '../nature/placement.ts';
import { cellCorner, LIGHT, LIGHT_N, LIGHT_STEP, railsNear, type LightCell } from './lightWork.ts';
import { makeLight } from './lightWorker.ts';
import { wantsLight } from './lightPlan.ts';
import { Rails, type Section } from '../rail/rails.ts';
import type { GenTile } from '@elmhood/town-kit';

/** The cells drawn now, by tile id, and a number that changes whenever they do (for the far layer). */
export const light = { shown: new Set<string>(), version: 0, coming: 0, failed: 0, waitingForLine: false };

const LEVEL: Level = { size: LIGHT, load: LOAD_RADIUS, unload: UNLOAD_RADIUS, cap: TILE_CAP, perPlan: 2, ahead: 4 };
type Made = { group: Group; dispose(): void };

/** The line's rails in cell (tx, ty): every stretch whose middle lies in it (so none is laid twice),
 *  from the line's own points (about 12 m apart), drawn by the tiles' rails (rail/rails.ts). */
function railsIn(edges: { pts: [number, number, number][] }[], tx: number, ty: number, into: { dispose(): void }[]) {
    const c = cellCorner(tx, ty), rails = new Rails();
    let any = false;
    const at = (p: [number, number, number], q: [number, number, number]): Section => {
        const dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz) || 1;
        return { x: p[0], y: p[1], z: p[2], tx: dx / l, tz: dz / l, s: 0 };
    };
    for (const e of edges) for (let k = 0; k + 1 < e.pts.length; k++) {
        const a = e.pts[k]!, b = e.pts[k + 1]!, mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2;
        if (mx < c.x || mx >= c.x + LIGHT || mz < c.z || mz >= c.z + LIGHT) continue;
        const A = at(a, b), B = { ...at(b, b === e.pts[e.pts.length - 1] ? b : e.pts[k + 2] ?? b), tx: A.tx, tz: A.tz };
        if (e.pts[k + 2]) { const n = at(b, e.pts[k + 2]!); B.tx = (A.tx + n.tx) / 2; B.tz = (A.tz + n.tz) / 2; const l = Math.hypot(B.tx, B.tz) || 1; B.tx /= l; B.tz /= l; }
        rails.track(A, B);
        any = true;
    }
    return any ? rails.build(into) : [];
}

/** A cell's ground mesh, in world coordinates, its rails and its trees. */
function draw(cell: LightCell, edges: { pts: [number, number, number][] }[]): Made {
    const c = cellCorner(cell.tx, cell.ty), n = LIGHT_N;
    const pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const k = j * n + i;
        pos[k * 3] = c.x + i * LIGHT_STEP; pos[k * 3 + 1] = cell.heights[k]!; pos[k * 3 + 2] = c.z + j * LIGHT_STEP;
        uv[k * 2] = i / (n - 1); uv[k * 2 + 1] = j / (n - 1);
    }
    // the same split as the tiles' terrain (sampleGrid): diagonal from (i, j) to (i+1, j+1)
    const index = new Uint16Array((n - 1) * (n - 1) * 6);
    let o = 0;
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
        const a = j * n + i, b = a + 1, cc = a + n, d = cc + 1;
        index[o++] = a; index[o++] = cc; index[o++] = d;
        index[o++] = a; index[o++] = d; index[o++] = b;
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('uv', new BufferAttribute(uv, 2));
    geo.setIndex(new BufferAttribute(index, 1));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const k = Math.round(LIGHT / 10);
    const tex = new DataTexture(cell.colour, k, k, RGBAFormat);
    tex.colorSpace = SRGBColorSpace; tex.magFilter = LinearFilter; tex.minFilter = LinearFilter; tex.needsUpdate = true;
    const mat = terrainMaterial(tex);
    const mesh = new Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.name = `light ${cell.tx}_${cell.ty}`;
    const group = new Group();
    group.add(mesh);
    // the forest's trees, by the tiles' own rules (placement.ts): a tile-like cell for them
    const trees: GenTile['trees'] = [];
    for (let t = 0; t < cell.trees.length; t += 3) trees.push([cell.trees[t]!, cell.trees[t + 1]!, cell.trees[t + 2]!, 'f']);
    const like = { bounds: { minX: c.x, maxX: c.x + LIGHT, minZ: c.z, maxZ: c.z + LIGHT }, terrain: [{ step: LIGHT_STEP, n, origin: [c.x, c.z], heights: [...cell.heights] }], trees } as unknown as GenTile;
    const woods = trees.length ? buildTrees(like, placeTrees(like)) : null;
    if (woods) group.add(woods.object);
    const parts: { dispose(): void }[] = [];
    for (const r of railsIn(edges, cell.tx, cell.ty, parts)) group.add(r);
    return { group, dispose() { woods?.dispose(); for (const p of parts) p.dispose(); geo.dispose(); mat.dispose(); tex.dispose(); } };
}

export const LightGround = component((ctx) => {
    const three = useThree();
    const root = new Group();
    root.name = 'light ground';
    const made = new Map<string, Made>(), coming = new Set<string>(), cancelled = new Set<string>();
    let far: Set<string> | null = null, version = '', gone = false, acc = 1;
    fetch(`${import.meta.env.BASE_URL}far/index.json`, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : { blocks: [] }))
        .then((i: { blocks: string[]; hash?: string }) => { far = new Set(i.blocks); version = i.hash ?? ''; }).catch(() => { far = new Set(); });
    const look = new Vector3();

    const drop = (id: string) => {
        if (coming.has(id)) { cancelled.add(id); return; }
        const m = made.get(id);
        if (!m) return;
        root.remove(m.group); m.dispose(); made.delete(id);
        light.shown.delete(id); light.version++;
    };

    const update = () => {
        const have = far;
        if (!have) return;
        const farHas = (bx: number, by: number) => have.has(`f${bx}_${by}`);
        if (three.camera) three.camera.getWorldDirection(look); else look.set(0, 0, -1);
        const fl = Math.hypot(look.x, look.z) || 1;
        const held = new Map<string, Cell>();
        for (const id of [...made.keys(), ...coming]) if (!cancelled.has(id)) { const { tx, ty } = parseTileId(id); held.set(id, { cx: tx, cy: ty }); }
        const plan = planLevel(LEVEL, { x: me.position.x, z: me.position.z, vx: me.velocity.x, vz: me.velocity.z, fx: look.x / fl, fz: look.z / fl },
            held, (c) => tileId(c.cx, c.cy), (id) => { const { tx, ty } = parseTileId(id); return wantsLight(tx, ty, farHas); });
        for (const id of plan.drop) drop(id);
        if (!plan.load.length) return;
        // graded to the line's rails, so every client makes the same ground: not before the line is here
        const line = lineGraph.data;
        light.waitingForLine = !line;
        if (!line) { loadLine(); return; }
        for (const id of plan.load) {
            if (cancelled.delete(id)) continue;
            const { tx, ty } = parseTileId(id), c = cellCorner(tx, ty);
            const bx = Math.floor((c.x + 1) / 5000), by = Math.floor(-(c.z + 1) / 5000);
            coming.add(id);
            makeLight({ url: new URL(`${import.meta.env.BASE_URL}far/f${bx}_${by}.bin?v=${version}`, location.href).href, tx, ty, rails: railsNear(line.edges, tx, ty) })
                .then((cell) => {
                    if (gone || cancelled.has(id)) return;
                    const m = draw(cell, line.edges);
                    made.set(id, m); root.add(m.group);
                    light.shown.add(id); light.version++;
                })
                .catch((e) => { light.failed++; console.warn(`light ${id}:`, e); })
                .finally(() => { coming.delete(id); cancelled.delete(id); light.coming = coming.size; });
            light.coming = coming.size;
        }
    };

    useTimedFrame('mark', (_, dt) => {
        acc += dt;
        if (acc > 0.25) { acc = 0; update(); }
    });

    ctx.onUnmounted(() => {
        gone = true;
        for (const m of made.values()) { root.remove(m.group); m.dispose(); }
        made.clear(); light.shown.clear(); light.version++;
    });
    return () => <primitive object={root} />;
});
