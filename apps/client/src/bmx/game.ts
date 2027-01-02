// BMX in the old furniture factory: loaded when one goes in. The loading screen, the choice between riding freely and two
// minutes for points, the ride and its few words on the screen, pause. The music is already playing (portalgame/music.ts).
import './bmx.css';
import { signal } from 'sigx';
import { LITE, TOUCH } from '../device.ts';
import { gameScreen } from '../games/gameScreen.ts';
import { BMX, padHelp } from '../input/games.ts';
import { hands } from '../input/playing.ts';
import { telling } from '../berget/telling.ts';
import type { Music } from '../portalgame/music.ts';
import { loadJson, saveJson } from '../storage.ts';
import { makeControls, type Press } from './input.ts';
import { FLOORS, Level, MAT, START, placeAt } from './level.ts';
import { EVERY, RESTING, hearAll, place as placeMate, told, type Mate, type Net } from './live.ts';
import { Furniture } from './loose.ts';
import { loadRider } from './models.ts';
import { LONG, happened, newRun, tick, type Best, type Mode, type Show } from './run.ts';
import { DT, NO_INPUT, newRider, rise, shaftDark, speedOf, step, type Event, type Input, type Rider } from './sim.ts';
import { Sound } from './sound.ts';
import { bmxProbe } from './state.ts';
import { worth } from './tricks.ts';
import { FactoryView, type Grade } from './view/scene.ts';

const KEY = 'elmhood:bmx', here = signal({ on: false }); let out = () => {};
gameScreen({ on: () => here.on, full: true, ownStart: true, leave: () => out() });
const pts = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ' '), clock = (s: number) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;
const PLACE = [...FLOORS.map((f) => [f.name, f.what] as const), ['Flygeln', 'Stora hoppen'] as const];
const WHY: Record<Extract<Event, { type: 'crash' }>['why'], string[]> = { hard: ['Aj.', 'För högt'], sideways: ['Sned landning', 'Nästan runt'], over: ['Upp och ner', 'Halv volt räknas inte'], trick: ['Ramen hann inte runt', 'Släpp tidigare'], wall: ['Vägg', 'Den stod där hela tiden'] };
const KEYS = '<div><dt>W S</dt><dd>trampa och bromsa</dd></div><div><dt>A D</dt><dd>sväng, i luften snurra</dd></div><div><dt>Mellanslag</dt><dd>hopp: håll och släpp</dd></div><div><dt>S eller W i luften</dt><dd>volt bakåt eller framåt</dd></div><div><dt>J K L</dt><dd>tailwhip, barspin, utan händer</dd></div><div><dt>R</dt><dd>tillbaka till starten</dd></div>';
const FINGERS = '<div><dt>Spaken upp, ner</dt><dd>trampa, bromsa</dd></div><div><dt>Spaken åt sidan</dt><dd>sväng, i luften snurra</dd></div><div><dt>Hopp</dt><dd>håll och släpp</dd></div><div><dt>Spaken ner i luften</dt><dd>bakåtvolt</dd></div><div><dt>Whip, Bar, Utan händer</dt><dd>trick i luften</dd></div>';

/** Opens the game over the page. `music` was started in the press that opened it. */
export function openBmx(music: Music, onClose: () => void, grade: Grade = LITE ? 'low' : 'high', net: Net | null = null) {
    const root = document.createElement('div'); root.className = TOUCH ? 'bx bx-t' : 'bx'; root.tabIndex = -1;
    root.innerHTML = `<canvas></canvas><div class="bx-names" aria-hidden="true"></div><div class="bx-hud"><div class="bx-score"><b>0</b><small>poäng</small></div><div class="bx-clock" hidden></div><div class="bx-place"><b></b><span></span></div><div class="bx-combo"><p></p><b></b><i><u></u></i></div><div class="bx-say" aria-live="polite"></div><div class="bx-hint"></div></div><button class="bx-radio" aria-label="Nästa låt"><b></b><span></span></button><button class="bx-pausebtn" aria-label="Paus">❚❚</button><div class="bx-card bx-load"><h1>Fabriken</h1><p>Fyra våningar, en flygel och ingen som säger åt dig att sluta.</p><div class="bx-bar"><i></i></div></div><label class="bx-vol">Musik<input type="range" min="0" max="1" step="0.05" value="${music.volume}" aria-label="Musikens ljudstyrka"></label>`;
    document.body.append(root); root.focus(); const $ = <E extends HTMLElement>(s: string) => root.querySelector<E>(s)!, canvas = $<HTMLCanvasElement>('canvas'), hud = $('.bx-hud'), score = $('.bx-score b'), time = $('.bx-clock'), placeEl = $('.bx-place'), comboEl = $('.bx-combo'), sayEl = $('.bx-say'), hint = $('.bx-hint'), card = $('.bx-card'), bar = $('.bx-bar i'), radioEl = $<HTMLButtonElement>('.bx-radio'), pauseBtn = $<HTMLButtonElement>('.bx-pausebtn');
    const kept = loadJson(KEY) as Partial<Best> | null, best: Best = { clock: Number(kept?.clock) || 0, combo: Number(kept?.combo) || 0 }, set = (e: HTMLElement, t: string) => { if (e.textContent !== t) e.textContent = t; };
    let closed = false, raf = 0, mode: 'load' | 'menu' | 'ride' | 'pause' | 'over' = 'load', view: FactoryView | null = null, level: Level | null = null, stuff: Furniture | null = null, r: Rider = newRider(), run = newRun('free'), inp: Input = NO_INPUT, place = -1, placeT = 0, sayT = 0, hintT = 0, hints = 0; const events: Event[] = [], shows: Show[] = [], sound = new Sound();
    const controls = makeControls((p) => press(p)); if (TOUCH) controls.touchPad(root);
    const say = (t: string, cls = '', s = 1.6) => { sayEl.className = `bx-say on ${cls}`; sayEl.textContent = t; sayT = s; void sayEl.offsetWidth; sayEl.classList.add('pop'); };
    const show = (html: string, acts: [string, () => void][]) => { card.className = 'bx-card'; card.innerHTML = `${html}<div class="bx-row"></div>`; const row = card.querySelector('.bx-row')!; for (const [t, f] of acts) { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { sound.clank(false); f(); root.focus(); }; row.append(b); } card.hidden = false; controls.clear(); card.querySelector('button')?.focus(); root.classList.remove('riding'); };
    const help = () => `<dl>${hands() === 'pad' ? padHelp(BMX) : TOUCH ? FINGERS : KEYS}</dl>`;
    /** Where one starts: beside the others when there are any. */
    const start = () => newRider({ ...START, z: START.z + (mates.size ? Math.random() * 3 - 1.5 : 0) });
    const begin = (m: Mode) => { run = newRun(m); r = start(); stuff!.tidy(); place = -1; mode = 'ride'; card.hidden = true; root.classList.add('riding'); time.hidden = m !== 'clock'; view!.shot = 'ride'; view!.cut(); music.duck(false); controls.clear(); hints = 0; hintT = 1.2; say(m === 'clock' ? 'Två minuter. Kör!' : 'Trampa!', 'go', 1.8); };
    const menu = () => { mode = 'menu'; r = newRider(START); view!.shot = 'menu'; view!.cut(); show(`<h1>Fabriken</h1><p>BMX på fyra våningar. Följ pilarna ner till lastkajen, vidare ut i flygeln, och ta hissen längst in där upp igen. Alla som är här syns för varandra.</p>${help()}${best.clock || best.combo ? `<p class="bx-best">Bäst på två minuter <b>${pts(best.clock)}</b> Bästa combo <b>${pts(best.combo)}</b></p>` : ''}`, [['Cykla fritt', () => begin('free')], ['Två minuter', () => begin('clock')]]); };
    const pause = (on: boolean) => { if (on && mode === 'ride') { mode = 'pause'; sound.quiet(); music.duck(true); show(`<h1>Paus</h1>${help()}`, [['Fortsätt', () => pause(false)], ['Börja om', () => begin(run.mode)], ['Byt läge', menu]]); } else if (!on && mode === 'pause') { mode = 'ride'; card.hidden = true; root.classList.add('riding'); music.duck(false); last = performance.now(); } };
    const song = () => { music.next(); }; radioEl.onclick = () => { song(); root.focus(); }; pauseBtn.onclick = () => pause(mode === 'ride');
    // how loud the music is, on the screen while one rides; let go of, the keys are the game's again
    const vol = $<HTMLInputElement>('.bx-vol input'); vol.oninput = () => music.setVolume(Number(vol.value)); vol.onchange = () => root.focus();
    const press = (p: Press) => { if (p === 'pause') pause(mode === 'ride'); else if (p === 'song') song(); else if (p === 'again' && mode === 'ride') { if (run.mode === 'clock') { r.trick = null; rise(r, events); } else { r = start(); } view!.cut(); } };
    const handle = (e: Event) => {
        view!.happened(e, r); happened(run, e, shows); const hollow = r.on?.mat === MAT.ply;
        if (e.type === 'takeoff') { if (e.pop > 0) sound.hop(); } else if (e.type === 'land') { if (e.hard > 1) { sound.thud(Math.min(1, e.hard / 14), hollow); controls.shake(Math.min(1, e.hard / 16)); } }
        else if (e.type === 'crash') { sound.fall(); controls.shake(1); const l = WHY[e.why]; say(l[Math.floor(Math.random() * l.length)]!, 'crash', 1.5); } else if (e.type === 'up') view!.cut(); else if (e.type === 'trick') sound.swish(); else if (e.type === 'grind') { sound.clank(e.pipe); controls.shake(0.3); } else if (e.type === 'bump') sound.thud(Math.min(1, e.k)); else if (e.type === 'shaft') view!.cut(); else if (e.type === 'lift') { sound.lift(r.lift?.far ? 3.4 : Math.abs(e.to - r.y) / 8.5 + 0.8); say(e.to > 1 ? 'Upp till kontoret' : 'Ner till lastkajen', '', 2.4); } else if (e.type === 'there') sound.ding();
    };
    const tell = () => { for (const s of shows.splice(0)) { if (s.type === 'trick') say(s.name, 'trick', 1.1); else if (s.type === 'banked') { sound.bank(Math.min(1, s.points / 5000)); say(`+${pts(s.points)}${s.record && s.points >= 500 ? ' Nytt rekord!' : ''}`, 'bank', 1.5); saveJson(KEY, best); } else if (s.type === 'over') { saveJson(KEY, best); mode = 'over'; sound.quiet(); music.duck(true); show(`<h1>${s.record && s.points ? 'Nytt rekord' : 'Tiden är ute'}</h1><p class="bx-sum">${pts(s.points)}</p><dl><div><dt>bästa combo</dt><dd>${pts(run.top.points)}</dd></div><div><dt>trick</dt><dd>${run.tricks}</dd></div><div><dt>vurpor</dt><dd>${run.falls}</dd></div><div><dt>ditt rekord</dt><dd>${pts(best.clock)}</dd></div></dl>`, [['Igen', () => begin('clock')], ['Cykla fritt', () => begin('free')]]); } } };
    // ---------- the furniture in the way, and the others ----------
    const mates = new Map<number, Mate>(), tags = new Map<number, HTMLElement>(), names = $('.bx-names'); let toldAt = -1e9, going: boolean | null = null, clackAt = 0;
    const clack = (k: number) => { const t = performance.now(); if (t - clackAt < 90) return; clackAt = t; sound.clack(Math.min(1, k)); };
    /** One rides into what stands about: it flies, and takes a little of the speed. */
    const knock = () => {
        const f = stuff!, s = r.air ? 1 : r.v; if (!r.lift && r.down <= 0 && r.rail < 0) { const hard = f.ram(r.x, r.y, r.z, r.air ? r.vx : Math.sin(r.yaw) * s, r.air ? r.vz : Math.cos(r.yaw) * s); if (hard) { r.v *= 0.95; clack(0.3 + hard / 14); view!.knocked(r.x + Math.sin(r.yaw) * 0.6, r.y, r.z + Math.cos(r.yaw) * 0.6, Math.min(1, hard / 12)); controls.shake(Math.min(0.5, hard / 20)); } }
        const loud = f.step(DT, r); if (loud > 2) clack((loud - 1) / 12);
    };
    /** Hears the others, tells of oneself, and puts their names over them. */
    const together = (now: number, dt: number) => {
        if (!net || !view) return; const { came, gone } = hearAll(mates, net), l = [...mates.values()]; view.mates = l; if (mode === 'ride') { if (came.length) say(came.length > 2 ? `${came.length} till är här` : `${came.map((m) => m.name).join(' och ')} är här`, '', 1.8); else if (gone.length === 1) say(`${gone[0]!.name} gick hem`, '', 1.4); }
        for (const m of gone) { tags.get(m.id)?.remove(); tags.delete(m.id); }
        for (const m of l) { placeMate(m, now, dt); if (mode === 'ride' && m.r.down <= 0 && Math.abs(m.r.y - r.y) < 9) stuff!.ram(m.r.x, m.r.y, m.r.z, m.r.vx, m.r.vz); }
        const on = mode === 'ride'; if (mode === 'load' || mode === 'menu') { telling.ride = undefined; going = null; } else if (on !== going || now - toldAt >= (on ? EVERY : RESTING)) { toldAt = now; going = on; telling.ride = told(r, inp.lean > 0.15, run.score, now, on); }
        for (const m of l) { const p = on ? view.nameAt(m) : null; let t = tags.get(m.id); if (!p) { if (t) t.style.opacity = '0'; continue; } if (!t) { t = document.createElement('b'); names.append(t); tags.set(m.id, t); } set(t, m.name); t.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%) scale(${Math.max(0.62, Math.min(1, 9 / p.d)).toFixed(2)})`; t.style.opacity = String(Math.min(1, (45 - p.d) / 8)); }
    };
    /** A word of help, each once, when there is a use for it. */
    const guide = (dt: number) => {
        if ((hintT -= dt) > 0) return; const by = hands() === 'pad' ? 2 : TOUCH ? 1 : 0, say1 = (bit: number, t: [string, string, string], s = 4.5) => { if (hints & bit) return false; hints |= bit; hint.textContent = t[by]!; hint.classList.add('on'); hintT = s; return true; };
        hint.classList.remove('on'); if (run.score > 3000) return; if (say1(1, ['Håll W för att trampa, sväng med A och D', 'För spaken uppåt för att trampa', 'Håll RT för att trampa'])) return; if (!r.air && speedOf(r) > 6 && say1(2, ['Håll mellanslag och släpp: hopp', 'Håll Hopp och släpp', 'Håll A och släpp: hopp'])) return; if ((hints & 2) && say1(4, ['I luften: J, K, L är trick. A och D snurrar', 'I luften: Whip, Bar och Utan händer. Spaken snurrar', 'I luften: X, Y, B är trick. Spaken snurrar'], 5)) return; if (place === 4 && say1(8, ['Hissen längst in tar dig upp igen: cykla rakt in', 'Hissen längst in tar dig upp igen: cykla rakt in', 'Hissen längst in tar dig upp igen: cykla rakt in'], 6)) return;
    };
    let last = performance.now(), acc = 0, hudIn = 0; const took: number[] = [], cpu: number[] = []; const probe = { auto: null as null | ((r: Rider) => Partial<Input>) };
    const frame = (now: number) => {
        raf = requestAnimationFrame(frame); const ms = now - last, dt = Math.min(0.05, ms / 1000); last = now; if (!view || !level) return; const t0 = performance.now(); inp = controls.read(dt); if (probe.auto) inp = { ...NO_INPUT, ...probe.auto(r) };
        if (mode === 'ride') {
            acc += dt; while (acc >= DT) { acc -= DT; step(level, r, inp, events); knock(); } for (const e of events.splice(0)) handle(e); tick(run, dt, r.air || r.rail >= 0 || r.down > 0, best, shows); tell(); guide(dt);
            const v = speedOf(r), b = r.on; sound.ride(r.lift ? 0 : v, r.air, b?.mat === MAT.ply, !r.air && inp.lean < -0.3 ? 0.8 : Math.max(0, Math.abs(inp.steer) * v / 16 - 0.35), r.rail >= 0 ? (level.rails[r.rail]!.pipe ? 'pipe' : 'edge') : null, inp.lean > 0.15, dt);
            const at = placeAt(r.y, r.z); if (at !== place && !r.air && !r.lift) { place = at; placeEl.firstElementChild!.textContent = PLACE[at]![0]; placeEl.lastElementChild!.textContent = PLACE[at]![1]; placeEl.classList.add('on'); placeT = 2.6; } if (placeT > 0 && (placeT -= dt) <= 0) placeEl.classList.remove('on');
        }
        together(now, dt);
        if (sayT > 0 && (sayT -= dt) <= 0) sayEl.className = 'bx-say';
        view.fade = shaftDark(r); if (mode !== 'pause' && mode !== 'over') view.draw(r, mode === 'ride' ? inp : NO_INPUT, dt); if (mode === 'ride') view.pace(ms); took.push(ms); cpu.push(performance.now() - t0); if (took.length > 600) { took.shift(); cpu.shift(); }
        if ((hudIn -= dt) <= 0) { hudIn = 0.08; set(score, pts(run.score)); if (run.mode === 'clock') { set(time, clock(run.left)); time.classList.toggle('low', run.left < 15); } const c = run.combo; comboEl.classList.toggle('on', c.times > 0 && mode === 'ride'); if (c.times) { set(comboEl.children[0] as HTMLElement, c.names.slice(-5).join(' + ')); set(comboEl.children[1] as HTMLElement, c.times > 1 ? `${pts(worth(c))}  ×${(1 + 0.5 * (c.times - 1)).toString().replace('.', ',')}` : pts(worth(c))); (comboEl.querySelector('u') as HTMLElement).style.transform = `scaleX(${Math.max(0, Math.min(1, c.left / 1.8))})`; } const s = music.song(); set(radioEl.firstElementChild as HTMLElement, music.channel()); set(radioEl.lastElementChild as HTMLElement, s?.title ?? ''); radioEl.classList.toggle('on', !!s); }
    };
    const resize = () => view?.resize(innerWidth, innerHeight), away = () => { if (document.hidden) pause(true); }; addEventListener('resize', resize); document.addEventListener('visibilitychange', away);
    const stats = () => { const n = Math.min(took.length, 240) || 1, a = took.slice(-n), s = [...a].sort((x, y) => x - y); return { fps: 1000 / (a.reduce((x, y) => x + y, 0) / n), p99: s[Math.floor(s.length * 0.99)] ?? 0, cpu: cpu.slice(-n).reduce((x, y) => x + y, 0) / n, size: view?.size.join('×'), scale: view?.scale, ...view?.counts }; };
    const part = (k: number) => { bar.style.width = `${Math.round(k * 100)}%`; }; part(0.15); const t0 = performance.now(); let ready = 0;
    loadRider().then((m) => { if (closed) return; part(0.6); setTimeout(() => { if (closed) return; level = new Level(); stuff = new Furniture(level); view = new FactoryView(canvas, level, m, grade, stuff); part(1); resize(); view.draw(r, NO_INPUT, 0.016); ready = performance.now() - t0; root.classList.add('ready'); menu(); }, 30); }, (e: Error) => { if (closed) return; console.error(e); card.innerHTML = '<h1>Dörren är låst</h1><p>Fabriken gick inte att öppna. Ladda om sidan och försök igen.</p>'; });
    raf = requestAnimationFrame(frame);
    function close() { if (closed) return; closed = true; here.on = false; telling.ride = undefined; cancelAnimationFrame(raf); removeEventListener('resize', resize); document.removeEventListener('visibilitychange', away); controls.close(); sound.close(); music.stop(); view?.dispose(); view = null; bmxProbe.state = () => null; root.remove(); onClose(); }
    out = close; here.on = true; const api = { close, probe: Object.assign(probe, { begin, rider: () => r, furniture: () => stuff, mates: () => [...mates.values()], put: (at: { x: number; y: number; z: number; yaw: number }, v = 0) => { r = newRider(at); r.v = v; view?.cut(); }, view: () => view, state: () => ({ mode, ready: Math.round(ready), music: music.playing(), place: placeAt(r.y, r.z), score: run.score, ...stats() }) }) };
    bmxProbe.state = api.probe.state; void LONG; void hud; return api;
}
