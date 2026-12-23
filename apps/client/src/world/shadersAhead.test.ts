import { afterEach, describe, expect, it } from 'vitest';
import { type Material, BackSide, BoxGeometry, Color, Group, InstancedMesh, Mesh, MeshDepthMaterial, MeshLambertMaterial, MeshStandardMaterial, PerspectiveCamera, Scene, Texture } from 'three';
import { drawnMeanwhile } from '@elmhood/town-kit';
import { ahead, atOnce, shaderOf, shadersAhead, shadersFor, waits } from './shadersAhead.ts';

const camera = new PerspectiveCamera(), geo = new BoxGeometry();
afterEach(() => { ahead.on = true; });

function made(over: (s: { compiled: { o: object; ready: () => void }[]; wait: (ms: number) => void }) => object = () => ({})) {
    const scene = new Scene(), drawn: object[] = [], used: object[] = [], compiled: { o: object; ready: () => void }[] = [];
    let target: object | null = null, t = 0;
    const gl = {
        renderBufferDirect: (_c: unknown, _s: unknown, _g: unknown, m: object, o: object) => { drawn.push(o); used.push(m); },
        compileAsync: (o: { traverse(f: (x: object) => void): void }) => new Promise<void>((ready) => { o.traverse((x) => compiled.push({ o: x, ready })); t += 3; }),
        getRenderTarget: () => target,
    };
    Object.assign(gl, over({ compiled, wait: (ms) => { t += ms; } }));
    const it = shadersAhead(gl as never, scene, () => t);
    /** which of them a frame draws */
    const frame = (...ms: Mesh[]) => { drawn.length = 0; for (const m of ms) (gl.renderBufferDirect as (...a: unknown[]) => void)(camera, scene, m.geometry, m.material, m, null); return [...drawn]; };
    return { scene, gl, it, frame, compiled, drawn, used, to: (x: object | null) => { target = x; }, wait: (ms: number) => { t += ms; } };
}

describe('shadersAhead', () => {
    it('draws a thing once its shader is ready, and the next one with that shader at once', async () => {
        const s = made(), a = new Mesh(geo, new MeshStandardMaterial()), b = new Mesh(geo, new MeshStandardMaterial({ color: 'red' }));
        s.scene.add(a, b);
        expect(s.frame(a, b)).toEqual([]);
        expect(s.it.waiting()).toBe(1);
        s.it.step(camera, 5);
        s.it.step(camera, 5);
        expect(s.compiled.map((c) => c.o)).toEqual([a]);   // once, for both
        expect(s.frame(a)).toEqual([]);
        s.compiled[0]!.ready();
        await Promise.resolve();
        expect(s.frame(a, b)).toEqual([a, b]);
        expect(s.it.waiting()).toBe(0);
    });
    it('starts a few a frame, only of what is still there, and not what hangs on it', () => {
        const s = made(), tex = new Texture();
        const ms = [new MeshStandardMaterial(), new MeshLambertMaterial(), new MeshStandardMaterial({ map: tex }), new MeshStandardMaterial({ alphaTest: 0.5 })].map((m) => new Mesh(geo, m));
        s.scene.add(new Group().add(...ms));
        ms[0]!.add(new Mesh(geo, new MeshLambertMaterial({ map: tex })));
        s.frame(...ms);
        ms[1]!.removeFromParent();
        s.it.step(camera, 5);
        expect(s.compiled.map((c) => c.o)).toEqual([ms[0], ms[2]]);
        s.it.step(camera, 5);
        expect(s.compiled.map((c) => c.o)).toEqual([ms[0], ms[2], ms[3]]);
    });
    it('leaves alone the shadow map, other scenes, pictures drawn aside, and everything while it is off', () => {
        const s = made(), m = new Mesh(geo, new MeshStandardMaterial());
        s.scene.add(m);
        const draw = (sc: unknown) => { s.drawn.length = 0; (s.gl.renderBufferDirect as (...a: unknown[]) => void)(camera, sc, geo, m.material, m, null); return s.drawn.length; };
        expect([draw(null), draw(new Scene()), draw(s.scene)]).toEqual([1, 1, 0]);
        s.to({});
        expect(draw(s.scene)).toBe(1);
        s.to(null);
        ahead.on = false;
        expect(draw(s.scene)).toBe(1);
        ahead.on = true;
        s.it.stop();
        expect(draw(s.scene)).toBe(1);
    });
    it('draws all the same when a shader takes too long, and starts again when the graphics card lost them', async () => {
        const s = made(), m = new Mesh(geo, new MeshStandardMaterial());
        s.scene.add(m);
        s.frame(m);
        s.it.step(camera, 5);
        s.wait(5000);
        s.it.step(camera, 5);
        expect(s.frame(m)).toEqual([m]);
        s.it.forget();
        expect(s.frame(m)).toEqual([]);
        s.it.step(camera, 5);
        const old = s.compiled.at(-1)!;
        s.it.forget();
        s.frame(m);
        old.ready();   // the answer to what was asked before is no answer now
        await Promise.resolve();
        expect(s.frame(m)).toEqual([]);
    });
    it('makes ready what is yet to show, and says when', async () => {
        const s = made(), tile = new Group().add(new Mesh(geo, new MeshStandardMaterial()), new Mesh(geo, [new MeshStandardMaterial(), new MeshLambertMaterial()]));
        let shown = 0;
        void s.it.all(tile).then(() => { shown++; });
        s.it.step(camera, 50);
        expect(s.compiled.length).toBe(2);
        s.compiled[0]!.ready();
        await new Promise((r) => setTimeout(r, 0));
        expect(shown).toBe(0);
        s.compiled[1]!.ready();
        await new Promise((r) => setTimeout(r, 0));
        expect(shown).toBe(1);
        await s.it.all(tile);   // at once now
        void s.it.all(new Mesh(geo, new MeshStandardMaterial({ map: new Texture() }))).then(() => { shown++; });
        s.it.forget();          // nobody waits for a card that is gone
        await new Promise((r) => setTimeout(r, 0));
        expect(shown).toBe(2);
        await shadersFor(tile); // no canvas: nothing to wait for
    });
    it('compiles them itself, a few a frame, where the driver can\'t beside the page', () => {
        const linked: object[] = [];
        const s = made((h) => ({
            compileAsync: () => { throw new Error('not without KHR_parallel_shader_compile'); },
            extensions: { has: () => false },
            compile: (o: { traverse(f: (x: Mesh) => void): void }) => {
                const ms = new Set<object>();
                o.traverse((x) => { ms.add(x.material as object); h.compiled.push({ o: x, ready: () => {} }); });
                h.wait(3);
                return ms;
            },
            properties: { get: (m: object) => ({ currentProgram: { getUniforms: () => { linked.push(m); } } }) },
        })), it2 = s.it;
        const ms = [new MeshStandardMaterial(), new MeshLambertMaterial(), new MeshStandardMaterial({ map: new Texture() })].map((m) => new Mesh(geo, m));
        s.scene.add(...ms);
        expect(s.frame(...ms)).toEqual([]);
        it2.step(camera, 5);
        expect(s.compiled.map((c) => c.o)).toEqual([ms[0], ms[1]]);   // 3 ms each: two in a share of 5
        expect(linked).toEqual([ms[0]!.material, ms[1]!.material]);   // and waited for, there and then
        expect(s.frame(...ms)).toEqual([ms[0], ms[1]]);               // so drawn in the next frame, not compiled in it
        it2.step(camera, 5);
        expect(s.frame(...ms)).toEqual(ms);
        expect(it2.waiting()).toBe(0);
    });
    it('sends new pictures a few a frame, and leaves nothing out that has been drawn', async () => {
        const sent = new Map<object, { __webglInit?: boolean }>(), drawn: object[] = [];
        const get = (t: object) => { let v = sent.get(t); if (!v) sent.set(t, v = {}); return v; };
        const s = made((h) => ({
            properties: { get },
            renderBufferDirect: (_c: unknown, _s: unknown, _g: unknown, m: MeshStandardMaterial, o: object) => {
                drawn.push(o);
                if (m.map && !get(m.map).__webglInit) { get(m.map).__webglInit = true; h.wait(4); }
            },
        }));
        const pic = () => { const t = new Texture(); t.version = 1; return t; }, shared = pic();
        const ms = [pic(), pic(), pic(), shared, shared].map((map) => new Mesh(geo, new MeshStandardMaterial({ map }))), plain = new Mesh(geo, new MeshStandardMaterial());
        s.scene.add(...ms, plain);
        s.frame(...ms, plain);
        s.it.step(camera, 50);
        for (const c of s.compiled) c.ready();
        await Promise.resolve();
        const frame = () => { drawn.length = 0; s.it.frame(); s.frame(...ms, plain); return [...drawn]; };
        expect(frame()).toEqual([ms[0], ms[1], plain]);       // 4 ms each: two in a share of 6
        expect(frame()).toEqual([...ms, plain]);              // the third, and one for the two that share it
        // the ground goes with the first, however much is sent already
        const ground = new Mesh(geo, atOnce(new MeshStandardMaterial({ map: pic() }))), late = new Mesh(geo, new MeshStandardMaterial({ map: pic() })), more = [pic(), pic()].map((map) => new Mesh(geo, new MeshStandardMaterial({ map })));
        s.scene.add(...more, late, ground);
        drawn.length = 0; s.it.frame(); s.frame(...more, late, ground);
        expect(drawn).toEqual([...more, ground]);
        (ms[0]!.material as MeshStandardMaterial).map!.version++;
        (ms[1]!.material as MeshStandardMaterial).map = pic(); // another picture on what is there already: drawn, never gone
        expect(frame()).toEqual([...ms, plain]);
    });
    it('tells what they cost: to ready, asking for one, the first picture with one and not the next', async () => {
        Object.assign(waits, { n: 0, ready: 0, ask: 0, draw: 0, pictures: 0 });
        const s = made((h) => ({ renderBufferDirect: () => h.wait(cost) })), a = new Mesh(geo, new MeshStandardMaterial()), b = new Mesh(geo, new MeshStandardMaterial({ color: 'red' }));
        let cost = 40;
        s.scene.add(a, b);
        s.frame(a);
        s.it.step(camera, 5);
        s.wait(200);
        s.compiled[0]!.ready();
        await Promise.resolve();
        s.frame(a);
        cost = 90;
        s.frame(a, b);
        expect(waits).toEqual({ n: 1, beside: true, ready: 203, ask: 0, draw: 40, pictures: 0 });
        const own = made((h) => ({ extensions: { has: () => false }, compile: () => { h.wait(7); return new Set([a.material]); }, properties: { get: () => ({ currentProgram: { getUniforms: () => h.wait(60) } }) } }));
        own.scene.add(a);
        own.frame(a);
        own.it.step(camera, 5);
        expect(waits).toMatchObject({ n: 2, beside: false, ask: 67 });
    });
    it('tells shaders apart by what three.js makes new ones for', () => {
        const m = new MeshStandardMaterial(), n = new MeshStandardMaterial();
        expect(shaderOf(m, 0)).toBe(shaderOf(n, 0));
        expect(shaderOf(m, 0)).not.toBe(shaderOf(m, 1));
        n.customProgramCacheKey = () => 'other';
        expect(shaderOf(m, 0)).not.toBe(shaderOf(n, 0));
        const s = made(), many = new InstancedMesh(geo, m, 2), one = new Mesh(geo, m);
        s.scene.add(many, one);
        s.frame(one, many);
        expect(s.it.waiting()).toBe(2);
        many.setColorAt(0, new Color());
        s.frame(many);
        expect(s.it.waiting()).toBe(3);
    });
});

it('the shadow map: instanced things have a depth material of their own, the same each time', () => {
    const used: unknown[] = [], s = made();
    s.it.stop();
    s.gl.renderBufferDirect = ((_c: unknown, _s: unknown, _g: unknown, m: unknown) => { used.push(m); }) as never;
    const scene = new Scene();
    shadersAhead(s.gl as never, scene, () => 0);
    const depth = new MeshDepthMaterial(), cut = new MeshDepthMaterial({ alphaTest: 0.5 }), one = new Mesh(geo), many = new InstancedMesh(geo, undefined, 2), hued = new InstancedMesh(geo, undefined, 2);
    hued.setColorAt(0, new Color('red'));
    const draw = (m: MeshDepthMaterial, o: Mesh) => { (s.gl.renderBufferDirect as (...a: unknown[]) => void)(camera, null, geo, m, o, null); return used.at(-1) as MeshDepthMaterial; };
    const a = draw(depth, many), b = draw(depth, hued);
    expect(draw(depth, one)).toBe(depth);
    expect(new Set([depth, a, b]).size).toBe(3);
    depth.side = BackSide;
    expect(draw(depth, many)).toBe(a);
    expect(a.side).toBe(BackSide);
    expect(draw(cut, many)).toBe(cut);   // one with a cut-out picture is its thing's own already
});

describe('behind the player\'s back', () => {
    it('asks for one at a time of what stands there and shows, and for each shader once', async () => {
        const s = made(), seen = new Mesh(geo, new MeshStandardMaterial()), back = new Mesh(geo, new MeshLambertMaterial()), like = new Mesh(geo, new MeshLambertMaterial()), last = new Mesh(geo, new MeshStandardMaterial({ alphaTest: 0.5 }));
        const hidden = new Group().add(new Mesh(geo, new MeshStandardMaterial({ transparent: true })));
        hidden.visible = false;
        s.scene.add(seen, new Group().add(back, like), last, hidden);
        const finish = async () => { s.it.step(camera, 5); s.compiled.at(-1)!.ready(); await Promise.resolve(); };
        s.frame(seen);
        await finish();
        expect(s.frame(seen)).toEqual([seen]);
        expect(s.it.behind()).toBe(true);
        expect(s.it.waiting()).toBe(1);
        await finish();
        expect(s.it.behind()).toBe(true);
        await finish();
        expect(s.it.behind()).toBe(false);
        expect(s.compiled.map((c) => c.o)).toEqual([seen, back, last]);
        expect(s.frame(back, like, last)).toEqual([back, like, last]);   // there at once when one turns round
    });
});

describe('something plainer meanwhile', () => {
    const settled = () => new Promise((r) => setTimeout(r));
    it('draws with something plainer while a long one is on its way, asked for only once that takes long, and never with the one that is not ready', async () => {
        const s = made(), long = new MeshStandardMaterial({ vertexColors: true }), plain = new MeshLambertMaterial(), m = new Mesh(geo, long);
        drawnMeanwhile(long, plain);
        const direct = s.gl.renderBufferDirect as (...a: unknown[]) => void, frame = () => { s.drawn.length = 0; direct(camera, s.scene, geo, long, m, null); return s.drawn.length; };
        s.scene.add(m);
        let shown = 0;
        void s.it.all(m).then(() => { shown++; });
        s.it.step(camera, 5);
        expect([s.compiled.length, frame()]).toEqual([1, 0]);
        s.wait(450); s.it.step(camera, 5); s.it.step(camera, 5);
        expect(s.compiled.map((c) => (c.o as Mesh).material)).toEqual([long, plain]);
        s.wait(1000); s.it.step(camera, 5);
        expect([frame(), shown]).toEqual([0, 0]);   // (neither is ready)
        s.compiled[1]!.ready();
        await settled();
        expect([frame(), shown]).toEqual([1, 1]);
        expect(s.used.at(-1)).toBe(plain);
        s.wait(20000); s.it.step(camera, 5);
        expect([frame(), s.used.at(-1)]).toEqual([1, plain]);   // (as long as it takes)
        void s.it.all(m).then(() => { shown++; });   // (another tile, meanwhile: it can show at once)
        await settled();
        expect(shown).toBe(2);
        s.compiled[0]!.ready();
        await settled();
        expect([frame(), s.used.at(-1)]).toEqual([1, long]);
    });
    it('asks for nothing plainer where the long one comes soon', async () => {
        const s = made(), long = new MeshStandardMaterial(), m = new Mesh(geo, long);
        drawnMeanwhile(long, new MeshLambertMaterial());
        s.scene.add(m); s.frame(m);
        s.it.step(camera, 5); s.wait(100); s.it.step(camera, 5);
        s.compiled[0]!.ready(); await settled();
        s.wait(900); s.it.step(camera, 5);
        expect([s.frame(m).length, s.compiled.length]).toEqual([1, 1]);
    });
    it('makes the long one here and now where the browser cannot compile beside the page, and nothing plainer', () => {
        const long = new MeshStandardMaterial(), plain = new MeshLambertMaterial(), m = new Mesh(geo, long), asked: Material[] = [];
        drawnMeanwhile(long, plain);
        const s = made(() => ({ extensions: { has: () => false }, properties: { get: () => ({}) }, compile: (o: { traverse(f: (x: Mesh) => void): void }) => { o.traverse((x) => asked.push(x.material as Material)); return new Set([long]); } }));
        s.scene.add(m); s.frame(m);
        s.it.step(camera, 5); s.wait(2000); s.it.step(camera, 5);
        expect([asked, s.frame(m).length, s.used.at(-1)]).toEqual([[long], 1, long]);
    });
});
