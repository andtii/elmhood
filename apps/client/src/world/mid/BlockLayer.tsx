// A layer of blocks seen from afar (format.ts): the mid layer (1 km blocks made at build time from
// the tiles, tools/scripts/midblocks.ts) and the far layer (5 km blocks of the region round the
// town, made by the pipeline from OpenStreetMap, tools/pipeline/src/build-far.ts). Two draw calls
// a block (the ground with its picture; the canopy and the buildings), no colliders, no shadows.
// Where something nearer is shown (a full tile under a mid block; a mid block or a tile under a far
// one) that part of the block is left out in the shader (a bit per 250 m tile of a far block), so
// the two never meet. Blocks come and go
// by the same plan as the tiles (stream/plan.ts), and only while nothing nearer is on its way and
// the player has ground underfoot, so the first load is as quick as before.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshLambertMaterial, Texture, Vector3, LinearFilter, SRGBColorSpace, type Material } from 'three';
import { useTimedFrame } from '../../meter/timing.ts';
import { farLight, farWater, seasonLook } from '../../sky/materials.ts';
import { me } from '../../state.ts';
import { heightAt } from '../terrain.ts';
import { planLevel, type Cell, type Level } from '../stream/plan.ts';
import { blockIndex } from './blockIndex.ts';
import { inSlots } from '../slots.ts';
import { letGo } from '../letGo.ts';
import { drawInView } from '../inView.ts';
import { onRedraw } from '../redraw.ts';
import { atOnce } from '../shadersAhead.ts';
import { LEAF_ROOM, type MidMesh, type MidOptions } from './mesh.ts';
import { makeMid } from './midWorker.ts';

export type BlockLayerSpec = {
    /** its name: the folder its blocks are served from, `?<name>=off`, and its meshes' names */
    name: string;
    /** a block's id starts with this letter */
    letter: string;
    level: Level;
    /** what the performance overlay calls it */
    label: string;
    /** how its blocks are meshed (mesh.ts) */
    mesh: MidOptions;
    /** which edges of block (bx, by)'s sub-cells get a wall (mesh.ts `walls`) */
    walls?: (bx: number, by: number) => Uint8Array | null;
    /** which of block (bx, by)'s sub-cells something nearer draws now: bit k of the mask is
     *  `out[k >> 5] >> (k & 31)`; all clear when it comes */
    hidden(bx: number, by: number, out: Int32Array): void;
    /** whether something nearer is still on its way (then no block is started) */
    waiting(): boolean;
    /** changes whenever what `hidden` says may change (then the masks are worked out again) */
    nearer(): number;
};

/** What a layer shows and has on its way, for the layers beyond it. */
export type BlockState = { shown: Map<string, number>; coming: Set<string>; version: number };

/** Room for a bit per sub-cell: up to 32 x 13 = 416 (20 x 20 for a far block's tiles). */
export const HIDE_WORDS = 13;

type Made = { group: Group; hide: { value: Int32Array }; dispose(): void; bx: number; by: number };

export const blockId = (letter: string, bx: number, by: number) => `${letter}${bx}_${by}`;
export function parseBlockId(id: string) {
    const m = /^[a-z](-?\d+)_(-?\d+)$/.exec(id);
    if (!m) throw new Error(`not a block id: ${id}`);
    return { bx: Number(m[1]), by: Number(m[2]) };
}

/** So wide is a tree seen from above (m). */
const CROWN = 5.5;
/** A wood's colour through the year: uSeason is how many trees have their leaves, how far they have turned, how fresh they are. */
const WOODS = `#include <color_vertex>
    {
        float leafy = fract(cell) * ${(1 / LEAF_ROOM).toFixed(2)};
        float l = dot(vColor.rgb, vec3(0.3, 0.59, 0.11));
        vec3 c = mix(vColor.rgb, l * vec3(4.0, 2.5, 0.45), uSeason.y * 0.9);
        c *= mix(vec3(1.0), vec3(1.12, 1.16, 0.75), uSeason.z * (1.0 - uSeason.y));
        c = mix(l * vec3(0.85, 0.7, 0.62), c, uSeason.x);
        vColor.rgb = mix(vColor.rgb, c, leafy);
        vWood = vec3(position.xz / ${CROWN.toFixed(1)}, step(0.01, leafy));
    }`;
/** A wood from the air is its trees, light crowns and dark between them, as near by, and together the same colour as before: gone where they are
 *  narrower than a pixel or two, and so from the ground. */
const TREES = `#include <color_fragment>
    vec2 woodW = fwidth(vWood.xy);   // (outside the if: Direct3D wants it so)
    if (vWood.z > 0.5) {
        wxSnow = 0.5;   // (on the crowns, not between them)
        // (on its top, not down its sides)
        float near = (1.0 - smoothstep(0.3, 0.8, max(woodW.x, woodW.y))) * smoothstep(0.55, 0.85, dot(normalize(vNormal), (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
        if (near > 0.0) {
            // the nearest crown of the four squares round, each with its own anywhere in it: no rows
            vec2 from = floor(vWood.xy - 0.5), h = vec2(0.5);
            float far = 9.0;
            for (int k = 0; k < 4; k++) {
                vec2 at = from + vec2(k & 1, k >> 1);
                vec3 p = fract(at.xyx * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33);
                vec2 r = fract((p.xx + p.yz) * p.zy);
                float d = length(vWood.xy - at - 0.1 - 0.8 * r);
                if (d < far) { far = d; h = r; }
            }
            float crown = 1.0 - smoothstep(0.3, 0.62, far);
            wxSnow = mix(wxSnow, mix(0.4, 0.55 + 0.35 * h.x, crown), near);
            diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.78, 0.6, 0.62), mix(vec3(0.95, 1.4, 1.5), vec3(1.9, 1.75, 0.9), step(0.72, h.x)) * (0.85 + 0.3 * h.y), crown), near);
        }
    }`;

/** Leaves out the vertices of the sub-cells in `uHide` (a bit per sub-cell, `cell` per vertex), and lights what is left by the sky too.
 *  Ground: its water (the one thing bluer than it is green) has the sky low down in it too, the less the steeper one looks down on it, as the
 *  near water mirrors it (from the air the two met in a hard edge), and no snow lies on it.
 *  Solids: what of a wood sheds its leaves (mesh.ts `leafyCell`) turns yellow and stands bare as the trees near by do (nature/materials.ts), worked out per vertex. */
function hiding(mat: Material, hide: { value: Int32Array }, woods: boolean) {
    mat.onBeforeCompile = (s) => {
        s.uniforms.uHide = hide;
        s.uniforms.uFarLight = farLight;
        if (woods) {
            s.uniforms.uSeason = seasonLook;
            s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uSeason;\nvarying vec3 vWood;').replace('#include <color_vertex>', WOODS);
        }
        s.vertexShader = s.vertexShader
            .replace('#include <common>', `#include <common>\nattribute float cell;\nuniform int uHide[${HIDE_WORDS}];`)
            .replace('#include <project_vertex>', '#include <project_vertex>\n{ int c = int(cell + 0.5); if (((uHide[c >> 5] >> (c & 31)) & 1) == 1) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } }');
        s.fragmentShader = s.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform vec3 uFarLight;')
            .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse += diffuseColor.rgb * uFarLight;');
        if (woods) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWood;').replace('#include <color_fragment>', TREES);
        else {
            s.uniforms.uFarWater = farWater;
            s.fragmentShader = s.fragmentShader
                .replace('uniform vec3 uFarLight;', 'uniform vec3 uFarLight, uFarWater;')
                .replace('#include <color_fragment>', `#include <color_fragment>
                float water = smoothstep(0.01, 0.045, diffuseColor.b - diffuseColor.g);
                wxSnow = 1.0 - water;`)
                .replace('reflectedLight.indirectDiffuse += diffuseColor.rgb * uFarLight;', `float along = exp2(-9.28 * max(0.0, dot(normalize(vViewPosition), (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz) - 0.03));
                reflectedLight.indirectDiffuse += diffuseColor.rgb * uFarLight * (1.0 - 0.7 * water * (1.0 - along)) + uFarWater * water * along;`);
        }
    };
    mat.customProgramCacheKey = () => `block-hide-5${woods}`;
}

const NONE = new Float32Array(0), NO_INDEX = new Uint32Array(0);
/** Its geometry, which has the numbers from now on: `m` lets go of them, as whatever keeps `m` (a block's dispose) would keep them all. */
function geometryOf(m: MidMesh): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(m.pos, 3));
    g.setAttribute('normal', new BufferAttribute(m.normal, 3));
    g.setAttribute('cell', new BufferAttribute(m.cell, 1));
    if (m.uv) g.setAttribute('uv', new BufferAttribute(m.uv, 2));
    if (m.col) g.setAttribute('color', new BufferAttribute(m.col, 3));
    g.setIndex(new BufferAttribute(m.index, 1));
    g.computeBoundingSphere();
    g.userData.parts = m.parts;
    m.pos = m.normal = m.cell = NONE; m.index = NO_INDEX;
    if (m.uv) m.uv = NONE;
    if (m.col) m.col = NONE;
    return g;
}

/** A layer component for `spec`, and the state it shares with the layers beyond it. */
export function blockLayer(spec: BlockLayerSpec) {
    const state: BlockState = { shown: new Map(), coming: new Set(), version: 0 };
    const off = typeof location !== 'undefined' && new URLSearchParams(location.search).get(spec.name) === 'off';
    const base = `${import.meta.env.BASE_URL}${spec.name}/`;

    const Layer = component((ctx) => {
        const three = useThree(), root = new Group();
        let stood = false;
        root.name = spec.name;
        const made = new Map<string, Made>(), coming = state.coming, cancelled = new Set<string>();
        let blocks: Set<string> | null = null, version = '', gone = false, acc = 1, seen = NaN;
        const look = new Vector3();

        if (!off) void blockIndex(`${base}index.json`, () => gone).then((i) => { if (i) { blocks = new Set(i.blocks); version = i.hash ?? ''; } });

        const drop = (id: string) => {
            const m = made.get(id);
            if (!m) { if (coming.has(id)) cancelled.add(id); return; }
            root.remove(m.group); m.dispose(); made.delete(id); state.shown.delete(id); state.version++;
        };

        const come = async (id: string) => {
            coming.add(id);
            try {
                const at = parseBlockId(id), mesh = spec.walls ? { ...spec.mesh, walls: spec.walls(at.bx, at.by) } : spec.mesh;
                const w = await makeMid({ url: new URL(`${base}${id}.bin?v=${version}`, location.href).href, mesh });
                if (gone || cancelled.has(id)) { w.picture?.close(); return; }
                await inSlots([() => {
                    const hide = { value: new Int32Array(HIDE_WORDS) };
                    spec.hidden(w.bx, w.by, hide.value);
                    const tex = w.picture ? new Texture(w.picture) : null;
                    if (tex) { tex.flipY = false; tex.colorSpace = SRGBColorSpace; tex.minFilter = LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true; }
                    const gm = atOnce(new MeshLambertMaterial({ map: tex, color: tex ? 0xffffff : 0x7f9355 }));
                    const sm = new MeshLambertMaterial({ vertexColors: true });
                    hiding(gm, hide, false); hiding(sm, hide, true);
                    const gg = geometryOf(w.ground), sg = geometryOf(w.solids);
                    const group = new Group();
                    group.name = `${spec.name} ${id}`;
                    group.position.set(w.bx * w.size, 0, -(w.by + 1) * w.size);
                    const ground = new Mesh(gg, gm), solids = new Mesh(sg, sm);
                    ground.name = `${spec.name}: ground`; solids.name = `${spec.name}: solids`;
                    drawInView(ground); drawInView(solids);
                    group.add(ground, solids);
                    group.updateMatrixWorld(true);
                    root.add(group);
                    letGo(group);   // once on the graphics card, the page needn't keep the vertices
                    made.set(id, { group, hide, bx: w.bx, by: w.by, dispose() { gg.dispose(); sg.dispose(); gm.dispose(); sm.dispose(); tex?.dispose(); w.picture?.close(); } });
                    state.shown.set(id, w.cells); state.version++;
                }]);
            } catch (e) {
                console.warn(`${spec.name} ${id}:`, e);
            } finally {
                coming.delete(id); cancelled.delete(id);
            }
        };

        const update = () => {
            // the player's ground first; after that, also where there is none (between the towns, on a train)
            if (!blocks) return;
            if (!stood && heightAt(me.position.x, me.position.z) == null) return;
            stood = true;
            if (three.camera) three.camera.getWorldDirection(look); else look.set(0, 0, -1);
            const fl = Math.hypot(look.x, look.z) || 1;
            const held = new Map<string, Cell>();
            for (const id of [...made.keys(), ...coming]) if (!cancelled.has(id)) { const { bx, by } = parseBlockId(id); held.set(id, { cx: bx, cy: by }); }
            const have = blocks;
            const plan = planLevel(spec.level, { x: me.position.x, z: me.position.z, vx: me.velocity.x, vz: me.velocity.z, fx: look.x / fl, fz: look.z / fl },
                held, (c) => blockId(spec.letter, c.cx, c.cy), (id) => have.has(id));
            for (const id of plan.drop) drop(id);
            // after what is nearer: none started while some of it is still on its way
            if (spec.waiting()) return;
            for (const id of plan.load) { if (cancelled.delete(id)) continue; void come(id); }
        };

        useTimedFrame(spec.label, (_, dt) => {
            if (off) return;
            acc += dt;
            if (acc > 0.25) { acc = 0; update(); }
            // the masks again only when what is nearer has changed (a tile, a mid block came or went)
            const now = spec.nearer();
            if (now !== seen) { seen = now; for (const m of made.values()) { m.hide.value.fill(0); spec.hidden(m.bx, m.by, m.hide.value); } }
        });

        // the graphics card has lost everything (redraw.ts): make them again as the plan asks
        const stopRedraw = onRedraw(async () => { for (const id of [...made.keys()]) drop(id); });
        ctx.onUnmounted(() => { gone = true; stopRedraw(); for (const id of [...made.keys()]) drop(id); });
        return () => <primitive object={root} />;
    });
    return { Layer, state };
}
