// Paradisfjället, the open mountain: loaded when one goes in. The loading screen, the choice of skis or
// snowboard, the ride and its few words on the screen, pause. The music is already playing (music.ts).
import mountainUrl from 'virtual:mountain';
import { PHONE, TOUCH } from '../device.ts';
import { loadJson, saveJson } from '../storage.ts';
import type { Baked } from './bake.ts';
import { hunter, makeBeasts, stepBeasts, type BeastEvent } from './beasts.ts';
import { GOAL, KICKERS } from './features.ts';
import { makeControls, type Press } from './input.ts';
import { loadModels, type Models } from './models.ts';
import type { Music } from './music.ts';
import { again, crash, DT, newRider, NO_INPUT, speedOf, step, type Event, type Gear, type Input, type Rider } from './sim.ts';
import { CHANNEL } from './songs.ts';
import { along, beside, RAIL_NAME } from './rails.ts';
import { Sound } from './sound.ts';
import { START } from './terrain.ts';
import { MountainView } from './view/scene.ts';
import './berget.css';

const PICK = 'elmhood:fjallet-val';
const el = (cls: string, html = '') => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; return e; };

function makeMountain(say: (p: number) => void): Promise<Baked> {
    return new Promise((ok, no) => {
        const w = new Worker(new URL('./terrain.worker.ts', import.meta.url), { type: 'module' });
        w.onmessage = (e: MessageEvent<{ part?: number; baked?: Baked }>) => { if (e.data.baked) { ok(e.data.baked); w.terminate(); } else say(e.data.part ?? 0); };
        w.onerror = (e) => { no(new Error(e.message || 'terrain.worker')); w.terminate(); };
        w.postMessage(new URL(mountainUrl, location.href).href);
    });
}

export type Berget = { close(): void; probe: { state(): unknown; view: MountainView | null; rider: Rider | null; auto: ((r: Rider) => Input) | null } };

export function openBerget(music: Music, onClose: () => void): Berget {
    const pick = (loadJson(PICK) ?? {}) as { gear?: Gear; evening?: boolean }; let gear: Gear = pick.gear === 'board' ? 'board' : 'ski', evening = pick.evening === true;
    const keep = () => saveJson(PICK, { gear, evening });
    let mode: 'load' | 'menu' | 'ride' | 'pause' = 'load', view: MountainView | null = null, r: Rider | null = null, closed = false, raf = 0, inp: Input = NO_INPUT;
    const root = el('bg'); root.setAttribute('data-hud-free', '');
    const canvas = document.createElement('canvas'); canvas.className = 'bg-canvas';
    const hud = el('bg-hud', '<div class="bg-speed"><b>0</b><span>km/h</span></div><div class="bg-alt"><b>900</b><span>m ö.h.</span></div><div class="bg-bear"><b></b><i></i></div><div class="bg-next"></div><div class="bg-says"></div><button class="bg-pause" aria-label="Paus"><i></i><i></i></button><div class="bg-meter"></div>');
    const over = el('bg-over'); root.append(canvas, hud, over); document.body.append(root); (document.activeElement as HTMLElement | null)?.blur?.();
    const q = <T extends HTMLElement>(s: string) => root.querySelector(s) as T, speed = q('.bg-speed b'), alt = q('.bg-alt b'), says = q('.bg-says'), meter = q('.bg-meter'), bear = q('.bg-bear'), nextJump = q('.bg-next');
    let ticks = 0, landedIn = false, home = false; const beastEvents: BeastEvent[] = [];
    const sound = new Sound(), wake = () => { if (sound.ctx.state !== 'running') void sound.ctx.resume(); }; root.addEventListener('pointerdown', wake);
    const show = new URLSearchParams(location.search).has('matt') || new URLSearchParams(location.search).has('probe');

    const controls = makeControls((p: Press) => {
        wake();
        if (p === 'pause' || (p === 'back' && mode !== 'ride')) { if (mode === 'ride') pause(); else if (mode === 'pause') ride(); else if (mode === 'menu' && p === 'pause') close(); }
        else if (p === 'go') { const f = document.activeElement as HTMLElement | null; if (mode === 'ride') return; if (f?.matches('button') && over.contains(f)) f.click(); else if (mode === 'menu' || mode === 'pause') ride(); }
        else if ((p === 'up' || p === 'down') && mode !== 'ride') { const l = [...over.querySelectorAll<HTMLElement>('button')], i = l.indexOf(document.activeElement as HTMLElement); l[i < 0 ? (p === 'down' ? 0 : l.length - 1) : (i + (p === 'down' ? 1 : l.length - 1)) % l.length]?.focus(); }
        else if (p === 'mute') music.setVolume(music.volume > 0 ? 0 : 0.7);
        else if (p === 'next') { music.next(); radio(); }
        else if (mode === 'ride' && r && view) {
            if (p === 'again') { again(view.world, r); view.cut(); } else if (p === 'top') top();
            else if (p === 'gear' && !r.air && r.down <= 0) { gear = r.gear = r.gear === 'ski' ? 'board' : 'ski'; keep(); say(gear === 'ski' ? 'Skidor' : 'Snowboard'); }
        }
    });
    if (TOUCH) controls.touchPad(hud);

    const say = (a: string, b = '', cls = '') => { const p = el(`bg-say ${cls}`, `<b>${a}</b>${b ? `<span>${b}</span>` : ''}`); says.prepend(p); while (says.children.length > 3) says.lastChild!.remove(); setTimeout(() => p.remove(), 2400); };
    const radio = () => { const s = music.song(); if (s) say(s.title, `${s.artist} · ${CHANNEL}`, 'radio'); };
    /** Off from the top, with a push: one is under way without knowing a key. */
    const top = () => { if (!view) return; r = newRider(view.world, gear, START.x, START.z, 0); r.vz = 5; view.beasts = makeBeasts(view.world); ticks = 0; landedIn = home = false; view.cut(); berget.probe.rider = r; };

    // ---------- the screens ----------
    const parts = { mountain: 0, models: 0 };
    over.className = 'bg-over bg-load';
    over.innerHTML = `<div class="bg-title"><h1>Paradisfjället</h1><p>Berget byggs. Musiken är redan igång.</p><div class="bg-bar"><i></i></div></div>`;
    const bar = () => { const b = over.querySelector<HTMLElement>('.bg-bar i'); if (b) b.style.transform = `scaleX(${0.72 * parts.mountain + 0.28 * parts.models})`; };
    /** Day or evening on the mountain, and kept for the next time. */
    const light = (e: boolean) => { evening = e; keep(); if (view) view.evening = e; };
    const menu = () => {
        mode = 'menu'; hud.classList.remove('on'); sound.quiet(); music.duck(false); if (view) view.shot = 'menu';
        const s = music.song(), card = (g: Gear, n: string, t: string) => `<button class="bg-gear${g === gear ? ' on' : ''}" data-gear="${g}" aria-pressed="${g === gear}"><b>${n}</b><span>${t}</span></button>`;
        over.className = 'bg-over bg-menu';
        over.innerHTML = `<div class="bg-title"><h1>Paradisfjället</h1><p>Åk pisten, skogen eller ravinen ner till OakValley Ski resort. Strålkastarna visar var hoppen finns.</p></div>
            <div class="bg-gears">${card('ski', 'Skidor', 'Snabba från kant till kant. Fortast rakt fram.')}${card('board', 'Snowboard', 'Djupa svängar. Flyter i lössnö, snurrar lätt.')}</div>
            <div class="bg-times" role="group" aria-label="Tid på dygnet">${([[false, 'Dag'], [true, 'Kväll']] as const).map(([e, n]) => `<button data-evening="${e ? 1 : 0}" class="${e === evening ? 'on' : ''}" aria-pressed="${e === evening}">${n}</button>`).join('')}</div>
            <div class="bg-row"><button class="bg-go">Åk från toppen</button></div>
            <dl class="bg-keys">${TOUCH ? '<div><dt>Spaken</dt><dd>sväng, fart framåt, broms bakåt</dd></div><div><dt>Hopp</dt><dd>håll och släpp</dd></div><div><dt>Räcken</dt><dd>åk upp på rampen, sväng för att vrida dig</dd></div>' : `<div><dt>A D</dt><dd>sväng, i luften snurra</dd></div><div><dt>W</dt><dd>fart, i luften framåtvolt</dd></div><div><dt>S</dt><dd>broms, i luften bakåtvolt</dd></div><div><dt>Mellanslag</dt><dd>håll och släpp för hopp</dd></div><div><dt>J K L I</dt><dd>grepp i luften</dd></div><div><dt>Räcken</dt><dd>åk upp på rampen, A D vrider dig</dd></div><div><dt>R T</dt><dd>res dig, till toppen</dd></div><div><dt>G</dt><dd>byt skidor och bräda</dd></div><div><dt>Q</dt><dd>titta bakåt</dd></div>`}</dl>
            <div class="bg-foot"><button class="bg-leave">Lämna fjället</button>${s ? `<span>${CHANNEL}: ${s.title}, ${s.artist}</span>` : ''}</div>`;
        over.querySelectorAll<HTMLElement>('[data-gear]').forEach((b) => b.addEventListener('click', () => { gear = b.dataset.gear as Gear; keep(); if (r) r.gear = gear; over.querySelectorAll<HTMLElement>('[data-gear]').forEach((c) => { const on = c === b; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); }); }));
        const times = over.querySelectorAll<HTMLElement>('[data-evening]'); times.forEach((b) => b.addEventListener('click', () => { light(b.dataset.evening === '1'); times.forEach((c) => { const on = c === b; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); }); }));
        q('.bg-go').addEventListener('click', () => { top(); ride(); }); q('.bg-leave').addEventListener('click', close);
    };
    let told0 = false; // the song is named once, at the first ride
    const ride = () => { if (!view || !r) return; const first = mode === 'menu'; mode = 'ride'; controls.clear(); if (first) view.cut(); view.shot = 'ride'; hud.classList.add('on'); over.className = 'bg-over'; over.innerHTML = ''; music.duck(false); (document.activeElement as HTMLElement | null)?.blur?.(); if (first && !told0) { told0 = true; radio(); } };
    const pause = () => {
        mode = 'pause'; sound.quiet(); music.duck(true); over.className = 'bg-over bg-paused';
        over.innerHTML = `<div class="bg-title"><h1>Paus</h1></div><button class="bg-go">Fortsätt</button><button class="bg-top">Till toppen</button><button class="bg-change">Byt utrustning</button><button class="bg-light">${evening ? 'Byt till dag' : 'Byt till kväll'}</button><label class="bg-vol">Musik<input type="range" min="0" max="1" step="0.05" value="${music.volume}"></label><button class="bg-leave">Lämna fjället</button>`;
        q('.bg-go').addEventListener('click', ride); q('.bg-top').addEventListener('click', () => { top(); ride(); }); q('.bg-change').addEventListener('click', () => { top(); menu(); }); q('.bg-light').addEventListener('click', () => { light(!evening); ride(); }); q('.bg-leave').addEventListener('click', close);
        q<HTMLInputElement>('.bg-vol input').addEventListener('input', (e) => music.setVolume(Number((e.target as HTMLInputElement).value)));
    };
    q('.bg-pause').addEventListener('click', pause);
    const away = () => { if (document.hidden && mode === 'ride') pause(); }; document.addEventListener('visibilitychange', away);
    const resize = () => { view?.resize(root.clientWidth, root.clientHeight); }; addEventListener('resize', resize);

    // ---------- the ride ----------
    const events: Event[] = [], handle = (e: Event) => {
        view!.happened(e, r!);
        if (e.type === 'land') { if (e.hard > 4) controls.shake(Math.min(1, e.hard / 14)); if (e.hard > 2) sound.thud(Math.min(1, e.hard / 13), r!.firm < 0.5); if (e.dist > 14 && e.air > 1) say(`${e.dist.toFixed(0)} m`, 'hopp', 'long'); }
        else if (e.type === 'rail') { sound.clank(view!.world.rails[e.rail]!.kind === 'log'); controls.shake(0.25); }
        else if (e.type === 'trick') say(e.name);
        else if (e.type === 'jump' && e.first) { sound.bells([660, 990]); say(KICKERS[e.k]!.name, '', 'bonus'); }
        else if (e.type === 'crash') { sound.thud(1); controls.shake(1); if (e.why === 'bear') say('Björnen tog dig', 'Den ville bara leka', 'crash'); else say('Vurpa', '', 'crash'); }
    };
    /** The animals, on by one of the rider's steps. */
    const life = () => {
        const v = view!, me = r!;
        if (++ticks % 4) return;
        stepBeasts(v.world, v.beasts, [me], beastEvents);
        for (const e of beastEvents.splice(0)) {
            if (e.type === 'wake') { sound.roar(1); say('Björn!', 'Åk ifrån den', 'crash'); }
            else if (e.type === 'caught') { sound.roar(0.7); crash(me, 'bear', events); }
            else if (e.type === 'shaken') { say('Björnen gav upp', '', 'bonus'); sound.bells([660, 880]); }
        }
    };
    // where the mountain ends: down in the valley one is told the way up, over the edge one is taken there
    let told = false;
    const ends = () => {
        if (r!.z > 1990 && !landedIn) { landedIn = true; say('OakValley Ski resort', 'Hoppa över tåget om du vågar'); }
        // home: through the arch on the square, or stopped before it.
        if (!home && !r!.air && (r!.z > GOAL.z || (r!.z > 1990 && speedOf(r!) < 2.5))) { home = true; say('I mål', 'Välkommen till OakValley', 'bonus'); sound.bells([523, 659, 784, 1047]); }
        if (Math.abs(r!.x) > 1225 || r!.z > 2200 || r!.z < -290) { top(); told = false; say('Här slutar fjället', 'Du är på toppen igen'); }
        else if (r!.z > 1930 && speedOf(r!) < 4 && !told) { told = true; say('Nere på torget', TOUCH ? 'Pausa och välj Till toppen' : 'T tar dig till toppen'); }
        else if (r!.z < 1500) told = false;
    };
    let last = performance.now(), acc = 0; const took: number[] = [], cpu: number[] = []; let hudIn = 0;
    const frame = (now: number) => {
        raf = requestAnimationFrame(frame); const ms = now - last, dt = Math.min(0.05, ms / 1000); last = now; if (!view || !r) return;
        const t0 = performance.now(); inp = controls.read(dt); if (berget.probe.auto && mode === 'ride') inp = berget.probe.auto(r);
        if (mode === 'ride') { acc += dt; while (acc >= DT) { acc -= DT; step(view.world, r, inp, events); life(); } view.lag = (ticks % 4) * DT + acc; view.back = controls.back(); for (const e of events.splice(0)) handle(e); ends(); const v = speedOf(r); sound.ride(v, r.down > 0 ? 1 : Math.min(1, Math.abs(r.edge) * 0.8 + Math.abs(r.skid) + r.slip / 12), r.firm, r.air, r.rail >= 0 ? view.world.rails[r.rail]!.kind : null); }
        if (mode !== 'pause') view.draw(r, mode === 'ride' ? inp : NO_INPUT, dt);
        if (mode === 'ride') view.pace(ms);
        took.push(ms); cpu.push(performance.now() - t0); if (took.length > 600) { took.shift(); cpu.shift(); }
        if ((hudIn -= dt) <= 0) { hudIn = 0.08; speed.textContent = String(Math.round(speedOf(r) * 3.6)); alt.textContent = String(Math.round(r.y)); if (mode === 'ride') around(); if (show) { const s = stats(); meter.textContent = `${s.fps.toFixed(0)} bilder/s · bild ${s.size} · grafik ${s.gpu.toFixed(1)} ms · processor ${s.cpu.toFixed(1)} ms · ${s.calls} anrop · ${(s.triangles / 1e6).toFixed(2)} M trianglar`; } }
    };
    /** The words that follow what is round one: the bear behind, the jump ahead. */
    const around = () => {
        const v = view!, me = r!;
        const h = hunter(v.beasts, me); bear.classList.toggle('on', !!h);
        if (h) { bear.firstElementChild!.textContent = `Björn ${Math.max(1, Math.round(h.dist))} m`; (bear.lastElementChild as HTMLElement).style.transform = `scaleX(${Math.max(0.03, 1 - h.dist / 50)})`; }
        let to = -1, d = 120; if (!me.air) KICKERS.forEach((k, i) => { const dx = k.x - me.x, dz = k.z - me.z, a = dx * Math.sin(k.yaw) + dz * Math.cos(k.yaw), u = Math.abs(dx * Math.cos(k.yaw) - dz * Math.sin(k.yaw)); if (a > 6 && a < d && u < 22 && !(me.jumps & (1 << i))) { d = a; to = i; } });
        const q = me.air ? undefined : v.world.rails.find((o) => { const a = -along(o, me.x, me.z); return a > 3 && a < Math.min(45, d) && Math.abs(beside(o, me.x, me.z)) < 9; });
        const k = KICKERS[to]; nextJump.classList.toggle('on', !!k || !!q); if (q) nextJump.innerHTML = `<b>${RAIL_NAME[q.kind]}</b> ${Math.round(-along(q, me.x, me.z))} m<span>Upp på rampen, sväng för att vrida dig</span>`; else if (k) nextJump.innerHTML = `<b>${k.name}</b> ${Math.round(d)} m`;
    };
    const stats = () => { const n = Math.min(took.length, 240) || 1, a = took.slice(-n), s = [...took].sort((x, y) => x - y); return { fps: 1000 / (a.reduce((x, y) => x + y, 0) / n), p99: s[Math.floor(s.length * 0.99)] ?? 0, worst: s[s.length - 1] ?? 0, cpu: cpu.slice(-n).reduce((x, y) => x + y, 0) / n, gpu: view?.gpuMs ?? 0, size: view ? view.size.join('×') : '', scale: view?.scale ?? 1, calls: view?.counts.calls ?? 0, triangles: view?.counts.triangles ?? 0, textures: view?.counts.textures ?? 0 }; };

    const t0 = performance.now(); let ready = 0;
    Promise.all([makeMountain((p) => { parts.mountain = p; bar(); }), loadModels((p) => { parts.models = p; bar(); })]).then(([b, m]: [Baked, Models]) => {
        if (closed) return;
        view = new MountainView(canvas, b, m, TOUCH ? 'low' : 'high', PHONE); view.evening = evening; berget.probe.view = view; resize(); top(); ready = performance.now() - t0; menu(); root.classList.add('ready');
    }, (e: Error) => { if (closed) return; console.error(e); over.innerHTML = `<div class="bg-title"><h1>Fjället gick inte att öppna</h1><p>Ladda om sidan och försök igen.</p></div><button class="bg-leave">Tillbaka</button>`; q('.bg-leave').addEventListener('click', close); });
    raf = requestAnimationFrame(frame);

    function close() {
        if (closed) return; closed = true; cancelAnimationFrame(raf); removeEventListener('resize', resize); document.removeEventListener('visibilitychange', away); controls.close(); sound.close(); music.stop(); view?.dispose(); view = null; Object.assign(berget.probe, { view: null, rider: null, auto: null }); root.remove(); onClose();
    }
    const berget: Berget = { close, probe: { view: null, rider: null, auto: null, state: () => ({ mode, ready: Math.round(ready), music: music.playing(), ...stats(), rider: r && { gear: r.gear, x: r.x, y: r.y, z: r.z, v: speedOf(r) * 3.6, edge: r.edge, air: r.air, down: r.down, score: r.score } }) } };
    return berget;
}
