import { afterEach, describe, expect, it } from 'vitest';
import { BoxGeometry, Color, Group, InstancedMesh, Mesh, MeshLambertMaterial, MeshStandardMaterial, PerspectiveCamera, Scene, Texture } from 'three';
import { ahead, shaderOf, shadersAhead, shadersFor, waits } from './shadersAhead.ts';

const camera = new PerspectiveCamera(), geo = new BoxGeometry();
afterEach(() => { ahead.on = true; });

function made(over: (s: { compiled: { o: object; ready: () => void }[]; wait: (ms: number) => void }) => object = () => ({})) {
    const scene = new Scene(), drawn: object[] = [], compiled: { o: object; ready: () => void }[] = [];
    let target: object | null = null, t = 0;
    const gl = {
        renderBufferDirect: (_c: unknown, _s: unknown, _g: unknown, _m: unknown, o: object) => { drawn.push(o); },
        compileAsync: (o: { traverse(f: (x: object) => void): void }) => new Promise<void>((ready) => { o.traverse((x) => compiled.push({ o: x, ready })); t += 3; }),
        getRenderTarget: () => target,
    };
    Object.assign(gl, over({ compiled, wait: (ms) => { t += ms; } }));
    const it = shadersAhead(gl as never, scene, () => t);
    /** which of them a frame draws */
    const frame = (...ms: Mesh[]) => { drawn.length = 0; for (const m of ms) (gl.renderBufferDirect as (...a: unknown[]) => void)(camera, scene, m.geometry, m.material, m, null); return [...drawn]; };
    return { scene, gl, it, frame, compiled, drawn, to: (x: object | null) => { target = x; }, wait: (ms: number) => { t += ms; } };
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
    it('tells what they cost: to ready, asking for one, the first picture with one and not the next', async () => {
        Object.assign(waits, { n: 0, ready: 0, ask: 0, draw: 0 });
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
        expect(waits).toEqual({ n: 1, beside: true, ready: 203, ask: 0, draw: 40 });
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

describe('large pictures', () => {
    /** The renderer with three.js' memory of what it has sent, and things with a picture of `size` px a side. */
    function pictured(...sizes: number[]) {
        const had = new Map<object, { __version?: number }>(), get = (o: object) => had.get(o) ?? had.set(o, {}).get(o)!;
        const s = made(() => ({ properties: { get } }));
        const ms = sizes.map((n) => { const t = new Texture({ width: n, height: n }); t.needsUpdate = true; return new Mesh(geo, new MeshStandardMaterial({ map: t })); });
        s.scene.add(...ms);
        const all = (hurry = false) => {
            s.it.frame(hurry);
            const out = s.frame(...ms);
            for (const m of out as Mesh<BoxGeometry, MeshStandardMaterial>[]) get(m.material.map!).__version = m.material.map!.version;
            return out.map((o) => ms.indexOf(o as never));
        };
        return { s, ms, all };
    }
    it('are sent one a frame, small ones all at once', async () => {
        const { s, ms, all } = pictured(1024, 1024, 64, 2048, 64);
        all();
        s.it.step(camera, 5);
        for (const c of s.compiled) c.ready();
        await Promise.resolve();
        expect(all()).toEqual([0, 2, 4]);
        expect(all()).toEqual([0, 1, 2, 4]);
        expect(all()).toEqual([0, 1, 2, 3, 4]);
        // one painted anew is there all the time
        ms[0]!.material.map!.needsUpdate = true;
        expect(all()).toEqual([0, 1, 2, 3, 4]);
    });
    it('are sent all together while nobody sees the town yet', async () => {
        const { s, all } = pictured(1024, 1024, 2048);
        all(true);
        s.it.step(camera, 5);
        for (const c of s.compiled) c.ready();
        await Promise.resolve();
        expect(all(true)).toEqual([0, 1, 2]);
    });
});
