import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MeshBuilder } from './mesh-builder.ts';
import { PLAY_KINDS, PLAY_ROOM, playThing } from './play.ts';

const made = (kind: (typeof PLAY_KINDS)[number], angle = 0) => { const m = new MeshBuilder(), solid = new MeshBuilder(); playThing({ m, solid, y: () => 100, month: 6 }, kind, 10, 20, angle); return { m, solid }; };

for (const kind of PLAY_KINDS) test(`${kind}: inside its room, solid, on the ground and not dear`, () => {
    const { m, solid } = made(kind), [u, v] = PLAY_ROOM[kind];
    assert.ok(m.triangles < 420, `${m.triangles} triangles`);
    for (const b of [m, solid]) {
        const p = b.trimesh().vertices;
        let low = Infinity;
        for (let i = 0; i < p.length; i += 3) {
            assert.ok(Math.abs(p[i]! - 10) < u && Math.abs(p[i + 2]! - 20) < v, `${p[i]! - 10}, ${p[i + 2]! - 20}`);
            low = Math.min(low, p[i + 1]!);
        }
        // (a foot in the ground, as it isn't level)
        assert.ok(low < 100 && low > 99.6, `from ${low}`);
    }
});
test('the same each time', () => assert.deepEqual([...made('tower', 1).m.trimesh().vertices], [...made('tower', 1).m.trimesh().vertices]));
