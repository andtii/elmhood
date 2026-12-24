// Light ground (lightWork.ts): the land between the towns drawn near the player, or a rider, in 250 m
// cells where no full tile is: the far block's ground smoothed and graded to the rail, in the tiles'
// own ground material (grass, field, forest floor, road by the land's colour; the season), with the
// forest's trees. Drawn only, for now: nothing is solid out there yet. Streamed like the tiles
// (stream/plan.ts), each cell made in the light worker; the far layer hides under them (MidLayer.tsx).
import { atOnce } from '../shadersAhead.ts';
import { bedOf } from '../ground/trianglesAt.ts';
import { drawInView, inParts } from '../inView.ts';
import { groundGrid } from './groundGrid.ts';
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { useRapier } from '@sigx/three-rapier';
import { BufferAttribute, BufferGeometry, DataTexture, Group, LinearFilter, Mesh, RGBAFormat, SRGBColorSpace, Vector3 } from 'three';
import { tileId, parseTileId } from '@elmhood/protocol';
import { LITEST } from '../../device.ts';
import { solidMesh } from '../../physics/solidMesh.ts';
import { useTimedFrame } from '../../meter/timing.ts';
import { hud, me } from '../../state.ts';
import { LOAD_RADIUS, TILE_CAP, UNLOAD_RADIUS } from '../../config.ts';
import { planLevel, type Cell, type Level } from '../stream/plan.ts';
import { retryIn } from '../stream/retry.ts';
import { blockIndex } from '../mid/blockIndex.ts';
import { lineGraph, loadLine } from '../../trains/lineGraph.ts';
import { terrainMaterial } from '../ground/materials.ts';
import { RoadBatch } from './roadBatch.ts';
import { HouseBatch } from './houseBatch.ts';
import { buildTrees, drifts, lawn, litter, meadow, undergrowth } from '../nature/trees.ts';
import { placeTrees, trunkColliders } from '../nature/placement.ts';
import { logColliders } from '../nature/undergrowthPlan.ts';
import { siteBuilds } from './siteBuild.ts';
import { cellCorner, cellHeight, YOUNG, COLOUR_N, COLOUR_STEP, LAKE_N, edgeKey, LIGHT, LIGHT_N, LIGHT_STEP, railsNear, tileEdges, type Edges, type LightCell } from './lightWork.ts';
import { hasTile, tileData } from '../tileIndex.ts';
import { tileEdgeColours } from './tileColour.ts';
import { asSeen } from '../asSeen.ts';
import { BROOK_REACH, levelBrookNormals, nearWater } from '../water/streams.ts';
import { waterQuads } from '../water/lake.ts';
import { tickWater, setLakeRoom, WATER_ORDER, waterMaterial } from '../water/material.ts';
import { makeLight } from './lightWorker.ts';
import { environment } from '../../sky/environment.ts';
import { stakesOut } from '../../sky/season.ts';
import { edgeSigs, landingOf, lightCap, remakeDue, stepGate, wantsLight } from './lightPlan.ts';
import { inSlots } from '../slots.ts';
import { registerTerrain, unregisterTerrain } from '../terrain.ts';
import { trunkTrimesh } from '../../physics/trunks.ts';
import { buildRailTile } from '../rail/trackMesh.ts';
import type { RailData } from '../rail/railData.ts';
import type { GenTile } from '@elmhood/town-kit';

import { light, lightLanding, pastures, setLake } from './state.ts';
import { dropCollider } from '../../physics/dropCollider.ts';
import { solidLater } from '../../physics/later.ts';

/** How long a cell waits for the data of a tile beside it before it is made without (s). */
const TILE_WAIT = 6;

const LEVEL: Level = { size: LIGHT, load: LOAD_RADIUS, unload: UNLOAD_RADIUS, cap: TILE_CAP, perPlan: 2, ahead: 4 };
/** A cell drawn: its ground for heightAt (registered while it is shown), and which sides meet tiles (edgeKey). */
type Made = { bed?: ReturnType<typeof bedOf>; group: Group; ground: GenTile | null; key: string; sig: string[]; lake: Uint8Array; water: Float32Array; roads: LightCell['roads']; houses: LightCell['houses']; pastures: LightCell['pastures']; dispose(): void };

/** A cell's ground mesh, in world coordinates, its railway and its trees: three steps, each in a frame's
 *  slot (slots.ts), so a cell coming in never stalls a frame; `live()` says whether it is still wanted
 *  between them, else what is made is let go. Resolves to null when it isn't. */
type Solid = { create(v: Float32Array, i: Uint32Array): number; remove(h: number): void };

/** One for each cell drawn: its colliders' key in the queue of those made later. */
let serial = 0;

async function draw(cell: LightCell & { key: string; sig: string[] }, line: RailData, live: () => boolean, solid: Solid | null): Promise<Made | null> {
    const c = cellCorner(cell.tx, cell.ty), n = LIGHT_N;
    const group = new Group();
    const parts: { dispose(): void }[] = [];
    // what is solid of it: its ground, the trees' trunks, the track's bed (physics/trunks.ts, trackMesh.ts)
    // (riding a train or a bus they wait until somebody can touch them: physics/later.ts)
    const handles: number[] = [];
    const id = tileId(cell.tx, cell.ty), later = `light ${id} ${++serial}`;
    const box = { minX: c.x, maxX: c.x + LIGHT, minZ: c.z, maxZ: c.z + LIGHT };
    // (nothing of nothing: a cell with bushes and no trunks has an empty mesh of them, which the physics refuses)
    const solidOf = (v: Float32Array, i: Uint32Array, ground = false) => { if (solid && i.length) solidLater.make(later, box, () => { handles.push(solid.create(v, i)); }, ground); };
    let gone = false;
    const made: Made = { group, ground: null, key: cell.key, sig: cell.sig, lake: cell.lake, water: cell.water, roads: cell.roads, houses: cell.houses, pastures: cell.pastures, dispose() {
        gone = true;
        solidLater.cancel(later);
        for (const p of parts) p.dispose();
        if (solid) for (const h of handles) solid.remove(h);
    } };
    let like: GenTile | null = null;
    const go = stepGate(live);
    // the sites it draws (sites.ts, siteBuild.ts): their buildings' modules, fetched only now and never waited
    // for, so the ground is made at once on a slow connection too; the buildings come after (below)
    const sitesComing = siteBuilds(cell.tx, cell.ty);
    await inSlots([
        () => {
            const grid = cell.cut ?? groundGrid(c, cell, n, LIGHT_STEP, COLOUR_STEP, COLOUR_N);
            const { pos, uv, normals, shore, index } = grid;
            const geo = new BufferGeometry();
            geo.setAttribute('position', new BufferAttribute(pos, 3));
            geo.setAttribute('normal', new BufferAttribute(normals, 3));
            geo.setAttribute('uv', new BufferAttribute(uv, 2));
            geo.setAttribute('aShore', new BufferAttribute(shore, 2));
            const far = grid.far;
            if (far) {
                const both = new Uint32Array(index.length + far.length);
                both.set(index); both.set(far, index.length);
                geo.setIndex(new BufferAttribute(both, 1));
                inParts(geo, both.length, [index.length]);
            } else geo.setIndex(new BufferAttribute(index, 1));
            geo.computeBoundingSphere();
            const tex = new DataTexture(cell.colour, COLOUR_N, COLOUR_N, RGBAFormat);
            tex.colorSpace = SRGBColorSpace; tex.magFilter = LinearFilter; tex.minFilter = LinearFilter; tex.needsUpdate = true;
            const mat = atOnce(terrainMaterial(tex, [], true));
            if (cell.cut) mat.defines = { ...mat.defines, BROOK_BANKS: '' };
            const mesh = new Mesh(geo, mat);
            let coarse = false;
            if (far) drawInView(mesh, () => coarse);
            mesh.receiveShadow = true;
            mesh.name = `light ${cell.tx}_${cell.ty}`;
            group.add(mesh);
            parts.push(geo, mat, tex);
            const triangles = index instanceof Uint32Array ? index : Uint32Array.from(index);
            if (cell.cut?.bedStart != null) made.bed = bedOf(pos, triangles.subarray(cell.cut.bedStart));
            solidOf(pos, triangles, true);
            // its bridges' decks (roads.ts): their tops and railings are solid; under them the ground stays as it is
            if (cell.roads?.solid) solidOf(cell.roads.solid.v, cell.roads.solid.i, true);
            // its houses (houses.ts): drawn with every cell's in one batch (houseBatch.ts), solid with the cell
            if (cell.houses) solidOf(cell.houses.solid.vertices, cell.houses.solid.indices);
            // its lakes' water (world/water/): one mesh, the game's one water material
            const wq = waterQuads(c.x, c.z, cell.water, LAKE_N, LIGHT / LAKE_N, cell.streams);
            // (with no water to meet, its ground is pushed back as any: terrainMaterial)
            if (!wq.index.length) mat.polygonOffset = true;
            else {
                const wg = new BufferGeometry();
                wg.setAttribute('position', new BufferAttribute(wq.position, 3));
                const drawn = cell.streams ? wq.index.slice() : wq.index;
                wg.setIndex(new BufferAttribute(drawn, 1));
                wg.computeVertexNormals();
                if (cell.streams) levelBrookNormals(wg, cell.streams);
                wg.computeBoundingSphere(); setLakeRoom(wg, cell.streams);
                const lakes = wq.index.length - (cell.streams?.index.length ?? 0);
                const wm = new Mesh(wg, waterMaterial(!cell.streams ? 'lake' : lakes ? 'mixed' : 'brook'));
                if (cell.streams) {
                    parts.push({ dispose: asSeen(box, BROOK_REACH, (x, z) => {
                        const count = nearWater(wq.position, wq.index, lakes, x, z, drawn);
                        // Switch only when the last reach in the cell goes
                        // out of range. Never simplify under visible water.
                        coarse = count === lakes;
                        wm.visible = count > 0;
                        wg.setDrawRange(0, count);
                        if (count > lakes) wg.index!.needsUpdate = true;
                    }) });
                }
                wm.renderOrder = WATER_ORDER; wm.receiveShadow = true; wm.name = `light water ${cell.tx}_${cell.ty}`;
                group.add(wm); parts.push(wg);
            }
            // a tile-like cell for the tiles' own rules (placement.ts, trackMesh.ts)
            const trees: GenTile['trees'] = [];
            for (let t = 0; t < cell.trees.length; t += 3) { const s = cell.trees[t + 2]!; trees.push([cell.trees[t]!, cell.trees[t + 1]!, Math.abs(s), s < -YOUNG ? 'tb' : s < 0 ? 'y' : 'f']); }
            like = { id, tx: cell.tx, ty: cell.ty, areas: [], buildings: [], homes: cell.homes, bounds: { minX: c.x, maxX: c.x + LIGHT, minZ: c.z, maxZ: c.z + LIGHT }, terrain: [{ step: LIGHT_STEP, n, origin: [c.x, c.z], heights: [...cell.heights] }], trees } as unknown as GenTile;
        },
        () => {
            const grass = go() && like && meadow(like, cell.meadow);
            if (grass) { group.add(grass.object); parts.push(grass); }
            const flowers = go() && like && cell.lawn.length && lawn(like, cell.lawn);
            if (flowers) { group.add(flowers.object); parts.push(flowers); }
        },
        () => {
            // the forest's trees
            if (!go() || !like || (!like.trees.length && !cell.under.length)) return;
            const placed = placeTrees(like);
            const woods = buildTrees(like, placed);
            if (woods) { group.add(woods.object); parts.push(woods); }
            for (const some of [litter(like, placed), drifts(like, placed)]) if (some) { group.add(some.object); parts.push(some); }
            if (made.bed) for (const g of cell.under) {
                const y = made.bed(g.x, g.z);
                if (y != null) g.y = y;
            }
            const under = undergrowth(like, cell.under);
            if (under) { group.add(under.object); parts.push(under); }
            if (solid && placed.length) { const t = trunkTrimesh(trunkColliders(placed)); solidOf(t.vertices, t.indices); }
            const logs = solid ? logColliders(cell.under, (x, z) => cellHeight(cell, x, z)) : null;
            if (logs?.length) { const t = trunkTrimesh(logs); solidOf(t.vertices, t.indices); }
        },
        () => {
            // the line as the tiles draw their tracks (rail/trackMesh.ts): ballast, sleepers, rails, masts and wires
            if (!go() || !like) return;
            const railway = buildRailTile(like, line);
            if (railway) { group.add(railway.object); parts.push(railway); }
            if (railway?.collider) solidOf(railway.collider.vertices, Uint32Array.from(railway.collider.indices));
        },
    ]);
    if (!go()) { made.dispose(); return null; }
    made.ground = like;
    // its sites' buildings, standing on their pads, and what is solid of them: once their modules have come, a slot
    // each, and only while the cell is still there (dispose() may come first: then nothing is made)
    void sitesComing.then((sites) => inSlots(sites.map(({ name, site, mod }) => () => {
        if (gone) return;
        try {
            const at = (x: number, z: number) => cellHeight(cell, x, z);
            const b = mod.build({ site, y: at(site.where[0], site.where[1]), heightAt: at });
            b.object.name = `site ${name}`;
            group.add(b.object); parts.push(b);
            if (b.collider) solidOf(b.collider.vertices, b.collider.indices);
        } catch (e) { console.error(`site ${name}:`, e); }
    }))).catch((e: unknown) => console.error(`light ${id} sites:`, e));
    return made;
}

/** `?light=off` leaves the light ground out (the far blocks show there as before): `pnpm perf --off light`. */
const OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('light') === 'off';

export const LightGround = component((ctx) => {
    if (OFF) return () => null;
    const three = useThree();
    const rapier = useRapier();
    // a cell's colliders (as the tiles': one trimesh each for the ground, the trunks and the bed)
    const solid: Solid | null = rapier.world && rapier.rapier ? {
        create: (v, i) => solidMesh(rapier.world!, rapier.rapier!, { vertices: v, indices: i }),
        remove: (h) => dropCollider(rapier.world, h),
    } : null;
    const root = new Group();
    root.name = 'light ground';
    // every cell's roads in one mesh (roadBatch.ts)
    const roads = new RoadBatch();
    root.add(roads.mesh, roads.decks, roads.crosses);
    // every cell's houses in one mesh (houseBatch.ts)
    const houses = new HouseBatch();
    root.add(houses.mesh);
    const made = new Map<string, Made>(), coming = new Set<string>(), cancelled = new Set<string>();
    let far: Set<string> | null = null, version = '', gone = false, acc = 1;
    void blockIndex(`${import.meta.env.BASE_URL}far/index.json`, () => gone).then((i) => {
        if (i) { far = light.far = new Set(i.blocks); version = i.hash ?? ''; light.farVersion = version || '0'; }
    });
    const look = new Vector3();

    // cells that failed: how many times, and not to be asked for again before `until` (performance.now())
    const failed = new Map<string, { n: number; until: number }>();
    const drop = (id: string) => {
        if (coming.has(id)) { cancelled.add(id); return; }
        const m = made.get(id);
        if (!m) return;
        root.remove(m.group); m.dispose(); made.delete(id); roads.delete(id); houses.delete(id);
        unregisterTerrain(id); setLake(id, null); lightLanding.delete(id); pastures.delete(id);
        light.shown.delete(id); light.version++;
    };
    // a cell waiting for the data of a tile beside it (to meet its edge): since when (performance.now())
    const waitSince = new Map<string, number>();
    const edgesOf = (tx: number, ty: number) => tileEdges(tx, ty, (x, y) => tileData.get(tileId(x, y))?.terrain[0]);
    /** The sides of (tx, ty) where a tile is listed (hasTile true): those it should meet. */
    const listed = (tx: number, ty: number) => `${hasTile(tileId(tx, ty + 1)) ? 'n' : '-'}${hasTile(tileId(tx, ty - 1)) ? 's' : '-'}${hasTile(tileId(tx - 1, ty)) ? 'w' : '-'}${hasTile(tileId(tx + 1, ty)) ? 'e' : '-'}`;

    /** Makes cell `id` (again, when `replace`: the one shown stays until the new one is drawn). */
    const make = (id: string, line: RailData, edges: Edges, replace: boolean) => {
        const { tx, ty } = parseTileId(id), c = cellCorner(tx, ty);
        const bx = Math.floor((c.x + 1) / 5000), by = Math.floor(-(c.z + 1) / 5000);
        coming.add(id);
        // the tiles' painted colours along the same edges, which the cell's colours blend into (tileColour.ts)
        const colours = tileEdgeColours(tx, ty, (x, y) => tileData.get(tileId(x, y)));
        makeLight({ url: new URL(`${import.meta.env.BASE_URL}far/f${bx}_${by}.bin?v=${version}`, location.href).href, tx, ty, rails: railsNear(line.edges, tx, ty), edges, colours, litest: LITEST, winter: stakesOut(environment.date) })
            .then((cell) => draw({ ...cell, key: edgeKey(edges), sig: edgeSigs(edges) }, line, () => !gone && !cancelled.has(id), solid))
            .then((m) => {
                if (!m) return;
                failed.delete(id); waitSince.delete(id);
                const old = made.get(id);
                if (old) { root.remove(old.group); old.dispose(); }
                else if (replace) { m.dispose(); return; }     // let go meanwhile
                made.set(id, m); root.add(m.group); roads.set(id, m.roads); houses.set(id, m.houses?.mesh ?? null);
                if (m.ground) registerTerrain(m.ground, LITEST ? null : m.bed);
                setLake(id, m.water, m.lake);
                lightLanding.set(id, landingOf(tx, ty, m.lake, railsNear(line.edges, tx, ty, 0)));
                if (m.pastures?.length) pastures.set(id, m.pastures); else pastures.delete(id);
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
        // graded to the line's rails, so every client makes the same ground: not before the line is here
        // nothing to make or to make again: nothing fetched (a player in Älmhult never downloads the line)
        if (!plan.load.length && !made.size) return;
        const line = lineGraph.data;
        light.waitingForLine = !line;
        if (!line) { loadLine(); return; }
        const now = performance.now();
        for (const id of plan.load) {
            if (cancelled.delete(id)) continue;
            const { tx, ty } = parseTileId(id), edges = edgesOf(tx, ty);
            // a tile beside it whose data isn't here yet: wait for it a while (it is in the same radius), then
            // make the cell with its own ground there and again when the tile comes (below)
            if (edgeKey(edges) !== listed(tx, ty)) {
                if (!waitSince.has(id)) waitSince.set(id, now);
                if (now - waitSince.get(id)! < TILE_WAIT * 1000) continue;
            }
            make(id, line, edges, false);
        }
        // a cell made before a tile beside it came: made again, meeting it
        for (const [id, m] of made) {
            if (coming.has(id)) continue;
            const { tx, ty } = parseTileId(id), edges = edgesOf(tx, ty), k = edgeKey(edges);
            if (remakeDue(k, m.key, failed.get(id)?.until, now, edgeSigs(edges), m.sig)) make(id, line, edges, true);
        }
    };

    useTimedFrame('mark', (_, dt) => {
        tickWater();
        roads.update();
        houses.update();
        acc += dt;
        if (acc > 0.25) { acc = 0; update(); }
    });

    ctx.onUnmounted(() => {
        gone = true;
        for (const [id, m] of made) { root.remove(m.group); m.dispose(); unregisterTerrain(id); setLake(id, null); lightLanding.delete(id); pastures.delete(id); }
        made.clear(); roads.dispose(); houses.dispose(); light.shown.clear(); light.version++;
    });
    return () => <primitive object={root} />;
});
