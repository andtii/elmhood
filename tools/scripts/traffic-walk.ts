// Where a load test's players walk, 15 times a second, for server/tests/traffic.bench.velt: the same
// walks every time, so two versions of the traffic can be held against each other.
//
//   node tools/scripts/traffic-walk.ts --players 50 --seconds 180 --out /tmp/walk50.json [--where torget]
//   cd server && velt build --release tests/traffic.bench.velt -o /tmp/bench && /tmp/bench /tmp/walk50.json
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { TestPlayer, type Around } from '../../packages/load/src/player.ts';
import { GATHERED, PLACES } from '../../packages/load/src/setup.ts';
import { readTownFile } from '../../packages/load/src/town.ts';
import { Router } from '../../packages/walk/src/net.ts';
import { opt } from './args.ts';
import { buildLoadTown } from './loadtown.ts';

const PLAYERS = Number(opt('players') ?? 50), SECONDS = Number(opt('seconds') ?? 180), HZ = 15;
const around: Around = opt('where') === 'torget' ? { ...PLACES.torget, r: GATHERED } : null;
const town = readTownFile(buildLoadTown(resolve(import.meta.dirname, '..', '..')));
const ways = { town, walk: new Router(town.walk), ride: new Router(town.ride) };
const players = Array.from({ length: PLAYERS }, (_, i) => new TestPlayer(`walk ${i}`, ways, around, i));
const away = players.map(() => 0);
/** x, z, vx, vz of every player at every step; x 1e6: away */
const at: number[] = [];
const r3 = (v: number) => Math.round(v * 1000) / 1000;
const last = players.map(() => [1e6, 0, 0, 0]);
for (let k = 0; k < SECONDS * HZ; k++) players.forEach((p, i) => {
    if (away[i]! > 0) {
        away[i]! -= 1 / HZ;
        if (away[i]! <= 0) p.again();
    } else {
        const s = p.step(1 / HZ);
        if (s.away) { away[i] = s.away; last[i] = [1e6, 0, 0, 0]; }
        for (const m of s.send) if (m.type === 'state' || m.type === 'teleport') last[i] = [r3(m.state.x), r3(m.state.z), r3(m.state.vx), r3(m.state.vz)];
    }
    at.push(...last[i]!);
});
const out = opt('out');
if (!out) throw new Error('--out <file>');
writeFileSync(out, JSON.stringify({ players: PLAYERS, steps: SECONDS * HZ, at }));
console.log(`${PLAYERS} players, ${SECONDS} s: ${out}`);
