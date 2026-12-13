// The mid layer: the town from where the full tiles end out into the haze, as 1 km blocks
// (format.ts) made at build time from the tiles (tools/scripts/midblocks.ts). Two draw calls a
// block (the ground with its picture; the canopy and the buildings), no colliders, no shadows.
// Where a full tile is shown its part of a block is left out in the shader, so the two never meet.
// Blocks come and go by the same plan as the tiles (stream/plan.ts), and only while no full tile is
// on its way and the player has ground underfoot, so the first load is as quick as before. `?mid=off` leaves it out.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshLambertMaterial, Texture, Vector3, LinearFilter, SRGBColorSpace, type Material } from 'three';
import { tileId } from '@elmhood/protocol';
import { tiles, useTimedFrame } from '../../meter/timing.ts';
import { me } from '../../state.ts';
import { PHONE, TOUCH } from '../../device.ts';
import { heightAt } from '../terrain.ts';
import { tileData } from '../tileIndex.ts';
import { planLevel, type Cell, type Level } from '../stream/plan.ts';
import { inSlots } from '../slots.ts';
import { letGo } from '../letGo.ts';
import { onRedraw } from '../redraw.ts';
import { midCorner, midId, parseMidId, MID } from './format.ts';
import type { MidMesh } from './mesh.ts';
import { makeMid } from './midWorker.ts';

const OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('mid') === 'off';
const BASE = `${import.meta.env.BASE_URL}mid/`;

/** Out to where the fog closes (sky/light.ts: 900 m on a clear day). */
export const MID_LEVEL: Level = PHONE
    ? { size: MID, load: 700, unload: 1100, cap: 9, perPlan: 1, ahead: 4 }
    : TOUCH ? { size: MID, load: 800, unload: 1200, cap: 12, perPlan: 1, ahead: 4 }
        : { size: MID, load: 900, unload: 1400, cap: 16, perPlan: 1, ahead: 4 };

type Made = { group: Group; hide: { value: number }; dispose(): void; bx: number; by: number };

/** Leaves out the vertices of the sub-tiles in `uHide` (a bit per sub-tile, `cell` per vertex). */
function hiding(mat: Material, hide: { value: number }) {
    mat.onBeforeCompile = (s) => {
        s.uniforms.uHide = hide;
        s.vertexShader = s.vertexShader
            .replace('#include <common>', '#include <common>\nattribute float cell;\nuniform int uHide;')
            .replace('#include <project_vertex>', '#include <project_vertex>\nif (((uHide >> int(cell + 0.5)) & 1) == 1) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }');
    };
    mat.customProgramCacheKey = () => 'mid-hide';
}

function geometryOf(m: MidMesh): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(m.pos, 3));
    g.setAttribute('cell', new BufferAttribute(m.cell, 1));
    if (m.uv) g.setAttribute('uv', new BufferAttribute(m.uv, 2));
    if (m.col) g.setAttribute('color', new BufferAttribute(m.col, 3));
    g.setIndex(new BufferAttribute(m.index, 1));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
}

/** Which of a block's 16 sub-tiles a full tile draws now. */
function shownMask(bx: number, by: number) {
    let mask = 0;
    for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) if (tileData.has(tileId(bx * 4 + col, by * 4 + 3 - row))) mask |= 1 << (row * 4 + col);
    return mask;
}

export const MidLayer = component((ctx) => {
    const three = useThree(), root = new Group();
    root.name = 'mid';
    const made = new Map<string, Made>(), coming = new Set<string>(), cancelled = new Set<string>();
    let blocks: Set<string> | null = null, version = '', gone = false, acc = 1;
    const look = new Vector3();

    if (!OFF) fetch(`${BASE}index.json`, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : { blocks: [] })).then((i: { blocks: string[]; hash?: string }) => { blocks = new Set(i.blocks); version = i.hash ?? ''; })
        .catch(() => { blocks = new Set(); });

    const drop = (id: string) => {
        const m = made.get(id);
        if (!m) { if (coming.has(id)) cancelled.add(id); return; }
        root.remove(m.group); m.dispose(); made.delete(id);
    };

    const come = async (id: string) => {
        coming.add(id);
        try {
            const w = await makeMid({ url: new URL(`${BASE}${id}.bin?v=${version}`, location.href).href, stride: TOUCH ? 2 : 1 });
            if (gone || cancelled.has(id)) { w.picture?.close(); return; }
            await inSlots([() => {
                const c = midCorner(w.bx, w.by), hide = { value: shownMask(w.bx, w.by) };
                const tex = w.picture ? new Texture(w.picture) : null;
                if (tex) { tex.flipY = false; tex.colorSpace = SRGBColorSpace; tex.minFilter = LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true; }
                const gm = new MeshLambertMaterial({ map: tex, color: tex ? 0xffffff : 0x7f9355 });
                const sm = new MeshLambertMaterial({ vertexColors: true });
                hiding(gm, hide); hiding(sm, hide);
                const gg = geometryOf(w.ground), sg = geometryOf(w.solids);
                const group = new Group();
                group.name = `mid ${id}`;
                group.position.set(c.x, 0, c.z);
                const ground = new Mesh(gg, gm), solids = new Mesh(sg, sm);
                ground.name = 'mid: ground'; solids.name = 'mid: solids';
                group.add(ground, solids);
                group.updateMatrixWorld(true);
                root.add(group);
                letGo(group);   // once on the graphics card, the page needn't keep the vertices
                made.set(id, { group, hide, bx: w.bx, by: w.by, dispose() { gg.dispose(); sg.dispose(); gm.dispose(); sm.dispose(); tex?.dispose(); w.picture?.close(); } });
            }]);
        } catch (e) {
            console.warn(`mid ${id}:`, e);
        } finally {
            coming.delete(id); cancelled.delete(id);
        }
    };

    const update = () => {
        if (!blocks || heightAt(me.position.x, me.position.z) == null) return;
        if (three.camera) three.camera.getWorldDirection(look); else look.set(0, 0, -1);
        const fl = Math.hypot(look.x, look.z) || 1;
        const held = new Map<string, Cell>();
        for (const id of [...made.keys(), ...coming]) if (!cancelled.has(id)) { const { bx, by } = parseMidId(id); held.set(id, { cx: bx, cy: by }); }
        const have = blocks;
        const plan = planLevel(MID_LEVEL, { x: me.position.x, z: me.position.z, vx: me.velocity.x, vz: me.velocity.z, fx: look.x / fl, fz: look.z / fl },
            held, (c) => midId(c.cx, c.cy), (id) => have.has(id));
        for (const id of plan.drop) drop(id);
        // after the full tiles: none started while one is still on its way
        if (tiles.coming > 0) return;
        for (const id of plan.load) { if (cancelled.delete(id)) continue; void come(id); }
    };

    useTimedFrame('mellanavstånd', (_, dt) => {
        if (OFF) return;
        acc += dt;
        if (acc > 0.25) { acc = 0; update(); }
        for (const m of made.values()) m.hide.value = shownMask(m.bx, m.by);
    });

    // the graphics card has lost everything (redraw.ts): make them again as the plan asks
    const stopRedraw = onRedraw(async () => { for (const id of [...made.keys()]) drop(id); });
    ctx.onUnmounted(() => { gone = true; stopRedraw(); for (const id of [...made.keys()]) drop(id); });
    return () => <primitive object={root} />;
});
