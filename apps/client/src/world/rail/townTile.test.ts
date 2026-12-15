// @vitest-environment happy-dom
// A town's tile as the game makes it, before and after its town's tracks have come (towns.ts).
import { expect, it, vi } from 'vitest';

// the tile's textures are painted on canvases at import; only its track matters here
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
import type { GenTile } from '@elmhood/town-kit';
import { buildTile } from '../tileMeshes.ts';
import { rail } from './railData.ts';
import { townRails, tracksOf } from './towns.ts';

it('a town\'s tile never draws Älmhult\'s graph, loaded or not', async () => {
    expect(tracksOf('+0_+0', 0, 0)).toBe(rail);
    expect(tracksOf('+19_+36', 19, 36)).toBeNull();
    const t = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/tiles/+19_+36/tile.gen.json'), 'utf8')) as GenTile, railways = () => {
        const objs = buildTile(t, new Set());
        const n = objs.root.children.filter((o) => o.name === 'railway').length;
        objs.dispose();
        return n;
    };
    expect(railways()).toBe(0);
    const told: string[] = [];
    townRails.late = (id) => told.push(id);
    await townRails.fetch('dio');
    await new Promise((r) => setTimeout(r));
    townRails.late = null;
    expect(told).toEqual(['+19_+36']);
    expect(railways()).toBe(1);
});
