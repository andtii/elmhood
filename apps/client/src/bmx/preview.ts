// bmx.html: the factory by itself, without the town round it, to try it in dev (?grad=low for the tablet's picture, ?andra=10
// for ten made-up riders who tell of themselves as real ones do).
import '../games/gamebar.css';
import { startMusic } from '../portalgame/music.ts';
import { openBmx } from './game.ts';
import { Level, WING, placeAt } from './level.ts';
import { EVERY, told, type Net } from './live.ts';
import { DT, NO_INPUT, newRider, step, type Event } from './sim.ts';
import type { Grade } from './view/scene.ts';

const q = new URLSearchParams(location.search);
function madeUp(n: number): Net {
    const level = new Level(), ev: Event[] = [], all = Array.from({ length: n }, (_, i) => { const r = newRider(i % 2 ? { x: -44 + i * 2, y: 22.5, z: -6 + i, yaw: 1.5 } : { x: 14 + i, y: WING.floor, z: 30 + i * 3, yaw: 0 }); r.v = 5; return { id: i + 1, pid: `p${i * 7}`, name: `Åkare ${i + 1}`, r, samples: [] as { t: number; e: { ride?: string } }[], turn: 0 }; });
    setInterval(() => { const now = performance.now(); for (const o of all) { if (Math.random() < 0.06) o.turn = Math.random() * 1.6 - 0.8; const stuck = o.r.still > 1 || (o.r.v < 1 && !o.r.air); for (let t = 0; t < EVERY / 1000; t += DT) step(level, o.r, { ...NO_INPUT, lean: o.r.v < 8 ? 1 : 0, steer: stuck ? 1 : o.turn }, ev); ev.length = 0; if (placeAt(o.r.y, o.r.z) === 4 && o.r.z > 130) o.turn = 1; o.samples.push({ t: now + 40, e: { ride: told(o.r, o.r.v < 8, 0, now, true) } }); if (o.samples.length > 12) o.samples.shift(); } }, EVERY);
    return { online: () => true, others: () => all };
}
const net = q.has('andra') ? madeUp(Number(q.get('andra'))) : null, go = () => { const g = openBmx(startMusic('bmx', 'elmhood:bmx-volym'), () => go(), (q.get('grad') as Grade | null) ?? undefined, net); (window as unknown as { __bmx: unknown }).__bmx = g.probe; }; go();
