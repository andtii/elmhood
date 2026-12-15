// A load test against the game server on this computer (`pnpm run server`, with JOIN_KEY as here):
// the same players as an admin starts on /admin/ (docs/design/load-test.md).
//
//   JOIN_KEY=dev pnpm load --players 50 --minutes 2 --where torget [--arrive <s>] [--no-guard] [--json <file>]
//
// --where: spread, torget, station. Never against elmhood.com: there it is started on the page.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { estimate, readSetup, type Row } from '../../packages/load/src/index.ts';
import { parseWorktreeInfo, portsFor, WORKTREE_FILE } from './lanes.ts';
import { localLeader } from './loadlocal.ts';
import { buildLoadTown } from './loadtown.ts';

const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? undefined : process.argv[i + 1]; };
const ROOT = resolve(import.meta.dirname, '..', '..'), file = join(ROOT, WORKTREE_FILE);
const ports = (existsSync(file) && parseWorktreeInfo(readFileSync(file, 'utf8'))) || portsFor(0);
const key = process.env.JOIN_KEY ?? (existsSync(join(ROOT, 'server/.env')) ? /^JOIN_KEY=(.+)$/m.exec(readFileSync(join(ROOT, 'server/.env'), 'utf8'))?.[1]?.trim() : undefined);
if (!key) { console.error('Set JOIN_KEY, the same as the server has (or in server/.env).'); process.exit(2); }

const minutes = Number(arg('minutes') ?? 1), players = Number(arg('players') ?? 10);
const setup = readSetup({ name: 'pnpm load', players, minutes, arrive: Number(arg('arrive') ?? Math.min(15, minutes * 20)), at: arg('where') ?? 'spread', guard: !process.argv.includes('--no-guard') });
if (typeof setup === 'string') { console.error(setup); process.exit(2); }

const town = buildLoadTown(ROOT), leader = localLeader({ port: Number(process.env.ELMHOOD_SERVER_PORT ?? ports.serverPort), key, town: () => town });
const no = await leader.start(setup, 'pnpm load', '');
if (no) { console.error(no); process.exit(1); }
process.on('SIGINT', () => void leader.end('asked', 'Avbrutet.'));
console.log(`${players} players, ${minutes} min, ${setup.at}; at most ${estimate(setup).gigabytes.toFixed(2)} GB`);
console.log('   s  in  lost  kB/s to one  from one | snapshots late ms half  95 % | own 95 % | gap ms  work mean  max  late % | MB  cores');
const line = (r: Row) => console.log([
    String(r.at).padStart(4), String(r.here).padStart(3), String(r.lost).padStart(5), (r.down / 1000).toFixed(1).padStart(12), (r.up / 1000).toFixed(1).padStart(9),
    String(r.half).padStart(26), String(r.late).padStart(5), String(r.own).padStart(10), r.gap.toFixed(0).padStart(8), r.work.toFixed(1).padStart(10), r.workMax.toFixed(1).padStart(5),
    (r.lates * 100).toFixed(1).padStart(7), (r.mem / 1048576).toFixed(0).padStart(6), r.cpu.toFixed(3).padStart(6),
].join(' '));
for (let shown = 0; ;) {
    await new Promise((r) => setTimeout(r, 500));
    const v = await leader.view();
    for (; shown < v.run!.rows.length; shown++) line(v.run!.rows[shown]!);
    if (v.going) continue;
    const r = v.run!;
    console.log(`Stopped: ${r.text} Left: ${r.left}. Sent ${(r.sent / 1e9).toFixed(3)} GB. Snapshots late: half ${r.half} ms, 95 % ${r.late} ms, 99 % ${r.latest} ms.${r.slow ? ' The test itself did not keep up.' : ''}${r.errors ? ` Refused ${r.errors} times: ${r.error}.` : ''}${r.first ? ` First strained at ${r.first.at} s with ${r.first.here} players: ${r.first.text}.` : ''}`);
    const out = arg('json');
    if (out) writeFileSync(out, JSON.stringify(r));
    process.exit(r.left === 0 ? 0 : 1);
}
