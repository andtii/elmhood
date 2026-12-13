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
import { hud, me } from '../../state.ts';
import { LOAD_RADIUS, TILE_CAP, UNLOAD_RADIUS } from '../../config.ts';
import { planLevel, type Cell, type Level } from '../stream/plan.ts';
import { lineGraph, loadLine } from '../../trains/lineGraph.ts';
import { terrainMaterial } from '../ground/materials.ts';
import { buildTrees } from '../nature/trees.ts';
import { placeTrees } from '../nature/placement.ts';
import { cellCorner, COLOUR_N, COLOUR_STEP, LIGHT, LIGHT_N, LIGHT_STEP, railsNear, type LightCell } from './lightWork.ts';
import { makeLight } from './lightWorker.ts';
import { lightCap, retryIn, stepGate, wantsLight } from './lightPlan.ts';
import { inSlots } from '../slots.ts';
import { buildRailTile } from '../rail/trackMesh.ts';
import type { RailData } from '../rail/railData.ts';
import type { GenTile } from '@elmhood/town-kit';

import { light } from './state.ts';

const LEVEL: Level = { size: LIGHT, load: LOAD_RADIUS, unload: UNLOAD_RADIUS, cap: TILE_CAP, perPlan: 2, ahead: 4 };
type Made = { group: Group; dispose(): void };

/** A cell's ground mesh, in world coordinates, its railway and its trees: three steps, each in a frame's
 *  slot (slots.ts), so a cell coming in never stalls a frame; `live()` says whether it is still wanted
 *  between them, else what is made is let go. Resolves to null when it isn't. */
async function draw(cell: LightCell, line: RailData, live: () => boolean): Promise<Made | null> {
    const c = cellCorner(cell.tx, cell.ty), n = LIGHT_N;
    const group = new Group();
    const parts: { dispose(): void }[] = [];
    const made: Made = { group, dispose() { for (const p of parts) p.dispose(); } };
    let like: GenTile | null = null;
    const go = stepGate(live);
    await inSlots([
        () => {
            const pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2);
            for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
                const k = j * n + i;
                pos[k * 3] = c.x + i * LIGHT_STEP; pos[k * 3 + 1] = cell.heights[k]!; pos[k * 3 + 2] = c.z + j * LIGHT_STEP;
                // a texel's middle at every COLOUR_STEP (lightCell's colours are taken there)
                uv[k * 2] = ((i * LIGHT_STEP) / COLOUR_STEP + 0.5) / COLOUR_N; uv[k * 2 + 1] = ((j * LIGHT_STEP) / COLOUR_STEP + 0.5) / COLOUR_N;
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
            geo.setAttribute('normal', new BufferAttribute(cell.normals, 3));
            geo.setAttribute('uv', new BufferAttribute(uv, 2));
            geo.setIndex(new BufferAttribute(index, 1));
            geo.computeBoundingSphere();
            const tex = new DataTexture(cell.colour, COLOUR_N, COLOUR_N, RGBAFormat);
            tex.colorSpace = SRGBColorSpace; tex.magFilter = LinearFilter; tex.minFilter = LinearFilter; tex.needsUpdate = true;
            const mat = terrainMaterial(tex);
            const mesh = new Mesh(geo, mat);
            mesh.receiveShadow = true;
            mesh.name = `light ${cell.tx}_${cell.ty}`;
            group.add(mesh);
            parts.push(geo, mat, tex);
            // a tile-like cell for the tiles' own rules (placement.ts, trackMesh.ts)
            const trees: GenTile['trees'] = [];
            for (let t = 0; t < cell.trees.length; t += 3) trees.push([cell.trees[t]!, cell.trees[t + 1]!, cell.trees[t + 2]!, 'f']);
            like = { tx: cell.tx, ty: cell.ty, bounds: { minX: c.x, maxX: c.x + LIGHT, minZ: c.z, maxZ: c.z + LIGHT }, terrain: [{ step: LIGHT_STEP, n, origin: [c.x, c.z], heights: [...cell.heights] }], trees } as unknown as GenTile;
        },
        () => {
            // the forest's trees
            if (!go() || !like || !like.trees.length) return;
            const woods = buildTrees(like, placeTrees(like));
            if (woods) { group.add(woods.object); parts.push(woods); }
        },
        () => {
            // the line as the tiles draw their tracks (rail/trackMesh.ts): ballast, sleepers, rails, masts and wires
            if (!go() || !like) return;
            const railway = buildRailTile(like, line);
            if (railway) { group.add(railway.object); parts.push(railway); }
        },
    ]);
    if (!go()) { made.dispose(); return null; }
    return made;
}

/** `?light=off` leaves the light ground out (the far blocks show there as before): `pnpm perf --off light`. */
const OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('light') === 'off';

export const LightGround = component((ctx) => {
    if (OFF) return () => null;
    const three = useThree();
    const root = new Group();
    root.name = 'light ground';
    const made = new Map<string, Made>(), coming = new Set<string>(), cancelled = new Set<string>();
    let far: Set<string> | null = null, version = '', gone = false, acc = 1;
    fetch(`${import.meta.env.BASE_URL}far/index.json`, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : { blocks: [] }))
        .then((i: { blocks: string[]; hash?: string }) => { far = new Set(i.blocks); version = i.hash ?? ''; }).catch(() => { far = new Set(); });
    const look = new Vector3();

    // cells that failed: how many times, and not to be asked for again before `until` (performance.now())
    const failed = new Map<string, { n: number; until: number }>();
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
        // full tiles and light cells share the tiles' cap (lightPlan.ts)
        const plan = planLevel({ ...LEVEL, cap: lightCap(TILE_CAP, hud.tilesLoaded) }, { x: me.position.x, z: me.position.z, vx: me.velocity.x, vz: me.velocity.z, fx: look.x / fl, fz: look.z / fl },
            held, (c) => tileId(c.cx, c.cy), (id) => { const f = failed.get(id); if (f && performance.now() < f.until) return false; const { tx, ty } = parseTileId(id); return wantsLight(tx, ty, farHas); });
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
                .then((cell) => draw(cell, line, () => !gone && !cancelled.has(id)))
                .then((m) => {
                    if (!m) return;
                    failed.delete(id);
                    made.set(id, m); root.add(m.group);
                    light.shown.add(id); light.version++;
                })
                .catch((e) => {
                    // asked for again after a while, longer each time (retryIn); told once
                    const f = failed.get(id), k = (f?.n ?? 0) + 1;
                    failed.set(id, { n: k, until: performance.now() + retryIn(k) * 1000 });
                    light.failed++;
                    if (k === 1) console.warn(`light ${id}:`, e);
                })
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
