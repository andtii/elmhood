// Finds ways to play one of bangolf's new holes (holes/hNN.ts), for whoever makes it:
//   node tools/scripts/minigolf-try.ts --hole 3                       from the tee: putts that go in, what can be set off, where one ends up
//   node tools/scripts/minigolf-try.ts --hole 3 --want drop           only putts that set off the switch `drop` (or `cup`), the surest first
//   node tools/scripts/minigolf-try.ts --hole 3 --from=0.4,5.1,66     from a lie (x, y and its state, as the workbench shows it)
//   node tools/scripts/minigolf-try.ts --hole 3 --play                how a child and a grown-up get on: strokes over 60 rounds of guessing
// `--t 0,12` the clock from..to (0 to 12), `--aim=-40,40` degrees, `--v 0.5,6.5`, `--fine` four times as many putts. It takes a quarter of a minute or so.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import type { Hole } from '../../apps/client/src/minigolf/course.ts';
import { shoot, V_MAX, type Shot } from '../../apps/client/src/minigolf/sim.ts';
import { remaining } from '../../apps/client/src/minigolf/solve.ts';

const { values: o } = parseArgs({ options: { hole: { type: 'string' }, want: { type: 'string' }, from: { type: 'string' }, t: { type: 'string', default: '0,12' }, aim: { type: 'string', default: '-180,180' }, v: { type: 'string', default: '0.4,6.5' }, fine: { type: 'boolean' }, play: { type: 'boolean' } } });
const n = Number(o.hole ?? 0), file = resolve(import.meta.dirname, '../../apps/client/src/minigolf/holes', n ? `h${String(n).padStart(2, '0')}.ts` : 'example.ts');
if (!existsSync(file)) throw new Error(`--hole ${n}: there is no ${file}`);
const h = ((await import(pathToFileURL(file).href)) as { default: Hole }).default;
const pair = (s: string) => s.split(',').map(Number) as [number, number];
const [x, y, s] = o.from ? o.from.split(',').map(Number) as [number, number, number?] : [...h.tee, 0];
const deg = (a: number) => `${((a * 180) / Math.PI).toFixed(1)}°`;

if (o.play) { play(); process.exit(); }

const [t0, t1] = pair(o.t), [a0, a1] = pair(o.aim), [v0, v1] = pair(o.v), more = o.fine ? 2 : 1;
const moving = !!(h.movers?.length || h.rides?.length || h.pads?.length), A = Math.min(120, Math.ceil((a1 - a0) / 1.5)) * more, V = 20 * more, T = moving ? Math.max(1, Math.ceil((t1 - t0) / 2)) : 1;
type Try = { aim: number; v: number; t: number; shot: Shot; set: string[] };
const all: Try[] = [];
for (let k = 0; k < T; k++) for (let i = 0; i < A; i++) for (let j = 0; j < V; j++) {
    const aim = ((a0 + ((a1 - a0) * i) / A) * Math.PI) / 180, v = v0 + ((v1 - v0) * (j + 1)) / V, t = t0 + ((t1 - t0) * k) / T, shot = shoot(h, x, y, aim, v, t, s);
    all.push({ aim, v, t, shot, set: [...(shot.holed ? ['cup'] : []), ...new Set(shot.events.flatMap((e) => (e.k === 'on' && e.id ? [e.id] : [])))] });
}
/** How many of nine putts nearly like it do the same. */
const sure = (a: Try, want: string) => { let k = 0; for (const da of [-0.0087, 0, 0.0087]) for (const dv of [-0.02, 0, 0.02]) { const r = shoot(h, x, y, a.aim + da, a.v * (1 + dv), a.t + da * 10, s); if (want === 'cup' ? r.holed : r.events.some((e) => e.k === 'on' && e.id === want)) k++; } return k; };
const line = (a: Try) => `{ aim: ${a.aim.toFixed(4)}, v: ${a.v.toFixed(3)}, t: ${a.t.toFixed(2)} }  ${deg(a.aim)}  -> ${a.shot.holed ? 'IN' : a.shot.water ? 'lost' : `(${a.shot.x.toFixed(2)}, ${a.shot.y.toFixed(2)}) state ${a.shot.s}, ${remaining(h, a.shot.x, a.shot.y, a.shot.s).toFixed(1)} m left`} after ${a.shot.time.toFixed(1)} s${a.set.length ? `  [${a.set.join(', ')}]` : ''}`;
console.log(`hole ${h.n}, ${h.name}: ${all.length} putts from (${x}, ${y}) state ${s ?? 0}; lost ${((all.filter((a) => a.shot.water).length / all.length) * 100).toFixed(0)} %`);
const count = new Map<string, number>();
for (const a of all) for (const k of a.set) count.set(k, (count.get(k) ?? 0) + 1);
for (const [k, c] of count) console.log(`  ${k}: ${c} putts (${((c / all.length) * 100).toFixed(1)} %)`);
for (const want of o.want ? [o.want] : ['cup']) {
    const good = all.filter((a) => a.set.includes(want)), pick = good.length > 160 ? good.filter((_, i) => i % Math.ceil(good.length / 160) === 0) : good;
    console.log(`the surest that ${want === 'cup' ? 'go in' : `set off ${want}`} (of nine nearly like it):`);
    for (const [a, k] of pick.map((a) => [a, sure(a, want)] as const).sort((p, q) => q[1] - p[1] || (o.want && o.want !== 'cup' ? remaining(h, p[0].shot.x, p[0].shot.y, p[0].shot.s) - remaining(h, q[0].shot.x, q[0].shot.y, q[0].shot.s) : 0)).slice(0, 12)) console.log(`  ${k}/9 ${line(a)}`);
}
if (!o.want) {
    console.log('the furthest along that lie still:');
    const got: Try[] = [];
    for (const a of all.filter((q) => !q.shot.holed && !q.shot.water).sort((p, q) => remaining(h, p.shot.x, p.shot.y, p.shot.s) - remaining(h, q.shot.x, q.shot.y, q.shot.s))) { if (got.some((q) => Math.hypot(q.shot.x - a.shot.x, q.shot.y - a.shot.y) < 0.25)) continue; got.push(a); if (got.length >= 8) break; }
    for (const a of got) console.log(`  ${line(a)}`);
}

/** Players who look at the hole, choose about right and hit about so: a child's hand and a grown-up's. */
function play() {
    let seed = 11;
    const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647, wobble = () => (next() + next() + next()) * 2 / 3 - 1;
    for (const [who, looks, da, dv] of [['a child', 14, 0.07, 0.16], ['a grown-up', 60, 0.025, 0.06]] as const) {
        const strokes: number[] = [];
        for (let k = 0; k < 60; k++) {
            let [px, py] = h.tee, ps = 0, at = next() * 60, m = 0;
            while (m < 7) {
                let best = { aim: 0, v: 1, r: Infinity };
                for (let i = 0; i < looks; i++) { const aim = next() * 2 * Math.PI, v = 0.4 + (V_MAX - 0.4) * next() ** 1.4, r = shoot(h, px, py, aim, v, at, ps), left = r.holed ? 0 : r.water ? 99 : remaining(h, r.x, r.y, r.s); if (left < best.r) best = { aim, v, r: left }; }
                const r = shoot(h, px, py, best.aim + wobble() * da, Math.min(V_MAX, best.v * (1 + wobble() * dv)), at + wobble() * 0.2, ps);
                m++; at += r.time + 3;
                if (r.holed) break;
                if (r.water) m++; else { px = r.x; py = r.y; ps = r.s; }
            }
            strokes.push(Math.min(7, m));
        }
        const by = [1, 2, 3, 4, 5, 6, 7].map((k) => `${k}: ${strokes.filter((q) => q === k).length}`).join('  ');
        console.log(`${who}: ${(strokes.reduce((a, b) => a + b, 0) / strokes.length).toFixed(1)} strokes on average (par ${h.par}); ${by}`);
    }
}
