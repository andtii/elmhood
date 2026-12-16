// @vitest-environment happy-dom
// A generated tile as the game makes it stands where three.js would have put it, through all that
// is shown and hidden in it as somebody walks about, and three.js doesn't go through it again.
import { expect, it, vi } from 'vitest';

// the tile's textures are painted on canvases at import; only where things stand matters here
vi.hoisted(() => {
    const noop = (): unknown => ctx;
    const ctx: unknown = new Proxy({}, {
        get: (_, k) => k === 'getImageData' || k === 'createImageData'
            ? (_x: number, _y: number, w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h })
            : k === 'measureText' ? () => ({ width: 1 }) : noop,
        set: () => true,
    });
    HTMLCanvasElement.prototype.getContext = (() => ctx) as unknown as HTMLCanvasElement['getContext'];
});
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { LOD, PerspectiveCamera, Scene, type Object3D } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { hallsOf } from '../hall/found.ts';
import { drawTile } from './madeTiles.ts';
import { fitTrees } from './nature/trees.ts';
import { detailLoaders, streetData } from './tileIndex.ts';
import { runSlots } from './slots.ts';
import { buildTile } from './tileMeshes.ts';

const read = (id: string, file: string) => JSON.parse(readFileSync(resolve(process.cwd(), `../../town/tiles/${id}/${file}`), 'utf8'));
const all = (root: Object3D) => { const l: Object3D[] = []; root.traverse((o) => { l.push(o); }); return l; };

// the station (tracks, platforms, lamps), the homes north-east of it (gardens, hedges, parking)
it.each(['+0_+0', '+2_+1'])('%s stands where three.js puts it', async (id) => {
    const t = read(id, 'tile.gen.json') as GenTile;
    streetData.set(id, read(id, 'streets.gen.json'));
    const frames = setInterval(() => runSlots(50), 1);
    const still = new Scene(), moving = new Scene(), tile = (await drawTile(t).finally(() => clearInterval(frames))).root;
    still.add(tile);
    moving.add(buildTile(t, new Set(detailLoaders.get(id)?.keys()), hallsOf(t).flatMap((h) => h.gaps ?? []), streetData.get(id)).root);
    const a = all(tile), b = all(moving.children[0]!), cx = (t.bounds.minX + t.bounds.maxX) / 2, cz = (t.bounds.minZ + t.bounds.maxZ) / 2;
    expect(a.length).toBeGreaterThan(20);
    expect(a.length).toBe(b.length);
    let off = 0;   // how many don't stand at the world's middle, where nothing could be wrong
    for (const [dx, dz] of [[0, 0], [60, -40], [-110, 90], [400, 0], [1500, 1500], [5, 5]] as const) {
        const eye = new PerspectiveCamera();
        eye.position.set(cx + dx, 150, cz + dz);
        eye.updateMatrixWorld();
        fitTrees(eye.position, true);
        for (const s of [still, moving]) {
            s.updateMatrixWorld();
            s.traverse((o) => { if ((o as LOD).isLOD) (o as LOD).update(eye); });
        }
        a.forEach((o, i) => {
            expect(o.name).toBe(b[i]!.name);
            if (Math.hypot(o.matrixWorld.elements[12]!, o.matrixWorld.elements[14]!) > 1) off++;
            const m = [...o.matrixWorld.elements], w = [...b[i]!.matrixWorld.elements];
            if (m.some((v, k) => v !== w[k])) expect(m, `${id} ${o.name}`).toEqual(w);
        });
    }
    expect(off).toBeGreaterThan(10);
    // and three.js lets it be
    const placed = vi.fn();
    for (const o of a) o.updateMatrix = placed;
    still.updateMatrixWorld(true);
    expect(placed).not.toHaveBeenCalled();
}, 40000);
