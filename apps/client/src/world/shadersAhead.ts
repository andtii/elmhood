// Shaders made ready beside the game. three.js makes a material's shader when it first draws with
// it, and then waits until the graphics card's driver has compiled it: a tile's dozen of them held
// the game up for a third of a second on a tablet. Here a thing with a shader that hasn't been used
// yet isn't drawn: it is compiled after the frame, a few at a time, by the driver beside the page
// (KHR_parallel_shader_compile), and drawn as soon as it is ready. What should show all at once (a
// tile) asks for its shaders first (`shadersFor`). Where the browser can't compile beside the page
// (perhaps Safari on an iPad: the overlay's report tells, `waits`), they are compiled here, one at a time within the
// frame's share, instead of all together in the frame that first draws them.
// The same with its pictures (a sign, a poster, a board): three.js sends one to the graphics card when it first draws with
// it, and round a corner a dozen came in one frame. One whose picture was never sent waits a frame once this one has spent
// PICTURES on sending: at least one goes a frame, and what has been drawn once is never left out for it. The ground doesn't
// wait (`atOnce`): what lay there before it, farther off, is gone already, and for a frame there would be a hole down to the sky.
import { meanwhile } from '@elmhood/town-kit';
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
export const waits = { n: 0, beside: true, ready: 0, ask: 0, draw: 0, /** pictures that waited a frame for others */ pictures: 0 };

/** A shader still not ready after this (ms) is drawn with all the same: better a stall than nothing (but not where there is something plainer to draw with). */
const PATIENCE = 4000;
/** Marks a material whose new picture never waits for a later frame: the ground's. */
export const atOnce = <T extends Material>(m: T): T => { m.userData.atOnce = true; return m; };
/** One that isn't ready after this (ms), and that something plainer can be drawn with till then, has that asked for: where shaders come fast nobody makes the plain ones. */
const LONG = 400;
/** ms a frame for pictures sent the first time */
const PICTURES = 6;
/** In `known`, beside the kinds: its pictures are on the graphics card. */
const SENT = 1 << 8;

/** What three.js makes different shaders of one material for. */
const kindOf = (o: Drawn) => (o.isInstancedMesh ? (o.instanceColor ? 3 : 1) : 0) + (o.geometry?.attributes.color?.itemSize === 4 ? 4 : 0);

/** The same for two materials that share a shader, as good as always: taken for different, one waits a
 *  frame for nothing; taken for the same, three.js waits for its shader as it does without all this. */
export function shaderOf(m: Material, kind: number): string {
    const all = m as Material & Record<string, unknown>, maps: string[] = [];
    for (const k in all) if ((all[k] as { isTexture?: boolean } | null)?.isTexture) maps.push(k);
    return [m.type, kind, m.side, m.transparent, m.alphaTest > 0, m.vertexColors, m.toneMapped, all.fog, all.flatShading, maps.join(), JSON.stringify(all.defines ?? 0), all.vertexShader, all.fragmentShader, m.customProgramCacheKey()].join('|');
}

type Waiting = { o: Drawn; since: number; /** asked for before it is in the scene */ early?: boolean; then: (() => void)[]; /** what is drawn with meanwhile (town-kit's plain-facade.ts), and whether it has been asked for */ plain?: Material; helped?: boolean };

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
    /** ms this frame has spent on things with a new picture */
    let sending = 0;

    /** `m` has a picture three.js would send now. */
    const unsent = (m: Material): boolean => {
        const all = m as Material & Record<string, unknown>;
        for (const k in all) { const t = all[k] as Texture | null; if (t?.isTexture && t.version > 0 && !(t as { isRenderTargetTexture?: boolean }).isRenderTargetTexture && !(gl.properties!.get(t) as { __webglInit?: boolean }).__webglInit) return true; }
        return false;
    };
    const may = (m: Material, o: Drawn): boolean => {
        if ((m as { isShaderMaterial?: boolean }).isShaderMaterial) return true;   // our own, small: the sky
        const kind = kindOf(o), bits = known.get(m) ?? 0;
        if (bits & (1 << kind)) return true;
        const shader = shaderOf(m, kind);
        if (ready.has(shader)) { first = undrawn.delete(shader); known.set(m, bits | (1 << kind)); return true; }
        if (!waiting.has(shader)) waiting.set(shader, { o, since: -1, then: [], plain: meanwhile(m) });
        return false;
    };
    const end = (shader: string, w: Waiting) => {
        if (waiting.get(shader) !== w) return;
        waiting.delete(shader); ready.add(shader); undrawn.add(shader);
        waits.n++; waits.ready = Math.max(waits.ready, now() - w.since);
        for (const f of w.then) f();
    };
    /** Has the plainer one asked for that `w` is drawn with meanwhile: whoever waits for `w` can show then. */
    const help = (w: Waiting, plain: Material) => {
        w.helped = true;
        const shader = shaderOf(plain, kindOf(w.o)), show = () => { for (const f of w.then.splice(0)) f(); };
        if (ready.has(shader)) { show(); return; }
        // (three.js makes the shader of the material a thing has: the same thing, with this one)
        const o = Object.create(w.o, { material: { value: plain } }) as Drawn, other = waiting.get(shader);
        if (other) other.then.push(show); else waiting.set(shader, { o, since: -1, early: true, then: [show] });
    };
    /** The shadow map is drawn with one material of three.js' own for nearly all: each time it goes from a single thing to
     *  an instanced one or back three.js looks its shader up anew, some 15 times a frame. So the instanced have one of their own. */
    const depths = new WeakMap<Material, Material[]>();
    const depthOf = (m: Material, o: Drawn): Material => {
        const kind = kindOf(o) & 3;
        if (!kind || !(m as { isMeshDepthMaterial?: boolean }).isMeshDepthMaterial || m.alphaTest > 0) return m;
        const own = depths.get(m) ?? [];
        if (!own.length) depths.set(m, own);
        const twin = own[kind] ??= m.clone();
        twin.side = m.side;   // (three.js sets it for each thing)
        return twin;
    };
    const mine: typeof direct = function (camera, sc, geometry, material, object, group) {
        if (!sc) { direct.call(gl, camera, sc, geometry, depthOf(material, object), object, group); return; }
        // (the shadow map above is drawn with no scene, and with small shaders)
        first = false;
        if ((sc as unknown) === scene && ahead.on && !gl.getRenderTarget() && !may(material, object)) {
            const plain = meanwhile(material);
            if (plain && ready.has(shaderOf(plain, kindOf(object)))) direct.call(gl, camera, sc, geometry, plain, object, group);
        } else {
            let picture = false;
            if (gl.properties) {
                const bits = known.get(material) ?? 0;
                if (!(bits & SENT) && (sc as unknown) === scene && ahead.on && !gl.getRenderTarget()) {
                    picture = unsent(material);
                    if (picture && sending >= PICTURES && !material.userData.atOnce) { waits.pictures++; return; }
                    if (!picture) known.set(material, bits | SENT);
                }
            }
            if (!first && !picture) { direct.call(gl, camera, sc, geometry, material, object, group); return; }
            const t = now();
            direct.call(gl, camera, sc, geometry, material, object, group);
            const took = now() - t;
            if (picture) sending += took;
            if (first) waits.draw = Math.max(waits.draw, took);
        }
    };
    gl.renderBufferDirect = mine;

    const here = (o: Object3D | null) => { for (; o; o = o.parent) if (o === scene) return true; return false; };
    return {
        waiting: () => waiting.size,
        /** A new frame begins. */
        frame() { sending = 0; },
        /** Starts compiling what waits, for about `ms`: one at least. */
        step(camera: Camera, ms: number) {
            const t0 = now();
            for (const [shader, w] of waiting) {
                if (w.since >= 0) {
                    if (w.plain) { if (!w.helped && now() - w.since > LONG) help(w, w.plain); }
                    else if (now() - w.since > PATIENCE) end(shader, w);
                    continue;
                }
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
        /** Asks for the shader of one thing that stands in the scene but hasn't been in view: false when there is none. */
        behind(): boolean {
            const n = waiting.size;
            scene.traverseVisible((o: Drawn & { material?: Material | Material[] }) => {
                if (waiting.size > n) return;
                for (const m of [o.material ?? []].flat()) if (waiting.size === n && !may(m, o)) { const w = waiting.get(shaderOf(m, kindOf(o))); if (w) w.early = true; }
            });
            return waiting.size > n;
        },
        /** Resolves when all that is needed to draw what is under `roots` is ready (it needn't be in the scene yet). */
        async all(...roots: Object3D[]) {
            const asks: Promise<void>[] = [];
            for (const root of roots) root.traverse((o: Drawn & { material?: Material | Material[] }) => {
                for (const m of [o.material ?? []].flat()) {
                    if (may(m, o)) continue;
                    const w = waiting.get(shaderOf(m, kindOf(o)))!;
                    w.early = true;
                    if (w.helped && ready.has(shaderOf(w.plain!, kindOf(o)))) continue;   // (it can be drawn: with the plainer one)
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
/** Has the shaders of what is under `roots`, which are about to show, made ready first. */
export const shadersFor = (...roots: Object3D[]): Promise<void> => canvas?.all(...roots) ?? Promise.resolve();
