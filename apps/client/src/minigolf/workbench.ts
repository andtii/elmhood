// One hole at a time without the town, the server or a round: /bangolf.html?hole=3 in `pnpm dev` (not in
// the build). The very view, ball and clock of the game, so what is right here is right there. Drag or
// ← → aims, ↑ ↓ sets the strength, Space hits, V looks from above, N and P change hole.
// `window.bench` is for pictures (tools/scripts/minigolf-shots.ts): still(…) draws one exact moment.
import { PerspectiveCamera, Scene, WebGLRenderer, ACESFilmicToneMapping, PCFShadowMap } from 'three';
import { HOLES as COURSE } from './holes.ts';
import example from './holes/example.ts';
import exampleLook from './holes/example.look.ts';
import { floorAt, lieHeight, pathAt, putting, shoot, speedOf, type Sample } from './sim.ts';
import { controls, mini } from './store.ts';
import { table } from './view.ts';
import { lookOf, type Look } from './look.ts';
import { soundOf, sounds } from './sound.ts';
import { playing, type Playing } from './tempo.ts';
import { ambienceBus } from '../ambience/bus.ts';
import { keepAudioRunning } from '../voice/unlock.ts';

/** The course, and after it the example of every piece (`?hole=0`). */
const HOLES = [...COURSE, example];
const q = new URLSearchParams(location.search);
const el = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!;
const canvas = el<HTMLCanvasElement>('canvas'), say = el('#say'), power = el<HTMLInputElement>('#power');
const gl = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
gl.toneMapping = ACESFilmicToneMapping;
gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap;
const town = new Scene(), eye = new PerspectiveCamera();
const fit = () => { gl.setPixelRatio(Math.min(2, devicePixelRatio)); gl.setSize(innerWidth, innerHeight, false); };
fit(); addEventListener('resize', fit);
// the sounds, as loud as in the town (there Ambience.tsx opens them)
ambienceBus().master.gain.value = 1; keepAudioRunning(ambienceBus().ac);

/** A moment of a putt on a hole: the clock when it is hit, the lie (and its state), the putt, seconds since. `fly`: that far into the opening flight. */
export type Still = { hole: number; t: number; x?: number; y?: number; s?: number; aim?: number; v?: number; after?: number; survey?: boolean; fly?: number };

const looks = new Map<number, Look | null>(), PINK = '#ff5aa5';
let k = (Number(q.get('hole') ?? 1) + 18) % 19, view: ReturnType<typeof table> | null = null;
let x = 0, y = 0, s = 0, n = 0, putt: Playing | null = null, over = 0, lag = 0, held = false, was = performance.now();
const clock = () => (Date.now() / 1000) % 86400;
async function open(i: number) {
    k = (i + HOLES.length) % HOLES.length;
    const h = HOLES[k]!;
    if (!looks.has(k)) looks.set(k, h === example ? exampleLook : await lookOf(h.n));
    view?.dispose();
    view = table(gl, town, h, looks.get(k));
    sounds.warm();
    [x, y] = h.tee; s = 0; n = 0; putt = null;
}
void open(k);
const lying = (): Sample => ({ t: 0, x, y, z: lieHeight(HOLES[k]!, x, y, s), hidden: false });
function hit() {
    if (putt || !view) return;
    n++;
    sounds.putt(mini.power);
    view.event('hit', x, y, lying().z);
    putt = playing(putting(HOLES[k]!, x, y, controls.aim, speedOf(mini.power), clock() - lag, s), performance.now(), mini.survey ? [] : looks.get(k)?.slow, looks.get(k)?.stay);
}
function draw(now: number) {
    requestAnimationFrame(draw);
    if (held || !view) return;
    const dt = Math.min(0.1, (now - was) / 1000), h = HOLES[k]!, v = view;
    was = now;
    const p = putt?.step(now, (e) => { v.event(e); soundOf(h, e); });
    const t = p ? putt!.shot.t0 + p.since : clock() - (lag *= Math.exp(-dt * 1.5));
    if (p) lag = clock() - t;
    mini.ready = !putt && !v.opening;
    view.update({ ball: p?.ball ?? lying(), visible: !p?.ball.hidden && !(p && putt!.shot.holed && p.since >= putt!.shot.time), colour: PINK, t, dt, turn: 0, s, shot: putt?.shot ?? null, since: p?.since ?? 0 });
    if (p?.done && (over += dt) > 0.6) {
        const e = putt!.shot;
        over = 0;
        if (e.holed) { [x, y] = h.tee; s = 0; n = 0; } else if (!e.water) { x = e.x; y = e.y; s = e.s; }
        putt = null;
    }
    if (controls.strike) { controls.strike = false; hit(); }
    if (document.activeElement !== power) power.value = String(mini.power);
    gl.render(town, eye);
    say.textContent = `${h.n}. ${h.name}  par ${h.par}  slag ${n}  (${x.toFixed(2)}, ${y.toFixed(2)}) läge ${s} ${floorAt(h, x, y, s)?.id ?? ''}\naim ${controls.aim.toFixed(3)}  v ${speedOf(mini.power).toFixed(2)}  klocka ${t.toFixed(1)}\n${gl.info.render.calls} anrop · ${gl.info.render.triangles} trianglar`;
}
requestAnimationFrame(draw);

power.oninput = () => { mini.power = Number(power.value); };
el('#hit').onclick = () => { controls.strike = true; };
el('#view').onclick = () => { mini.survey = !mini.survey; };
el('#prev').onclick = () => void open(k - 1);
el('#next').onclick = () => void open(k + 1);
addEventListener('keydown', (e) => { if (e.code === 'KeyN') void open(k + 1); if (e.code === 'KeyP') void open(k - 1); });
let from: { x: number; aim: number } | null = null;
canvas.onpointerdown = (e) => { from = { x: e.clientX, aim: controls.aim }; canvas.setPointerCapture(e.pointerId); };
canvas.onpointermove = (e) => { if (from) controls.aim = from.aim + (e.clientX - from.x) * 0.004; };
canvas.onpointerup = () => { from = null; };

const bench = {
    HOLES,
    shoot: (hole: number, a: { x: number; y: number; aim: number; v: number; t: number; s?: number }) => shoot(HOLES[hole - 1]!, a.x, a.y, a.aim, a.v, a.t, a.s),
    /** Draws one moment and stays there: what led up to it is run through first, so what flies about is there too. */
    async still(m: Still) {
        held = true;
        el('#bar').hidden = true;
        await open((m.hole + 18) % 19);
        const h = HOLES[k]!, v = view!, after = m.after ?? 0;
        x = m.x ?? h.tee[0]; y = m.y ?? h.tee[1]; s = m.s ?? 0;
        mini.survey = !!m.survey;
        const shot = m.v ? shoot(h, x, y, m.aim ?? 0, m.v, m.t, s) : null;
        const at = (since: number, dt: number) => { mini.ready = !shot && m.fly === undefined; v.update({ ball: shot ? pathAt(shot, since) : lying(), visible: true, colour: PINK, t: m.t + since, dt, turn: 0, s, shot, since }); };
        if (m.fly !== undefined) for (let i = 0; i <= m.fly * 60; i++) at(i / 60, 1 / 60);
        else {
            v.event('hit', x, y, lying().z);
            at(0, 0.0001);
            let i = 0;
            for (let since = 0; shot && since < after; since += 1 / 60) { while (i < shot.events.length && shot.events[i]!.t <= since) v.event(shot.events[i++]!); at(since, 1 / 60); }
            if (!shot) for (let j = 0; j < 90; j++) at(after, 0.05);
        }
        gl.render(town, eye);
        say.textContent = '';
        return { calls: gl.info.render.calls, triangles: gl.info.render.triangles, holed: shot?.holed, time: shot?.time };
    },
};
export type Bench = typeof bench;
(window as unknown as { bench: Bench }).bench = bench;
