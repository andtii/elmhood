// Shaders made ready beside the game. three.js makes a material's shader when it first draws with
// it, and then waits until the graphics card's driver has compiled it: a tile's dozen of them held
// the game up for a third of a second on a tablet. Here a thing with a shader that hasn't been used
// yet isn't drawn: it is compiled after the frame, a few at a time, by the driver beside the page
// (KHR_parallel_shader_compile), and drawn as soon as it is ready. What should show all at once (a
// tile) asks for its shaders first (`shadersFor`). Where the browser can't compile beside the page
// (perhaps Safari on an iPad: the overlay's report tells, `waits`), they are compiled here, one at a time within the
// frame's share, instead of all together in the frame that first draws them.
//
// Its picture is sent to the graphics card when a thing is first drawn, too: a wall's of signs takes 20 to 70 ms on a slow
// page, and a tile's buildings show together. So of the large ones that have never been sent one goes a frame, and what
// else waits for one is drawn a frame or a few later.
import { Mesh, type Camera, type Material, type Object3D, type Scene, type Texture, type WebGLRenderer } from 'three';

type Drawn = Object3D & { isInstancedMesh?: boolean; instanceColor?: unknown; geometry?: Mesh['geometry'] };
type Renderer = Pick<WebGLRenderer, 'renderBufferDirect' | 'compileAsync' | 'getRenderTarget'>
    & Partial<Pick<WebGLRenderer, 'compile' | 'properties' | 'extensions'>>;
/** A program three.js has made; `getUniforms` waits for the driver to have compiled and linked it. */
type Made = { currentProgram?: { getUniforms(): unknown } };

/** Off while the picture is priced (meter/parts.ts): that draws with materials of its own, at once. */
export const ahead = { on: true };

/** What the shaders have cost on this device, for the overlay's report: how many, whether the driver makes them
 *  beside the page, the longest one took from started to ready, and the longest the page stood still for one (ms):
 *  asking for it, or drawing with it the first time. */
export const waits = { n: 0, beside: true, ready: 0, ask: 0, draw: 0 };

/** A shader still not ready after this (ms) is drawn with all the same: better a stall than nothing. */
const PATIENCE = 4000;

/** A picture of so many pixels is one that takes a while to send. */
const LARGE = 256 * 1024;

/** What three.js makes different shaders of one material for. */
const kindOf = (o: Drawn) => (o.isInstancedMesh ? (o.instanceColor ? 3 : 1) : 0) + (o.geometry?.attributes.color?.itemSize === 4 ? 4 : 0);

/** The same for two materials that share a shader, as good as always: taken for different, one waits a
 *  frame for nothing; taken for the same, three.js waits for its shader as it does without all this. */
export function shaderOf(m: Material, kind: number): string {
    const all = m as Material & Record<string, unknown>, maps: string[] = [];
    for (const k in all) if ((all[k] as { isTexture?: boolean } | null)?.isTexture) maps.push(k);
    return [m.type, kind, m.side, m.transparent, m.alphaTest > 0, m.vertexColors, m.toneMapped, all.fog, all.flatShading, maps.join(), JSON.stringify(all.defines ?? 0), all.vertexShader, all.fragmentShader, m.customProgramCacheKey()].join('|');
}

type Waiting = { o: Drawn; since: number; /** asked for before it is in the scene */ early?: boolean; then: (() => void)[] };

/** Puts itself before `gl`'s drawing of `scene`. `step` is for every frame, `forget` for when the graphics card has lost everything. */
export function shadersAhead(gl: Renderer, scene: Scene, now: () => number = () => performance.now()) {
    /** shaders that are ready; and, not to ask twice, the kinds each material's are ready for (bits) */
    const ready = new Set<string>();
    let known = new WeakMap<Material, number>();
    const waiting = new Map<string, Waiting>();
    const direct = gl.renderBufferDirect;
    /** the driver compiles beside the page (KHR_parallel_shader_compile); without compile and properties, as if it did */
    const parallel = !gl.compile || !gl.properties || (gl.extensions?.has('KHR_parallel_shader_compile') ?? true);
    waits.beside = parallel;
    /** the ready ones that nothing has been drawn with yet */
    const undrawn = new Set<string>();
    let first = false;
    /** a large picture has been sent this frame; `free`: as many as there are may go */
    let sent = false, free = false;

    /** Has `m` a large picture the graphics card hasn't got, and is it not its turn? */
    const pictureWaits = (m: Material): boolean => {
        const t = (m as Material & { map?: Texture | null }).map, i = t?.image as { width?: number; height?: number } | null | undefined;
        if (!t || !i || !gl.properties || t.version === 0 || (i.width ?? 0) * (i.height ?? 0) < LARGE) return false;
        const had = (gl.properties.get(t) as { __version?: number }).__version;
        if (had === t.version) return false;
        // (one that has changed is drawn at once: it can't be left out, but counts as this frame's)
        if (sent && !free && had === undefined) return true;
        sent = true;
        return false;
    };

    const may = (m: Material, o: Drawn): boolean => {
        if ((m as { isShaderMaterial?: boolean }).isShaderMaterial) return true;   // our own, small: the sky
        const kind = kindOf(o), bits = known.get(m) ?? 0;
        if (bits & (1 << kind)) return true;
        const shader = shaderOf(m, kind);
        if (ready.has(shader)) { first = undrawn.delete(shader); known.set(m, bits | (1 << kind)); return true; }
        if (!waiting.has(shader)) waiting.set(shader, { o, since: -1, then: [] });
        return false;
    };
    const end = (shader: string, w: Waiting) => {
        if (waiting.get(shader) !== w) return;
        waiting.delete(shader); ready.add(shader); undrawn.add(shader);
        waits.n++; waits.ready = Math.max(waits.ready, now() - w.since);
        for (const f of w.then) f();
    };
    const mine: typeof direct = function (camera, sc, geometry, material, object, group) {
        // (the shadow map is drawn with no scene, and with small shaders)
        first = false;
        if ((sc as unknown) !== scene || !ahead.on || gl.getRenderTarget() || (may(material, object) && !pictureWaits(material))) {
            if (!first) { direct.call(gl, camera, sc, geometry, material, object, group); return; }
            const t = now();
            direct.call(gl, camera, sc, geometry, material, object, group);
            waits.draw = Math.max(waits.draw, now() - t);
        }
    };
    gl.renderBufferDirect = mine;

    const here = (o: Object3D | null) => { for (; o; o = o.parent) if (o === scene) return true; return false; };
    return {
        waiting: () => waiting.size,
        /** A new frame begins; `hurry`: nobody sees the town yet, so it needn't be spared. */
        frame(hurry: boolean) { sent = false; free = hurry; },
        /** Starts compiling what waits, for about `ms`: one at least. */
        step(camera: Camera, ms: number) {
            const t0 = now();
            for (const [shader, w] of waiting) {
                if (w.since >= 0) { if (now() - w.since > PATIENCE) end(shader, w); continue; }
                if (!w.early && !here(w.o)) { waiting.delete(shader); continue; }   // gone already: the next one with it asks again
                w.since = now();
                const done = () => end(shader, w);
                // it alone: what hangs on it asks for itself, and its lights are the scene's already
                const alone = { traverse: (f: (o: Object3D) => void) => f(w.o), traverseVisible: () => {} } as unknown as Object3D;
                if (parallel) gl.compileAsync(alone, camera, scene).then(done, done);
                else {
                    // without the driver compiling beside the page, three.js says a program is ready at once and
                    // the driver compiles it when it is first drawn: a tile's or the town's dozens in one frame. Here,
                    // one at a time within the frame's share instead: made, and waited for, now.
                    const t = now();
                    for (const m of gl.compile!(alone, camera, scene)) (gl.properties!.get(m) as Made).currentProgram?.getUniforms();
                    waits.ask = Math.max(waits.ask, now() - t);
                    done();
                }
                if (now() - t0 >= ms) break;
            }
        },
        /** Resolves when all that is needed to draw what is under `root` is ready (it needn't be in the scene yet). */
        async all(root: Object3D) {
            const asks: Promise<void>[] = [];
            root.traverse((o: Drawn & { material?: Material | Material[] }) => {
                for (const m of [o.material ?? []].flat()) {
                    if (may(m, o)) continue;
                    const w = waiting.get(shaderOf(m, kindOf(o)))!;
                    w.early = true;
                    asks.push(new Promise((r) => { w.then.push(r); }));
                }
            });
            await Promise.all(asks);
        },
        forget() {
            const old = [...waiting.values()];
            ready.clear(); undrawn.clear(); waiting.clear(); known = new WeakMap();
            for (const w of old) for (const f of w.then) f();
        },
        stop() { if (gl.renderBufferDirect === mine) gl.renderBufferDirect = direct; },
    };
}

let canvas: ReturnType<typeof shadersAhead> | null = null;
export function setCanvas(it: typeof canvas) { canvas = it; }
/** Has the shaders of what is under `root`, which is about to show, made ready first. */
export const shadersFor = (root: Object3D): Promise<void> => canvas?.all(root) ?? Promise.resolve();
