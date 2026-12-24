// The performance overlay's numbers: what a frame takes and what it is spent on, measured in the
// running game. Started and stopped by Meter.tsx; while stopped nothing of it runs.
import { deviceLine } from '../device.ts';
import type { Camera, Scene, WebGLRenderer } from 'three';
import { renderView } from '../world/renderView.ts';
import { writePos } from '../share/pos.ts';
import { hud, me } from '../state.ts';
import { stats as physics } from '../physics/loop.ts';
import { cause, Frames, HITCH } from './frames.ts';
import { take, tiles, timing, add } from './timing.ts';
import { waits } from '../world/shadersAhead.ts';
import { runTrial } from './trial.ts';
import type { Stage } from './parts.ts';
import { startLine } from '../start/times.ts';

type Three = { gl: unknown; scene: unknown; camera: unknown; size: { dpr: number; width: number; height: number }; subscribe(cb: () => void, priority?: number): () => void };
export type Hitch = { at: number; ms: number; what: string };

/** ms between the beats that tell whether the main thread is free between frames */
const BEAT = 4;

export const frames = new Frames();
/** The last frame that counts, and averages of them where it says so. */
export const now = {
    draws: 0, tris: 0, programs: 0, geometries: 0, textures: 0,
    /** ms a frame: the main thread's, the graphics card's (NaN: the browser doesn't tell) */
    js: 0, gpu: NaN,
    hitches: 0,
    last: [] as Hitch[],
    /** ms a frame by system, averaged over the last second or two */
    systems: new Map<string, number>(),
    since: 0,
};

let stopIt: (() => void) | null = null;
let gl: WebGLRenderer | null = null;
let stage: (() => Stage) | null = null;
/** What the test (trial.ts) has changed for a while: nothing drawn, no shadow map drawn; `busy`: frames aren't counted. */
const held = { blank: false, flat: false, busy: false };
/** Frames before this (performance.now()) aren't counted: the test's last ones. */
let countFrom = 0;
/** The test: how far it has come while it runs, then what it found. */
export const trial = { at: '', result: '' };

type Ext = { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number };

export function start(three: Three) {
    if (stopIt) return;
    const r = gl = three.gl as WebGLRenderer, scene = three.scene as Scene;
    const g = r.getContext() as WebGL2RenderingContext;
    const ext = g.getExtension('EXT_disjoint_timer_query_webgl2') as Ext | null;
    const spent = new Map<string, number>(), what = new Map<string, string>(), sums = new Map<string, number>();
    let last = -1, begin = 0, sumJs = 0, summed = 0, sumFrom = 0, programs = 0;
    let query: WebGLQuery | null = null;
    // The main thread kept busy outside the frame: work that no system times (an await's
    // continuation, a timer, a message, garbage collection) shows as a beat that came late. A beat
    // every 4 ms while the overlay is on; the frame's own work between two beats is not counted.
    // `blocked` is the longest such gap since the last frame (ms).
    let lastBeat = performance.now(), ownWork = 0, blocked = 0, beatTimer = 0;
    const late = (t: number) => t - lastBeat - ownWork - BEAT;
    const beat = () => {
        const t = performance.now();
        blocked = Math.max(blocked, late(t));
        lastBeat = t; ownWork = 0;
        beatTimer = window.setTimeout(beat, BEAT);
    };
    beatTimer = window.setTimeout(beat, BEAT);

    // before everything else in a frame: what has happened since this moment in the last one
    const frame = () => {
        const t = performance.now();
        take(spent, what);
        // a block that ended just before this frame: its late beat hasn't come yet
        const outside = Math.max(blocked, late(t));
        blocked = 0;
        const ms = t - last, first = last < 0;
        last = begin = t;
        r.info.reset();
        if (first || document.hidden || ms > 5000 || held.busy || t < countFrom) return;
        frames.push(ms);
        if (ms > HITCH) {
            now.hitches++;
            now.last.push({ at: Date.now(), ms, what: cause(ms, spent, now.programs - programs, outside, what) });
            if (now.last.length > 20) now.last.shift();
        }
        programs = now.programs;
        for (const [k, v] of spent) sums.set(k, (sums.get(k) ?? 0) + v);
        summed++;
        if (t - sumFrom < 1000) return;
        now.systems.clear();
        for (const [k, v] of sums) { now.systems.set(k, v / summed); sums.set(k, 0); }
        now.js = sumJs / summed + (now.systems.get('fysik') ?? 0);  // the physics runs before `begin`
        sumJs = summed = 0; sumFrom = t;
    };

    const restore = renderView(r, 'meter', render => (sc, cam) => {
        if (sc !== scene) { render.call(r, sc, cam); return; }
        if (held.blank) return;
        if (held.flat) r.shadowMap.autoUpdate = false;
        if (held.busy) { render.call(r, sc, cam); return; }
        if (query && g.getQueryParameter(query, g.QUERY_RESULT_AVAILABLE)) {
            if (!g.getParameter(ext!.GPU_DISJOINT_EXT)) {
                const ms = g.getQueryParameter(query, g.QUERY_RESULT) / 1e6;
                now.gpu = Number.isNaN(now.gpu) ? ms : now.gpu + (ms - now.gpu) * 0.1;
            }
            g.deleteQuery(query); query = null;
        }
        const t0 = performance.now(), ask = ext && !query;
        if (ask) g.beginQuery(ext.TIME_ELAPSED_EXT, query = g.createQuery()!);
        render.call(r, sc, cam);
        if (ask) g.endQuery(ext.TIME_ELAPSED_EXT);
        const t1 = performance.now();
        add('rita', t1 - t0);
        sumJs += t1 - begin;
        ownWork += t1 - begin;
        const i = r.info;
        now.draws = i.render.calls; now.tris = i.render.triangles;
        now.programs = i.programs?.length ?? 0; now.geometries = i.memory.geometries; now.textures = i.memory.textures;
    });
    stage = () => ({ gl: r, scene, camera: three.camera as Camera });
    r.info.autoReset = false;
    frames.clear();
    now.hitches = 0; now.last.length = 0; now.gpu = NaN; now.since = Date.now(); now.systems.clear();
    programs = now.programs = r.info.programs?.length ?? 0;
    timing.on = true;
    // the graphics card was taken and given back: the question to it is gone
    const back = () => { query = null; g.getExtension('EXT_disjoint_timer_query_webgl2'); };
    r.domElement.addEventListener('webglcontextrestored', back);
    const unsubscribe = three.subscribe(frame, -2e6);
    stopIt = () => {
        timing.on = false;
        unsubscribe();
        clearTimeout(beatTimer);
        r.domElement.removeEventListener('webglcontextrestored', back);
        if (query) g.deleteQuery(query);
        restore();
        r.info.autoReset = true;
        gl = null; stage = null;
    };
}

/** Tries the picture without one part after the other, about half a minute; the report tells what it found. */
export async function test() {
    const here = stage;
    if (!here || held.busy) return;
    held.busy = true;
    trial.result = '';
    try {
        trial.result = await runTrial(here(), held, (what, share) => {
            if (stage !== here) throw new Error('stängd');
            trial.at = `${what} · ${Math.round(share * 100)} %`;
        });
    } catch (e) { trial.result = `test avbrutet: ${(e as Error).message}`; } finally {
        held.busy = held.blank = held.flat = false;
        countFrom = performance.now() + 1000;
        trial.at = '';
    }
}

export function stop() { stopIt?.(); stopIt = null; }

export const n1 = (v: number) => v.toFixed(1).replace('.', ',');
export const heapMB = () => { const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory; return m ? Math.round(m.usedJSHeapSize / 1e6) : NaN; };
export const systems = () => [...now.systems].sort((a, b) => b[1] - a[1]);

/** The numbers as text, with what machine they are from, to paste in a message. */
export function report(): string {
    const s = frames.summary(), g = gl?.getContext() as WebGL2RenderingContext | undefined;
    const info = g?.getExtension('WEBGL_debug_renderer_info'), c = g?.canvas as HTMLCanvasElement | undefined;
    const heap = heapMB();
    return [
        `Elmhood prestanda ${new Date().toISOString().slice(0, 16)}Z`,
        `plats: ruta ${hud.tile}, ${me.position.x.toFixed(0)},${me.position.z.toFixed(0)} (pos=${writePos({ x: me.position.x, z: me.position.z, yaw: me.yaw, pitch: me.pitch })})`,
        `${n1(s.fps)} fps, ${n1(s.avg)} ms; värsta 1 % ${n1(s.worst)} ms, längsta ${n1(s.longest)} ms (${s.frames} bilder)`,
        `javascript ${n1(now.js)} ms, grafikkort ${Number.isNaN(now.gpu) ? 'okänt' : `${n1(now.gpu)} ms`}`,
        `hack över ${HITCH} ms: ${s.hitches} på 10 s, ${now.hitches} på ${Math.round((Date.now() - now.since) / 1000)} s`,
        ...now.last.map((h) => `  ${new Date(h.at).toISOString().slice(11, 19)} ${h.ms.toFixed(0)} ms: ${h.what}`),
        `ritanrop ${now.draws}, trianglar ${now.tris}, program ${now.programs}, geometrier ${now.geometries}, texturer ${now.textures}`,
        `system (ms per bild): ${systems().map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', ')}`,
        `rutor ${hud.tilesLoaded} (på väg ${tiles.coming}), senast ${tiles.last || '-'} ${tiles.ms.toFixed(0)} ms; fysik ${physics.tickMs.toFixed(2)} ms per tick, ${physics.bodies} kroppar${Number.isNaN(heap) ? '' : `; minne ${heap} MB`}`,
        `skärm ${innerWidth}x${innerHeight} (x${devicePixelRatio}), bild ${c?.width ?? 0}x${c?.height ?? 0}; kärnor ${navigator.hardwareConcurrency ?? '?'}`,
        `grafikkort: ${(info && g?.getParameter(info.UNMASKED_RENDERER_WEBGL)) || g?.getParameter(g.RENDERER) || '?'}`,
        `shaders: ${waits.n}, görs ${waits.beside ? 'bredvid spelet' : 'medan spelet väntar'}; längst till klar ${waits.ready.toFixed(0)} ms, längsta väntan ${waits.ask.toFixed(0)} ms, längsta första ritning ${waits.draw.toFixed(0)} ms; bilder som väntat en ruta: ${waits.pictures}`,
        `webbläsare: ${deviceLine()}`,
        ...(startLine() ? [startLine()] : []),
        ...(trial.result ? [trial.result] : []),
    ].join('\n');
}
