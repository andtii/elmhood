// Checks car traffic on a running server without a browser: joins as a player standing still,
// compares the server's road graph hash with this checkout's town/roads.gen.json, and checks the
// cars it is sent (known lanes, poses near the player, bytes per second).
//
//   node tools/scripts/traffic-live.ts [--url https://elmhood.com] [--at x,z] [--seconds 20]
//
// With no --url it uses this checkout's dev server port (.worktree.json).
import { readFileSync } from 'node:fs';
import { buildGraph, type RoadsJson } from '../../packages/traffic/src/graph.ts';
import { CarView, type CarPose } from '../../packages/traffic/src/view.ts';
import { decodeCars, type CarsMsg } from '../../packages/protocol/src/cars.ts';
import { PROTOCOL_VERSION } from '../../packages/protocol/src/messages.ts';

const argv = process.argv.slice(2);
const opt = (name: string) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
const root = new URL('../../', import.meta.url);
let url = opt('--url');
if (!url) {
    const info = JSON.parse(readFileSync(new URL('.worktree.json', root), 'utf8')) as { serverPort: number };
    url = `http://localhost:${info.serverPort}`;
}
const wsUrl = url.replace(/^http/, 'ws').replace(/\/$/, '') + '/ws';
const [AX, AZ] = (opt('--at') ?? '60,-40').split(',').map(Number);
const SECONDS = Number(opt('--seconds') ?? 20);

const g = buildGraph(JSON.parse(readFileSync(new URL('town/roads.gen.json', root), 'utf8')) as RoadsJson);
const view = new CarView(g);
let roads = -1, offset = 0, msgs = 0, bytes = 0, segs = 0, badLane = 0, id = -1;
const ids = new Set<number>();

const ws = new WebSocket(wsUrl);
const state = () => ws.send(JSON.stringify({ type: 'state', state: { kind: 'player', x: AX, y: 150, z: AZ, yaw: 0, vx: 0, vy: 0, vz: 0, anim: 'idle' } }));
let timer: ReturnType<typeof setInterval> | undefined;
ws.onopen = () => ws.send(JSON.stringify({ type: 'hello', name: 'traffic-check', version: PROTOCOL_VERSION }));
ws.onmessage = (ev) => {
    const text = String(ev.data);
    const m = JSON.parse(text) as { type: string; id?: number; roads?: number; now?: number } & CarsMsg;
    if (m.type === 'welcome') {
        id = m.id ?? -1; roads = m.roads ?? 0;
        state(); timer = setInterval(state, 100);
    } else if (m.type === 'cars') {
        msgs++; bytes += text.length;
        offset = m.t - Date.now(); // the server time, as near as a message's travel allows
        const list = decodeCars(m);
        for (const s of list) { segs++; ids.add(s.id); if (!(s.lane >= 0 && s.lane < g.paths.length)) badLane++; }
        view.apply(list, m.gone, m.t);
    }
};
ws.onerror = (e) => { console.error('traffic-live: socket error', (e as ErrorEvent).message ?? ''); };

await new Promise((done) => setTimeout(done, SECONDS * 1000));
clearInterval(timer);
ws.close();

const pose: CarPose = { x: 0, z: 0, yaw: 0, v: 0, kind: 0, len: 0 };
const now = Date.now() + offset;
let shown = 0, nearest = Infinity, farthest = 0;
for (const c of ids) {
    if (!view.exact(c, now, pose)) continue;
    shown++;
    const d = Math.hypot(pose.x - AX, pose.z - AZ);
    nearest = Math.min(nearest, d); farthest = Math.max(farthest, d);
}
console.log(`server ${wsUrl}, player ${id} at ${AX},${AZ} for ${SECONDS} s`);
console.log(`road graph: server ${roads}, this checkout ${g.hash} (${g.paths.length} lane paths): ${roads === g.hash ? 'same' : 'DIFFERENT'}`);
console.log(`cars: ${msgs} messages, ${segs} segments, ${ids.size} cars, ${(bytes / SECONDS).toFixed(0)} B/s; ${badLane} unknown lanes`);
if (shown) console.log(`now: ${shown} cars posed, nearest ${nearest.toFixed(0)} m, farthest ${farthest.toFixed(0)} m from the player`);
const ok = roads === g.hash && ids.size > 0 && badLane === 0;
console.log(ok ? 'OK: the server sends cars on the same road graph' : 'FAIL');
process.exit(ok ? 0 : 1);
