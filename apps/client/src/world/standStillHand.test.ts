// @vitest-environment happy-dom
// Hand-made content stands still in the picture but for what moves in it (standStill.ts, Tile.tsx): every hand-made tile
// and building, made as the game does and left to run through a day, stands where three.js would have put it.
import { expect, it, vi } from 'vitest';

const frames = vi.hoisted(() => {
    // nothing is painted: only where things stand matters here
    const any: object = new Proxy(function () { /* a canvas */ }, { get: (_t, k) => (k === 'width' ? 50 : k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4 * 512 * 512) : any), set: () => true, apply: () => any });
    HTMLCanvasElement.prototype.getContext = (() => any) as never;
    return [] as ((state: object, dt: number) => void)[];
});
vi.mock('@sigx/three', async (real) => ({ ...await real<object>(), useFrame: (cb: (typeof frames)[0]) => { frames.push(cb); } }));

import { readFileSync } from 'node:fs';
import { Group, Matrix4, Mesh, type Object3D, PerspectiveCamera } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { environment } from '../sky/environment.ts';
import { me } from '../state.ts';
import { runSlots } from './slots.ts';
import { standStillUnlessMoved } from './standStill.ts';

/** What in `root` isn't drawn where it is: its name, or its parent's. */
function astray(root: Object3D): string[] {
    const wrong: string[] = [], at = new Map<Object3D, Matrix4>();
    root.traverse((o) => {
        const own = new Matrix4().compose(o.position, o.quaternion, o.scale);
        const w = o.parent && at.has(o.parent) ? new Matrix4().multiplyMatrices(at.get(o.parent)!, own) : own;
        at.set(o, w);
        if (!w.equals(o.matrixWorld)) wrong.push(o.name || `${o.type} in ${o.parent?.name || o.parent?.type}`);
    });
    return wrong;
}

it('is placed anew when something comes, and when something moves', () => {
    const root = new Group(), arm = new Group(), hand = new Mesh(), box = new Mesh();
    arm.add(hand); root.add(arm, box);
    const look = standStillUnlessMoved(root);
    arm.position.set(1, 2, 3); box.position.x = 5;
    root.updateMatrixWorld();
    expect(astray(root)).toEqual([]);
    const placed = vi.spyOn(box, 'updateMatrix');
    root.updateMatrixWorld(); look(); root.updateMatrixWorld();
    expect(placed).not.toHaveBeenCalled();
    // it moves: after a look it follows, for every picture
    arm.rotation.z = 1;
    root.updateMatrixWorld();
    expect(astray(root)).toEqual(['Group in Group', 'Mesh in Group']);
    look();
    for (const a of [1, 1.5, 2]) { arm.rotation.z = a; root.updateMatrixWorld(); expect(astray(root)).toEqual([]); }
    expect(placed).not.toHaveBeenCalled();
    // something new, deep in it, is there in the next picture
    const late = new Mesh(); late.position.y = 9;
    box.add(late);
    root.updateMatrixWorld();
    expect(astray(root)).toEqual([]);
    arm.rotation.z = 3;
    root.updateMatrixWorld();
    expect(astray(root)).toEqual([]);
});

it('every hand-made tile and building stands where three.js would put it, all day', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', () => new Promise(() => { /* no server */ }));
    const wrong: string[] = [], failed: string[] = [], turned = new Set<string>();
    let looked = 0;
    const tiles = new Map<string, GenTile>();
    const read = (id: string) => { if (!tiles.has(id)) { tiles.clear(); tiles.set(id, JSON.parse(readFileSync(`../../town/tiles/${id}/tile.gen.json`, 'utf8')) as GenTile); } return tiles.get(id)!; };
    const files = import.meta.glob<{ default: { __setup(ctx: object): () => unknown } }>(['../../../../town/tiles/*/buildings/*/building.tsx', '../../../../town/tiles/*/tile.tsx']);
    for (const [path, load] of Object.entries(files)) {
        const [, id, bid] = path.match(/tiles\/([^/]+)\/(?:buildings\/([^/]+)\/)?/)!, t = read(id!), gen = t.buildings.find((b) => b.id === bid);
        if (bid && !gen) continue;
        const ground = gen?.base ?? t.terrain[0]!.heights[0]!, heightAt = () => ground, gone: (() => void)[] = [], root = new Group();
        const at = gen ? gen.footprint[0]! : [(t.bounds.minX + t.bounds.maxX) / 2, (t.bounds.minZ + t.bounds.maxZ) / 2];
        me.position.set(at[0]!, ground, at[1]!);
        frames.length = 0;
        try {
            const ctx = { props: gen ? { gen, heightAt } : { tile: t, heightAt, topAt: heightAt }, onUnmounted: (f: () => void) => { gone.push(f); }, onMounted: (f: () => void) => { f(); }, signal: <T>(v: T) => v };
            const seen = (v: unknown): void => { const n = v as { props?: { object?: Object3D; children?: unknown }; children?: unknown } | unknown[] | null; if (Array.isArray(n)) n.forEach(seen); else if (n && typeof n === 'object') { if (n.props?.object) root.add(n.props.object); seen(n.children ?? n.props?.children); } };
            const draw = (await load()).default.__setup(ctx);
            seen(draw());
        } catch (e) { failed.push(`${id} ${bid ?? 'tile'}: ${String(e).slice(0, 90)}`); continue; }
        const look = standStillUnlessMoved(root), before = new Map<Object3D, string>();
        root.updateMatrixWorld();
        for (const hour of [3, 9.3, 14.7, 21.1]) {
            Object.assign(environment, { hour });
            for (let i = 0; i < 6; i++) { runSlots(1e6); await vi.advanceTimersByTimeAsync(5000); for (const f of frames) f({}, 1); }
            root.traverse((o) => { (o as Mesh).onBeforeRender?.call(o, ...([{}, {}, new PerspectiveCamera(), {}, {}, {}] as unknown as Parameters<Object3D['onBeforeRender']>)); });
            look();
            root.updateMatrixWorld();
            root.traverse((o) => {
                const is = o.matrixWorld.elements.join();
                if ((before.get(o) ?? is) !== is) turned.add(`${id} ${bid ?? 'tile'}`);
                before.set(o, is);
            });
            for (const w of astray(root)) wrong.push(`${id} ${bid ?? 'tile'}: ${w}`);
        }
        looked++;
        for (const f of gone) f();
    }
    vi.useRealTimers();
    vi.unstubAllGlobals();
    expect(failed).toEqual([]);
    expect(looked).toBeGreaterThan(300);
    // the clock's hands by the museum: else this wouldn't have seen anything move
    expect([...turned]).toContain('-1_+0 tile');
    expect(wrong).toEqual([]);
}, 240_000);
