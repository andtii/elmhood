// What a frame draws, by what draws it: for tools/scripts/perf.ts, through `__elmhood.perf()`
// (probe.ts, only with ?probe=1). Counts every draw call three makes (the shadow map's too) while
// on; off, it costs nothing.
import type { BufferAttribute, BufferGeometry, Camera, Material, Object3D, Scene, WebGLRenderer } from 'three';
import { labelOf, pieceOf } from './meter/labels.ts';
import { PAIRS } from './meter/pairs.ts';
import { labelled, PARTS, piece, price, type Part, type Prices } from './meter/parts.ts';

type Row = { draws: number; tris: number; shadowDraws: number; shadowTris: number };
export type PerfReport = {
    frames: number;
    /** per frame, by label */
    rows: Record<string, Row>;
    programs: number; textures: number; geometries: number;
    /** MB of vertex data and of textures' first levels held by what is in the scene */
    geometryMB: number; textureMB: number;
    /** MB of the vertex data that the page keeps a copy of */
    keptMB: number;
    objects: number; materials: number;
    /** vertex data (MB) by label */
    memory: Record<string, number>;
};

/** A texture's size: a painted picture's canvas is let go of (canvasPicture in town-kit). */
const sizeOf = (t: { image?: { width?: number; height?: number }; userData: { size?: [number, number] } }): [number, number] => t.userData.size ?? [t.image?.width ?? 0, t.image?.height ?? 0];

/** The bytes of a geometry's vertices on the graphics card. */
function bytes(g: BufferGeometry): number {
    let n = 0;
    for (const a of [g.index, ...Object.values(g.attributes)] as (BufferAttribute | null)[]) if (a) n += a.count * a.itemSize * a.array.BYTES_PER_ELEMENT;
    return n;
}

/** The bytes of them in the page. */
function kept(g: BufferGeometry): number {
    let n = 0;
    for (const a of [g.index, ...Object.values(g.attributes)] as (BufferAttribute | null)[]) n += a?.array.byteLength ?? 0;
    return n;
}

export function makePerf(gl: WebGLRenderer, scene: Scene, camera: () => Camera) {
    const direct = gl.renderBufferDirect;
    const labels = new WeakMap<Object3D, string>();
    let rows: Record<string, Row> = {}, frame0 = 0;
    const label = (o: Object3D) => { let l = labels.get(o); if (l === undefined) labels.set(o, l = labelOf(o)); return l; };
    return {
        /** What a frame costs the graphics card, and how much less without each part (meter/parts.ts). */
        prices(labels: string[], rounds: number, pieces: string[] = [], pairsOnly = false): Promise<Prices> {
            return price({ gl, scene, camera: camera() }, pairsOnly ? PAIRS : [...PARTS, ...PAIRS, ...labels.map(labelled), ...pieces.map(piece)], { rounds });
        },
        /** What a change of the picture saves: `parts` are made in the page by whoever asks (to price a shader against another). */
        price: (parts: Part[], rounds: number): Promise<Prices> => price({ gl, scene, camera: camera() }, parts, { rounds }),
        /** What the picture now draws of hand-made content, by piece (labels.ts), most first: [piece, triangles, draws]. */
        drawnPieces(): [string, number, number][] {
            const by = new Map<string, [string, number, number]>(), auto = gl.shadowMap.autoUpdate;
            gl.shadowMap.autoUpdate = false;
            (gl as { renderBufferDirect: unknown }).renderBufferDirect = function (camera: Camera, sc: Scene | null, geo: BufferGeometry, mat: Material, o: Object3D, group: unknown) {
                const before = gl.info.render.triangles;
                direct.call(gl, camera, sc as Scene, geo, mat, o, group as never);
                if (sc === null || label(o) !== 'hand-made') return;
                const name = pieceOf(o), r = by.get(name) ?? [name, 0, 0];
                r[1] += gl.info.render.triangles - before; r[2]++;
                by.set(name, r);
            };
            try { gl.render(scene, camera()); } finally { gl.renderBufferDirect = direct; gl.shadowMap.autoUpdate = auto; }
            return [...by.values()].sort((a, b) => b[1] - a[1]);
        },
        /** The hand-made meshes, largest first: [their names from the tile down, triangles]. */
        handMade(): [string, number][] {
            const out: [string, number][] = [];
            scene.traverse((o) => {
                const g = (o as { geometry?: BufferGeometry }).geometry;
                if (!g || label(o) !== 'hand-made') return;
                let path = '';
                for (let q: Object3D | null = o; q; q = q.parent) if (q.name) path = `${q.name}/${path}`;
                out.push([path, (g.index ?? g.attributes.position).count / 3]);
            });
            return out.sort((a, b) => b[1] - a[1]);
        },
        /** The textures, by what they are on and their size: [what, MB (without mipmaps), how many], most first. */
        textures(): [string, number, number][] {
            const seen = new Set<unknown>(), by = new Map<string, [string, number, number]>();
            scene.traverse((o) => {
                const m = (o as { material?: Material | Material[] }).material;
                for (const x of Array.isArray(m) ? m : m ? [m] : []) for (const v of Object.values(x)) {
                    const t = v as { isTexture?: boolean; image?: { width?: number; height?: number }; userData: { size?: [number, number] } } | null;
                    if (!t?.isTexture || seen.has(t)) continue;
                    seen.add(t);
                    const [w, h] = sizeOf(t), what = `${label(o)} / ${o.name} ${w}x${h}`, r = by.get(what) ?? [what, 0, 0];
                    r[1] += w * h * 4 / 1e6; r[2]++;
                    by.set(what, r);
                }
            });
            return [...by.values()].sort((a, b) => b[1] - a[1]);
        },
        wide() {
            const sum = [0, 0, 0, 0, 0, 0, 0];
            scene.traverse((o) => { const g = (o as { geometry?: BufferGeometry }).geometry, w = g?.userData.wide as number[] | undefined; if (g && w && label(o) === 'hand-made') { w.forEach((v, i) => { sum[i] += v / 3; }); sum[6] += g.index!.count / 3; } });
            return sum;
        },
        start() {
            rows = {}; frame0 = gl.info.render.frame;
            (gl as { renderBufferDirect: unknown }).renderBufferDirect = function (camera: Camera, sc: Scene | null, geo: BufferGeometry, mat: Material, o: Object3D, group: unknown) {
                const before = gl.info.render.triangles, calls = gl.info.render.calls;
                direct.call(gl, camera, sc as Scene, geo, mat, o, group as never);
                const r = rows[label(o)] ??= { draws: 0, tris: 0, shadowDraws: 0, shadowTris: 0 };
                const d = gl.info.render.calls - calls, t = gl.info.render.triangles - before;
                // the shadow map draws with a light's camera and no scene
                if (sc === null) { r.shadowDraws += d; r.shadowTris += t; } else { r.draws += d; r.tris += t; }
            };
        },
        stop(): PerfReport {
            gl.renderBufferDirect = direct;
            const frames = Math.max(1, gl.info.render.frame - frame0);
            for (const r of Object.values(rows)) { r.draws /= frames; r.tris /= frames; r.shadowDraws /= frames; r.shadowTris /= frames; }
            const geos = new Set<BufferGeometry>(), mats = new Set<Material>(), texs = new Set<unknown>(), memory: Record<string, number> = {};
            let objects = 0, gm = 0, km = 0, tm = 0;
            scene.traverse((o) => {
                objects++;
                const m = o as Object3D & { geometry?: BufferGeometry; material?: Material | Material[]; instanceMatrix?: { array: { byteLength: number } } };
                if (m.geometry && !geos.has(m.geometry)) { geos.add(m.geometry); const b = bytes(m.geometry) / 1e6; gm += b; km += kept(m.geometry) / 1e6; memory[label(o)] = (memory[label(o)] ?? 0) + b; }
                for (const x of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) {
                    mats.add(x);
                    for (const v of Object.values(x)) {
                        const t = v as { isTexture?: boolean; image?: { width?: number; height?: number }; userData: { size?: [number, number] } } | null;
                        if (t?.isTexture && !texs.has(t)) { texs.add(t); const [w, h] = sizeOf(t); tm += w * h * 4 / 1e6; }
                    }
                }
            });
            return { frames, rows, programs: gl.info.programs?.length ?? 0, textures: gl.info.memory.textures, geometries: gl.info.memory.geometries, geometryMB: gm, keptMB: km, textureMB: tm, objects, materials: mats.size, memory };
        },
    };
}
