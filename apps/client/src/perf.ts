// What a frame draws, by what draws it: for tools/scripts/perf.ts, through `__elmhood.perf()`
// (probe.ts, only with ?probe=1). Counts every draw call three makes (the shadow map's too) while
// on; off, it costs nothing.
import type { BufferAttribute, BufferGeometry, Camera, Material, Object3D, Scene, WebGLRenderer } from 'three';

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

/** Who draws this: hand-made content as such, anything else by the nearest name above it. */
function labelOf(o: Object3D): string {
    let name = '', top = '', tile = false, generated = false;
    for (let q: Object3D | null = o; q; q = q.parent) {
        if (!name && q.name) name = q.name;
        if (q.name.startsWith('tile ')) generated = true;
        if (q.name.startsWith('tile-')) tile = true;
        if (q.name) top = q.name;
    }
    if (tile && !generated) return 'hand-made';
    if (tile && name.startsWith('tile')) return `tile: ${o.type}`;
    return (tile ? `tile: ${name}` : top && top !== name ? `${top}: ${name}` : name || `(${o.parent?.parent ? 'nested ' : ''}${o.type})`).replace(/[+-]?\d+_[+-]?\d+|\d+/g, '#');
}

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

export function makePerf(gl: WebGLRenderer, scene: Scene) {
    const direct = gl.renderBufferDirect;
    const labels = new WeakMap<Object3D, string>();
    let rows: Record<string, Row> = {}, frame0 = 0;
    const label = (o: Object3D) => { let l = labels.get(o); if (l === undefined) labels.set(o, l = labelOf(o)); return l; };
    const hidden: Object3D[] = [];
    return {
        /** GPU time of a frame (ms, the median of `n`), by a timer query round each; NaN where the browser has none. */
        async gpu(n = 40): Promise<number> {
            const g = gl.getContext() as WebGL2RenderingContext;
            const ext = g.getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number } | null;
            if (!ext) return NaN;
            const out: number[] = [], render = gl.render;
            let busy = false;
            gl.render = (sc, cam) => {
                if (sc !== scene || busy) { render.call(gl, sc, cam); return; }
                const q = g.createQuery()!;
                busy = true;
                g.beginQuery(ext.TIME_ELAPSED_EXT, q);
                render.call(gl, sc, cam);
                g.endQuery(ext.TIME_ELAPSED_EXT);
                const look = () => {
                    if (!g.getQueryParameter(q, g.QUERY_RESULT_AVAILABLE)) { setTimeout(look, 4); return; }
                    out.push(g.getQueryParameter(q, g.QUERY_RESULT) / 1e6);
                    g.deleteQuery(q);
                    busy = false;
                };
                setTimeout(look, 4);
            };
            for (let t = 0; out.length < n && t < 400; t++) await new Promise((r) => setTimeout(r, 25));
            gl.render = render;
            return out.sort((a, b) => a - b)[out.length >> 1] ?? NaN;
        },
        /** Leaves out of the picture what has this label ('' : everything back). */
        hide(want: string) {
            for (const o of hidden.splice(0)) o.layers.enable(0);
            if (want) scene.traverse((o) => { if ((o as { isMesh?: boolean; isPoints?: boolean }).isMesh && label(o) === want && o.layers.isEnabled(0)) { o.layers.disable(0); hidden.push(o); } });
        },
        /** Draws shadows or not. */
        shadows(on: boolean) {
            scene.traverse((o) => { if ((o as { isDirectionalLight?: boolean }).isDirectionalLight) o.castShadow = on; });
        },
        pixels(ratio: number) { gl.setPixelRatio(ratio); const was = gl.getPixelRatio(); return was; },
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
                    const t = v as { isTexture?: boolean; image?: { width?: number; height?: number } } | null;
                    if (!t?.isTexture || seen.has(t)) continue;
                    seen.add(t);
                    const w = t.image?.width ?? 0, h = t.image?.height ?? 0, what = `${label(o)} / ${o.name} ${w}x${h}`, r = by.get(what) ?? [what, 0, 0];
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
        ratio: () => gl.getPixelRatio(),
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
                        const t = v as { isTexture?: boolean; image?: { width?: number; height?: number } } | null;
                        if (t?.isTexture && !texs.has(t)) { texs.add(t); tm += (t.image?.width ?? 0) * (t.image?.height ?? 0) * 4 / 1e6; }
                    }
                }
            });
            return { frames, rows, programs: gl.info.programs?.length ?? 0, textures: gl.info.memory.textures, geometries: gl.info.memory.geometries, geometryMB: gm, keptMB: km, textureMB: tm, objects, materials: mats.size, memory };
        },
    };
}
