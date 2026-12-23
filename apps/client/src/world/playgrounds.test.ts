import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PLAY_KINDS, type GenTile } from '@elmhood/town-kit';
import { inRing } from '../../../../packages/protocol/src/ring.ts';
import { lineDist } from '../../../../packages/protocol/src/segment.ts';
import play from '../../../../town/play.gen.json' with { type: 'json' };
import { scattered } from './nature/clearings.ts';
import { playBenches, playOf } from './playgrounds.ts';
import { tileId, tileOfWorld } from '@elmhood/protocol';

const all = play.grounds.flatMap((g) => g.things.map((t) => ({ of: g.id, kind: t[0] as string, x: t[1] as number, z: t[2] as number })));

describe('the playgrounds of the kommun', () => {
    it('have only things there are, each on a tile, none in a house, a street, the water or a tree (else: pnpm build-play)', () => {
        const wrong: string[] = [];
        for (const { of, kind, x, z } of all) {
            const { tx, ty } = tileOfWorld(x, z), id = tileId(tx, ty), file = join(import.meta.dirname, '../../../../town/tiles', id, 'tile.gen.json');
            if (kind !== 'bench' && !(PLAY_KINDS as readonly string[]).includes(kind)) wrong.push(`${of}: a ${kind}`);
            if (!existsSync(file)) { wrong.push(`${of}: no tile ${id}`); continue; }
            const t = JSON.parse(readFileSync(file, 'utf8')) as GenTile;
            if (t.buildings.some((b) => inRing(b.footprint, x, z))) wrong.push(`${of}: ${kind} in a house`);
            if (t.roads.some((r) => !r.tunnel && lineDist(r.pts, x, z) < r.width / 2 + 0.5)) wrong.push(`${of}: ${kind} in a street`);
            if (t.areas.some((a) => a.kind === 'water' && inRing(a.ring, x, z))) wrong.push(`${of}: ${kind} in the water`);
            if (t.trees.some((q) => !scattered(q[3]) && Math.hypot(q[0]! - x, q[1]! - z) < 0.8)) wrong.push(`${of}: ${kind} in a tree`);
        }
        expect(wrong).toEqual([]);
    });
    it('are told by the tile, the benches among its own', () => {
        const [b] = all.filter((t) => t.kind === 'bench'), { tx, ty } = tileOfWorld(b!.x, b!.z), id = tileId(tx, ty);
        expect(playOf(id).length).toBeGreaterThan(playBenches(id).length);
        expect(playBenches(id).map((q) => q.p)).toContainEqual([b!.x, b!.z]);
        expect(playOf('+99_+99')).toEqual([]);
    });
});
