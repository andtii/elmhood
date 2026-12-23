import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tileId, tileOfWorld } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import { lineDist } from '../../../../../packages/protocol/src/segment.ts';
import file from '../../../../../town/path-lamps.gen.json' with { type: 'json' };
import { withPathLamps } from './pathLamps.ts';

describe('the lamps along the lit paths', () => {
    it('each stand by a path in a tile, none in a house, a street, the water or a tree (else: pnpm build-path-lamps)', () => {
        const wrong: string[] = [], tiles = new Map<string, GenTile>();
        for (const [x, z] of file.lamps as [number, number, number][]) {
            const { tx, ty } = tileOfWorld(x, z), id = tileId(tx, ty), f = join(import.meta.dirname, '../../../../../town/tiles', id, 'tile.gen.json'), say = (s: string) => wrong.push(`${x}, ${z}: ${s}`);
            if (!tiles.has(id) && !existsSync(f)) { say('no tile'); continue; }
            const t = tiles.get(id) ?? tiles.set(id, JSON.parse(readFileSync(f, 'utf8')) as GenTile).get(id)!, from = t.roads.filter((r) => !r.tunnel).map((r) => lineDist(r.pts, x, z) - r.width / 2);
            if (from.some((d) => d < 0.3)) say('in a way');
            if (t.buildings.some((b) => inRing(b.footprint, x, z))) say('in a house');
            if (t.areas.some((a) => a.kind === 'water' && inRing(a.ring, x, z))) say('in the water');
            if (t.trees.some((q) => Math.hypot(q[0]! - x, q[1]! - z) < 0.5)) say('in a tree');
        }
        expect(wrong).toEqual([]);
    });
    it('join the tile\'s own; a tile without any is the very same', () => {
        const [x, z] = file.lamps[0]!, { tx, ty } = tileOfWorld(x!, z!), t = { id: tileId(tx, ty), props: [{ id: 'n1', kind: 'bench', p: [0, 0] as [number, number] }] }, none = { id: '+99_+99', props: [] };
        expect(withPathLamps(t).props.map((p) => p.p)).toContainEqual([x, z]);
        expect(withPathLamps(t).props[0]).toBe(t.props[0]);
        expect(withPathLamps(none)).toBe(none);
    });
});
