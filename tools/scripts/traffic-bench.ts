// What car traffic costs a client per frame, without a browser: the real town's traffic around
// the station is simulated as the server does, one client's view follows it, and each "frame"
// does what the client does: every car's drawn pose and lights (CarView.pose, signals), every car's exact place for
// the animals (CarView.exact), and keepClear for 20 animals.
//
//   node tools/scripts/traffic-bench.ts [--frames 3000] [--busy 1]
import { readFileSync } from 'node:fs';
import { buildGraph, type RoadsJson } from '../../packages/traffic/src/graph.ts';
import { Traffic, type Spot } from '../../packages/traffic/src/sim.ts';
import { CarView, type CarPose } from '../../packages/traffic/src/view.ts';
import { keepClear, type Passing, type XZ } from '../../apps/client/src/wildlife/herds.ts';

const argv = process.argv.slice(2);
const FRAMES = Number(argv[argv.indexOf('--frames') + 1] || 3000);
const root = new URL('../../', import.meta.url);
const g = buildGraph(JSON.parse(readFileSync(new URL('town/roads.gen.json', root), 'utf8')) as RoadsJson);
const tr = new Traffic(g, 7);
tr.fixedBusy = Number(argv[argv.indexOf('--busy') + 1] || 1); // the rush hour unless --busy says otherwise
const me: Spot = { id: 1, x: 60, z: -40, vx: 0, vz: 0 };
const view = new CarView(g);
let now = 1.8e12;
let tickMs = 0, ticks = 0;
for (let i = 0; i < 1200; i++) { // two minutes at 10 Hz
    now += 100;
    const t0 = performance.now();
    tr.step(now, [me]);
    if (i >= 600) { tickMs += performance.now() - t0; ticks++; }
    for (const b of tr.batches([me])) view.apply(b.list, b.gone, now);
}
const pose: CarPose = { x: 0, z: 0, yaw: 0, v: 0, kind: 0, len: 0 };
const cars: Passing[] = [];
const out: XZ = [0, 0];
let sink = 0;
const ids = [...view.cars.keys()];
const t0 = performance.now();
for (let f = 0; f < FRAMES; f++) {
    const t = now + f * 16.7;
    let n = 0;
    for (const id of ids) {
        if (view.pose(id, t, pose)) sink += pose.x + view.signals(id, pose.v);
        if (view.exact(id, t, pose)) {
            if (n === cars.length) cars.push({ x: 0, z: 0, hx: 0, hz: -1, len: 0 });
            const c = cars[n++];
            c.x = pose.x; c.z = pose.z; c.hx = -Math.sin(pose.yaw); c.hz = -Math.cos(pose.yaw); c.len = pose.len;
        }
    }
    for (let a = 0; a < 20; a++) { keepClear(60 + a * 7, -40 - a * 3, cars, n, out); sink += out[0]; }
}
const per = (performance.now() - t0) / FRAMES;
console.log(`server tick (node): ${(tickMs / ticks).toFixed(3)} ms with ${tr.cars.size} cars in town`);
console.log(`client frame: ${ids.length} cars known, ${(per * 1000).toFixed(0)} µs per frame (poses and lights for drawing + exact places + 20 animals)${sink === 1 ? '' : ''}`);
