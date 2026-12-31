// Paradisfjället, the open mountain: loaded when one goes in. The loading screen, the choice of skis or
// snowboard, the ride and its few words on the screen, pause. The music is already playing (portalgame/music.ts).
import mountainUrl from 'virtual:mountain';
import { signal } from 'sigx';
import { LITE, LITEST, TOUCH } from '../device.ts';
import { gameScreen } from '../games/gameScreen.ts';
import { BERGET, named, padHelp } from '../input/games.ts';
import { hands, told as asPlayed } from '../input/playing.ts';
import { serverNow } from '../net/clock.ts';
import { loadJson, saveJson } from '../storage.ts';
import type { Baked } from './bake.ts';
import { among, BEAST_DT, hunter, makeBeasts, stepBeasts, type BeastEvent } from './beasts.ts';
import { calm, CLOSE, fearful } from './danger.ts';
import { rocketsFor } from './cheer.ts';
import { GOAL, KICKERS, type Wish } from './features.ts';
import { called, COUNT, crew, groups, inTown, MOST, order, RACES, riding, push, short, slot, TO_TOWN, until, WAIT, type Member, type Part } from './group.ts';
import { makeControls, type Press } from './input.ts';
import { beside as by, due, EVERY, hearAll, told as tellRide, type Mate, type Net } from './live.ts';
import { lobby, nth, show as put, whose } from './lobby.ts';
import { loadModels, type Models } from './models.ts';
import type { Music } from '../portalgame/music.ts';
import { COURSES, MISS, runRace, timeMedal, type RaceEvent } from './race.ts';
import { apart, newName, type Name } from './names.ts';
import { makeMapScreen, type Done } from './mapscreen.ts';
import { again, crash, DT, newRider, NO_INPUT, speedOf, step, type Event, type Gear, type Input, type Rider } from './sim.ts';
import { behind, play, readTape, record, tick, type Recorder, type Tape } from './skuggning.ts';
import { lead, runSlide, type SlideEvent } from './slide.ts';
import { along, beside, RAIL_NAME } from './rails.ts';
import { Sound } from './sound.ts';
import { telling } from './telling.ts';
import { count, dayOf, isDone, jobsOf, today, type Did } from './today.ts';
import { AVALANCHE, CONTESTS, FALL, OVER_TRAIN, medalOf, nextUp, parkFall, parkTrick, runPark, STARTS, type ContestId, type Park, type ParkEvent, type Start } from './tricks.ts';
import { MountainView } from './view/scene.ts';
import './berget.css';

/** The mountain on the page now: the bar over it has the way out and the sound (games/GameBar.tsx). */
const here = signal({ on: false });
let out = () => {};
gameScreen({ on: () => here.on, full: true, ownStart: true, leave: () => out() });

const PICK = 'elmhood:fjallet-val', BEST = 'elmhood:fjallet-basta', JUMPS = 'elmhood:fjallet-hopp', TIMES = 'elmhood:fjallet-lopp', FEATS = 'elmhood:fjallet-trick', SHADE = 'elmhood:fjallet-skuggning:', LOUD = 'elmhood:fjallet-ljud', TODAY = 'elmhood:fjallet-uppdrag';
const WISH: Record<Wish, string> = { flip: 'volt klarad', spin: 'helt varv klarat', grab: 'grepp klarat' }, MEDAL = ['I mål', 'Brons', 'Silver', 'Guld'];
const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`;
const el = (cls: string, html = '') => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; return e; };
const pts = (n: number) => Math.round(n).toLocaleString('sv-SE');

function makeMountain(say: (p: number) => void): Promise<Baked> {
    return new Promise((ok, no) => {
        const w = new Worker(new URL('./terrain.worker.ts', import.meta.url), { type: 'module' });
        w.onmessage = (e: MessageEvent<{ part?: number; baked?: Baked }>) => { if (e.data.baked) { ok(e.data.baked); w.terminate(); } else say(e.data.part ?? 0); };
        w.onerror = (e) => { no(new Error(e.message || 'terrain.worker')); w.terminate(); };
        w.postMessage(new URL(mountainUrl, location.href).href);
    });
}

export type Berget = { close(): void; probe: { state(): unknown; view: MountainView | null; rider: Rider | null; auto: ((r: Rider) => Input) | null } };

export function openBerget(music: Music, onClose: () => void, net?: Net): Berget {
    const pick = (loadJson(PICK) ?? {}) as { gear?: Gear; evening?: boolean; live?: boolean }; let gear: Gear = pick.gear === 'board' ? 'board' : 'ski', evening = pick.evening === true, live = !!net && pick.live === true;
    const keep = () => saveJson(PICK, { gear, evening, live });
    let mode: 'load' | 'menu' | 'ride' | 'pause' | 'map' | 'lobby' | 'count' = 'load', from: 'menu' | 'pause' = 'menu', map: { draw(): void } | null = null, view: MountainView | null = null, r: Rider | null = null, closed = false, raf = 0, inp: Input = NO_INPUT;
    const root = el('bg'); root.setAttribute('data-hud-free', '');
    const canvas = document.createElement('canvas'); canvas.className = 'bg-canvas';
    const hud = el('bg-hud', '<div class="bg-speed"><b>0</b><span>km/h</span></div><div class="bg-alt"><b>900</b><span>m ö.h.</span></div><div class="bg-pts"><b>0</b><span>poäng</span><em></em></div><div class="bg-race"></div><div class="bg-bear"><b></b><i></i></div><div class="bg-next"></div><div class="bg-names"></div><div class="bg-says"></div><button class="bg-pause" aria-label="Paus"><i></i><i></i></button><div class="bg-meter"></div>');
    const over = el('bg-over'), dip = el('bg-dip'); root.append(canvas, dip, hud, over); document.body.append(root); (document.activeElement as HTMLElement | null)?.blur?.();
    const q = <T extends HTMLElement>(s: string) => root.querySelector(s) as T, speed = q('.bg-speed b'), alt = q('.bg-alt b'), score = q('.bg-pts b'), says = q('.bg-says'), meter = q('.bg-meter'), lamps = q('.bg-pts em'), racing = q('.bg-race'), bear = q('.bg-bear'), nextJump = q('.bg-next'), names = q('.bg-names');
    let ticks = 0, herdT = 0, herds = 0, landedIn = false, home = false, park: Park | null = null, whole = false, flew = 0; let rec: Recorder | null = null, tape: Tape | null = null, late: number | null = null, shade: { r: Rider; inp: Input } | null = null; const parkEvents: ParkEvent[] = [], slideEvents: SlideEvent[] = [], beastEvents: BeastEvent[] = [], raceEvents: RaceEvent[] = [];
    const sound = new Sound(), wake = () => { if (sound.ctx.state !== 'running') void sound.ctx.resume(); }; root.addEventListener('pointerdown', wake);
    /** How loud the mountain's own sounds are, 0..1 (all sound on or off is the bar's). */
    let loud = Math.min(1, Math.max(0, Number(loadJson(LOUD) ?? 1) || 0)); sound.level = loud;
    const setLoud = (v: number) => { loud = v; sound.level = v; saveJson(LOUD, v); };
    const show = new URLSearchParams(location.search).has('matt') || new URLSearchParams(location.search).has('probe');

    const controls = makeControls((p: Press) => {
        wake();
        if (p === 'pause') { if (mode === 'ride') pause(); else if (mode === 'pause') ride(); else if (mode === 'map') unmap(); else if (mode === 'menu') close(); else if (mode === 'lobby') leave(); }
        else if (p === 'go') { const f = document.activeElement as HTMLElement | null; if (mode === 'ride' || mode === 'count') return; if (f?.matches('button') && over.contains(f)) f.click(); else if (mode === 'menu' || mode === 'pause') ride(); else if (mode === 'lobby') over.querySelector<HTMLElement>('.bg-go')?.click(); }
        else if (p === 'map') { if (part) return; if (mode === 'ride') pause(); if (mode === 'pause' || mode === 'menu') openMap(); else if (mode === 'map') unmap(); }
        else if (p === 'next') { music.next(); radio(); }
        else if (mode === 'ride' && r && view) {
            if (p === 'again') { again(view.world, r); view.cut(); } else if (p === 'top') { if (!part) top(); else if (!racingNow()) gather(); }
            else if (p === 'gear' && !r.air && r.down <= 0) { gear = r.gear = r.gear === 'ski' ? 'board' : 'ski'; keep(); say(gear === 'ski' ? 'Skidor' : 'Snowboard'); }
        }
    });
    if (TOUCH) controls.touchPad(hud);

    const say = (a: string, b = '', cls = '') => { const p = el(`bg-say ${cls}`, `<b>${a}</b>${b ? `<span>${b}</span>` : ''}`); says.prepend(p); while (says.children.length > 3) says.lastChild!.remove(); setTimeout(() => p.remove(), 2400); };
    const radio = () => { const s = music.song(); if (s) say(s.title, `${s.artist} · ${music.channel()}`, 'radio'); };
    /** Off from one of the places on the map, with a push: one is under way without knowing a key. */
    const top = (s: Pick<Start, 'x' | 'z' | 'yaw' | 'v'> = STARTS[0]!) => { if (!view) return; r = newRider(view.world, gear, s.x + (live && s === STARTS[0] ? (Math.random() - 0.5) * 7 : 0), s.z, s.yaw); r.vx = Math.sin(s.yaw) * s.v; r.vz = Math.cos(s.yaw) * s.v; park = null; whole = s === STARTS[0]; view.fear = calm(); view.beasts = makeBeasts(view.world); view.race = view.slide = null; rec = tape = null; ticks = 0; herds = 0; landedIn = home = false; view.cut(); berget.probe.rider = r; };

    // ---------- the day's three jobs (today.ts) ----------
    let jobs = today(loadJson(TODAY), dayOf(serverNow()));
    const newDay = () => { const d = dayOf(serverNow()); if (d !== jobs.day) jobs = today(jobs, d); };
    const did = (d: Did) => {
        newDay(); const c = count(jobs, d); if (c.changed) saveJson(TODAY, jobs);
        for (const j of c.done) { say('Uppdrag klart', j.text, 'bonus long'); sound.bells([784, 988, 1175]); }
        if (c.all) { say('Alla uppdrag klara', 'Nya i morgon', 'bonus long'); sound.bells([523, 659, 784, 1047, 1319]); }
    };
    const jobList = () => { newDay(); return `<section class="bg-jobs" aria-label="Dagens uppdrag"><h2>Dagens uppdrag</h2><ul>${jobsOf(jobs.day).map((j, i) => `<li class="${isDone(jobs, i) ? 'done' : ''}"><i></i><span>${j.text}</span>${isDone(jobs, i) ? '<q>klart</q>' : j.goal > 1 ? `<q>${jobs.n[i]} av ${j.goal}</q>` : ''}</li>`).join('')}</ul>${jobs.days ? `<p>Du har klarat alla tre ${jobs.days === 1 ? 'en dag' : `${jobs.days} dagar`}</p>` : ''}</section>`; };

    // ---------- riding with the others (live.ts) ----------
    const mates = new Map<number, Mate>(), tags = new Map<number, HTMLElement>(), placed = new Map<number, Name>(); let row: Name[] = [], namedAt = 0, toldAt = 0, listAt = 0, going: boolean | null = null, listed = '';
    const safe = (s: string) => { const e = document.createElement('i'); e.textContent = s; return e.innerHTML; };
    const alone = () => { telling.ride = undefined; going = null; part = null; mates.clear(); for (const t of tags.values()) t.remove(); tags.clear(); placed.clear(); if (view) view.mates = []; };
    const setLive = (on: boolean) => { live = on && !!net; keep(); if (live) view?.company(); else alone(); mateList(); };
    /** What is said of the others in the menu and the pause, with a way to each. */
    const mateList = () => {
        const box = over.querySelector<HTMLElement>('.bg-mates'); if (!box) return;
        const l = [...mates.values()], html = !live ? '' : !net!.online() ? '<p>Ingen kontakt med servern just nu. Du åker själv så länge.</p>' : groupList() + (l.length ? `<ul>${l.filter((m) => !m.list.at(-1)?.part).map((m) => `<li><b>${safe(m.name)}</b><button data-to="${m.id}">Åk till</button></li>`).join('')}</ul>` : '<p>Ingen annan är på fjället just nu. Du syns för den som kommer.</p>');
        if (html === listed && box.innerHTML) return; listed = html; box.innerHTML = html;
        box.querySelectorAll<HTMLElement>('[data-to]').forEach((b) => b.addEventListener('click', () => { const m = mates.get(Number(b.dataset.to)); if (m && view) { top(by(view.world, m)); ride(); } }));
        box.querySelectorAll<HTMLElement>('[data-join]').forEach((b) => b.addEventListener('click', () => join(Number(b.dataset.join)))); box.querySelector('.bg-found')?.addEventListener('click', () => join(0));
    };
    /** In the menu: the groups that wait, and one of one's own. */
    const groupList = () => mode !== 'menu' ? '' : `<ul class="bg-groups">${groups([...mates.values()], performance.now()).map((g) => { const m = g[0]!, on = g.some((k) => riding(k, m.part.go)); return `<li><b>${safe(whose(m.name))}</b><span>${g.length} av ${MOST}${on ? ', åker nu' : ', väntar'}</span>${g.length < MOST ? `<button data-join="${m.part.id}">Gå med</button>` : '<span>Full</span>'}</li>`; }).join('')}</ul><button class="bg-second bg-found">Starta en grupp</button>`;
    /** Hears the others, tells of oneself, and puts their names over them. */
    const together = (now: number) => {
        if (!live || !view || !r) return;
        const { came, gone } = hearAll(view.world, mates, net!); view.mates = [...mates.values()]; if (part) follow(now);
        if (mode === 'ride') { for (const m of came) say(m.name, 'åker också på fjället', 'long'); for (const m of gone) say(m.name, 'lämnade fjället'); }
        for (const m of gone) { tags.get(m.id)?.remove(); tags.delete(m.id); placed.delete(m.id); }
        if (now - listAt >= EVERY) { listAt = now; mateList(); }
        if (mode === 'load') { /* nothing to tell yet */ }
        else if (mode === 'menu') { telling.ride = undefined; going = null; }
        else if (due(now - toldAt, mode === 'ride', going)) { toldAt = now; going = mode === 'ride'; telling.ride = tellRide(r, inp.lean, now, going, part); }
        for (const m of view.mates) {
            const p = mode === 'ride' || mode === 'lobby' || mode === 'count' ? view.nameAt(m) : null; let t = tags.get(m.id); if (!p) { if (t) { t.style.display = 'none'; t.style.opacity = '0'; } placed.delete(m.id); continue; }
            if (!t) { t = el('bg-name', '<b></b><span></span>'); names.append(t); tags.set(m.id, t); }
            t.style.display = ''; let n = placed.get(m.id); if (!n) placed.set(m.id, n = newName(m.id));
            const far = p.d > 25 ? `${Math.round(p.d / 5) * 5} m` : ''; if (!n.w || t.firstChild!.textContent !== m.name || t.lastChild!.textContent !== far) { t.firstChild!.textContent = m.name; t.lastChild!.textContent = far; n.w = t.offsetWidth; n.h = t.offsetHeight; }
            n.x = p.x; n.y = p.y; n.d = p.d;
        }
        row = row.filter((n) => placed.get(n.id) === n); for (const n of placed.values()) if (!row.includes(n)) row.push(n);
        apart(row, Math.min(0.1, (now - namedAt) / 1000)); namedAt = now;
        for (const n of row) { const t = tags.get(n.id)!; if (!n.out) t.style.transform = `translate(${n.x.toFixed(1)}px, ${(n.y - n.up).toFixed(1)}px) translate(-50%, -100%)`; t.style.opacity = n.out ? '0' : String(Math.min(1, (430 - n.d) / 120)); }
    };

    // ---------- a group: wait together, start together (group.ts, lobby.ts) ----------
    let part: Part | null = null, all: Member[] = [], drawn = '', spot = '', beat = 0, back = 0;
    const clockNow = () => serverNow(), tellNow = () => { toldAt = -1e9; }, racingNow = () => !!part && part.go > 0 && part.time === 0;
    /** One's time in the race so far (s), what missed gates cost with it: by the clock all share, so a pause costs what it takes. */
    const raced = () => Math.max(0, -until(part!.go, clockNow()) / 1000) + MISS * missed; let missed = 0;
    const self = (): Member => ({ id: net!.me(), name: '', me: true, board: gear === 'board', part: part!, z: r!.z });
    const members = (now: number) => crew(part!.id, mates.values(), self(), now);
    /** Into group `id`, or a new one (0). */
    const join = (id: number) => { if (!net || !view || !r) return; missed = 0; part = { id: id || 1 + Math.floor(Math.random() * 999998), since: short(clockNow()), ready: false, course: 0, go: 0, time: 0 }; gather(); };
    const leave = () => { part = null; tellNow(); hud.classList.remove('wait'); top(); menu(); };
    /** Back to the row at the start, to wait for the next race. */
    const gather = () => {
        if (!part || !view) return; if (racingNow()) part.time = -1; part.ready = false; mode = 'lobby'; clearTimeout(back); controls.clear(); sound.quiet(); music.duck(false); hud.classList.remove('on'); hud.classList.add('wait'); over.className = 'bg-over bg-menu bg-lobby'; over.innerHTML = drawn = spot = ''; view.shot = 'crew'; view.cut(); follow(performance.now()); tellNow();
    };
    /** Everyone in it as heard, the one who leads followed, and the screen as it is now. */
    const follow = (now: number) => {
        const mine = part!, was = all.length; all = members(now); const lead = all[0]!.part;
        if (!racingNow() && mode !== 'count' && mine.course !== lead.course) { mine.course = lead.course; tellNow(); }
        const go = called(all, mine, clockNow()); if (go) { mine.course = lead.course; begin(go); return; }
        if (mode !== 'lobby') return;
        if (all.length > was && was) sound.bells([660, 880]);
        const i = Math.max(0, all.findIndex((m) => m.me)), at = `${mine.course}/${i}`; if (at !== spot) { spot = at; top(slot(mine.course, i, WAIT)); view!.row = slot(mine.course, 0, WAIT); tellNow(); }
        drawn = put(over, lobby(all, all.reduce((g, m) => (m.part.go && (!g || until(m.part.go, g) > 0) ? m.part.go : g), 0), clock, net!.online()), drawn, {
            ready: () => { mine.ready = !mine.ready; tellNow(); }, race: (n) => { mine.course = n; tellNow(); }, leave,
            start: () => { begin(short(clockNow() + COUNT)); },
        });
    };
    /** Off at `go`, all at once: until then one stands in the row and counts down. */
    const begin = (go: number) => {
        const mine = part!; Object.assign(mine, { go, time: 0, ready: false }); missed = 0; beat = 0; clearTimeout(back); tellNow(); top(slot(mine.course, Math.max(0, all.findIndex((m) => m.me)))); spot = ''; map = null;
        mode = 'count'; controls.clear(); music.duck(false); view!.shot = 'ride'; view!.cut(); hud.classList.remove('wait'); hud.classList.add('on'); over.className = 'bg-over bg-count'; over.innerHTML = '<p></p><b aria-live="assertive"></b>'; over.firstElementChild!.textContent = RACES[mine.course]!.name; (document.activeElement as HTMLElement | null)?.blur?.();
    };
    const counting = () => {
        const left = until(part!.go, clockNow()), n = Math.min(3, Math.ceil(left / 1000)); if (left <= 0) { push(view!.world, r!); whole = part!.course === TO_TOWN; sound.bells([1047, 1319], 0.3); ride(); say('Kör!', RACES[part!.course]!.name); return; }
        if (n !== beat) { beat = n; const b = over.lastElementChild!; b.textContent = String(n); b.animate([{ transform: 'scale(1.35)', opacity: 0 }, { transform: 'none', opacity: 1 }], 220); sound.bells([523], 0.3); }
    };
    /** Down, or given up (`time` -1): said, and soon back with the others. */
    const arrive = (time: number) => {
        const mine = part!; mine.time = time < 0 ? -1 : Math.max(1, Math.round(time * 100)); tellNow(); all = members(performance.now()); const n = order(all, mine.go).findIndex((m) => m.me) + 1;
        if (time >= 0) { say(all.length > 1 ? `${nth(n)} i mål` : 'I mål', clock(time), 'bonus'); sound.bells([523, 659, 784, 1047]); } else say('Du är ur loppet', 'Du är med i nästa', 'long');
        clearTimeout(back); back = window.setTimeout(() => { if (part === mine && mode === 'ride' && !racingNow()) gather(); }, time < 0 ? 1800 : 3600);
    };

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
            ${net ? `<div class="bg-live"><div class="bg-times" role="group" aria-label="Vilka du åker med">${([[false, 'Själv'], [true, 'Med andra']] as const).map(([e, n]) => `<button data-live="${e ? 1 : 0}" class="${e === live ? 'on' : ''}" aria-pressed="${e === live}">${n}</button>`).join('')}</div><span>Åk fritt med alla på berget, eller gå med i en grupp och starta samtidigt.</span></div><div class="bg-mates"></div>` : ''}
            <div class="bg-row"><button class="bg-go">Åk från toppen</button><button class="bg-second bg-tomap">Fjällkarta</button></div>
            ${jobList()}
            <dl class="bg-keys">${hands() === 'pad' ? padHelp(BERGET) : TOUCH ? '<div><dt>Spaken</dt><dd>sväng, fart framåt, broms bakåt</dd></div><div><dt>Hopp</dt><dd>håll och släpp</dd></div><div><dt>Räcken</dt><dd>åk upp på rampen, sväng för att vrida dig</dd></div>' : `<div><dt>A D</dt><dd>sväng, i luften snurra</dd></div><div><dt>W</dt><dd>fart, i luften framåtvolt</dd></div><div><dt>S</dt><dd>broms, i luften bakåtvolt</dd></div><div><dt>Mellanslag</dt><dd>håll och släpp för hopp</dd></div><div><dt>J K L I</dt><dd>grepp i luften</dd></div><div><dt>Räcken</dt><dd>åk upp på rampen, A D vrider dig</dd></div><div><dt>R T</dt><dd>res dig, till toppen</dd></div><div><dt>G</dt><dd>byt skidor och bräda</dd></div><div><dt>F</dt><dd>fjällkarta</dd></div><div><dt>Q</dt><dd>titta bakåt</dd></div>`}</dl>
            ${s ? `<div class="bg-foot">${music.channel()}: ${s.title}, ${s.artist}</div>` : ''}`;
        over.querySelectorAll<HTMLElement>('[data-gear]').forEach((b) => b.addEventListener('click', () => { gear = b.dataset.gear as Gear; keep(); if (r) r.gear = gear; over.querySelectorAll<HTMLElement>('[data-gear]').forEach((c) => { const on = c === b; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); }); }));
        const times = over.querySelectorAll<HTMLElement>('[data-evening]'); times.forEach((b) => b.addEventListener('click', () => { light(b.dataset.evening === '1'); times.forEach((c) => { const on = c === b; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); }); }));
        const lives = over.querySelectorAll<HTMLElement>('[data-live]'); lives.forEach((b) => b.addEventListener('click', () => { setLive(b.dataset.live === '1'); lives.forEach((c) => { const on = c === b; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); }); }));
        mateList();
        q('.bg-go').addEventListener('click', () => { top(); ride(); }); q('.bg-tomap').addEventListener('click', openMap);
    };
    let told0 = false; // the song is named once, at the first ride
    const ride = () => { if (!view || !r) return; const first = mode === 'menu' || mode === 'map'; map = null; mode = 'ride'; controls.clear(); if (first) view.cut(); view.shot = 'ride'; hud.classList.add('on'); over.className = 'bg-over'; over.innerHTML = ''; music.duck(false); (document.activeElement as HTMLElement | null)?.blur?.(); if (first && !told0) { told0 = true; radio(); } };
    const pause = () => {
        mode = 'pause'; sound.quiet(); clearTimeout(back); music.duck(true); over.className = 'bg-over bg-paused';
        over.innerHTML = `<div class="bg-title"><h1>Paus</h1></div><button class="bg-go">Fortsätt</button><button class="bg-top">Till toppen</button><button class="bg-tomap">Fjällkarta</button><button class="bg-change">Byt utrustning</button><button class="bg-light">${evening ? 'Byt till dag' : 'Byt till kväll'}</button><label class="bg-vol">Musik<input type="range" min="0" max="1" step="0.05" value="${music.volume}"></label><label class="bg-vol">Fjällets ljud<input type="range" min="0" max="1" step="0.05" value="${loud}"></label>${live ? '<div class="bg-mates"></div>' : ''}${jobList()}`; mateList();
        if (part) { // (in a group: the race goes on meanwhile)
            for (const s of ['.bg-tomap', '.bg-change', '.bg-mates']) over.querySelector(s)?.remove(); q('.bg-top').textContent = racingNow() ? 'Ge upp loppet' : 'Till gruppen'; q('.bg-top').insertAdjacentHTML('afterend', '<button class="bg-leave">Lämna gruppen</button>'); if (racingNow()) q('.bg-title').insertAdjacentHTML('beforeend', '<p>Loppets klocka går.</p>');
            q('.bg-go').addEventListener('click', ride); q('.bg-top').addEventListener('click', gather); q('.bg-leave').addEventListener('click', leave);
        } else { q('.bg-go').addEventListener('click', ride); q('.bg-tomap').addEventListener('click', openMap); q('.bg-top').addEventListener('click', () => { top(); ride(); }); q('.bg-change').addEventListener('click', () => { top(); menu(); }); } q('.bg-light').addEventListener('click', () => { light(!evening); ride(); });
        over.querySelectorAll<HTMLInputElement>('.bg-vol input').forEach((i, n) => i.addEventListener('input', () => (n ? setLoud : music.setVolume)(Number(i.value))));
    };
    q('.bg-pause').addEventListener('click', pause);
    // ---------- the map ----------
    const feats = () => (loadJson(FEATS) ?? {}) as Partial<Record<ContestId, number>>, amount = (id: ContestId, n: number) => `${pts(n)} ${CONTESTS[id].unit}`;
    const done = (id: string): Done => {
        const c = COURSES.find((k) => k.id === id); if (c) { const t = ((loadJson(TIMES) ?? {}) as Record<string, number>)[id]; return { name: c.name, best: t ? clock(t) : '', medal: t ? timeMedal(c, t) : 0 }; }
        const k = CONTESTS[id as ContestId], n = feats()[k.id]; return { name: k.name, best: n ? amount(k.id, n) : '', medal: n ? medalOf(k, n) : 0 };
    };
    const openMap = () => { if (!view || (mode !== 'menu' && mode !== 'pause')) return; from = mode; mode = 'map'; hud.classList.remove('on'); view.shot = 'map'; view.cut(); map = makeMapScreen(view, over, done, (s) => { top(s); ride(); }, unmap); };
    const unmap = () => { map = null; if (from === 'menu') { view!.cut(); menu(); } else { view!.shot = 'ride'; view!.cut(); view!.draw(r!, NO_INPUT, 0); hud.classList.add('on'); pause(); } };
    const away = () => { if (document.hidden && mode === 'ride') pause(); }; document.addEventListener('visibilitychange', away);
    const resize = () => { view?.resize(root.clientWidth, root.clientHeight); map?.draw(); }; addEventListener('resize', resize);

    // ---------- the ride ----------
    const events: Event[] = [], handle = (e: Event) => {
        view!.happened(e, r!);
        if (e.type === 'back') { view!.cut(); dip.animate([{ opacity: 1 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], 650); say('Fast', 'Du börjar om en bit upp', 'long'); return; }
        if (e.type === 'land' || e.type === 'jump') did(e);
        if (e.type === 'land') { flew = e.dist; if (e.hard > 4) controls.shake(Math.min(1, e.hard / 14)); if (e.hard > 2) sound.thud(Math.min(1, e.hard / 13), r!.firm < 0.5); if (e.dist > 14 && e.air > 1) say(`${e.dist.toFixed(0)} m`, 'hopp', 'long'); }
        else if (e.type === 'rail') { sound.clank(view!.world.rails[e.rail]!.kind === 'log'); controls.shake(0.25); }
        else if (e.type === 'trick') { if (park) { const n = parkTrick(park, e.name, e.points); say(e.name, `+${pts(n)}${n < e.points ? ', samma trick igen ger mindre' : ' i parken'}`); } else say(e.name, `+${pts(e.points)}`); best(); did(e); }
        else if (e.type === 'jump' && e.k === OVER_TRAIN) { feat('krosa', Math.round(flew)); if (e.first) { saveJson(JUMPS, (Number(loadJson(JUMPS)) || 0) | (1 << e.k)); best(); } }
        else if (e.type === 'jump' && e.first) {
            const k = KICKERS[e.k]!, had = (Number(loadJson(JUMPS)) || 0) | (1 << e.k); saveJson(JUMPS, had); sound.bells(e.wish ? [660, 880, 1320, 1760] : [660, 990]);
            say(k.name, `Hoppbonus +${pts(e.points)}${e.wish ? `, ${WISH[k.wish!]}` : ''}`, 'bonus'); best();
        }
        else if (e.type === 'crash') { sound.thud(1); controls.shake(1); if (e.why === 'bear') say('Björnen tog dig', 'Den ville bara leka', 'crash'); else if (e.why === 'slide') say('Lavinen tog dig', 'Åk genom startbågen och försök igen', 'crash'); else say('Vurpa', park ? `−${FALL} i parken` : '', 'crash'); if (park) parkFall(park); }
    };
    const best = () => { const b = Number(loadJson(BEST)) || 0; if (r!.score > b) saveJson(BEST, r!.score); }, give = (n: number) => { r!.score += n; best(); return `+${pts(n)}`; };
    /** Done in a contest: said with its medal, and kept when it is the best yet. */
    const feat = (id: ContestId, n: number) => {
        const c = CONTESTS[id], old = feats(), was = old[id] ?? 0, medal = medalOf(c, n), up = nextUp(c, n); if (n > was) saveJson(FEATS, { ...old, [id]: n });
        say(`${medal ? `${MEDAL[medal]} ` : ''}${amount(id, n)}`, `${c.name}${n > was && was ? ', nytt rekord' : up ? `, ${MEDAL[medal + 1]!.toLowerCase()} vid ${amount(id, up)}` : ''}`, 'bonus'); sound.bells(medal ? [523, 659, 784, 1047] : [523, 659]); did({ type: 'contest', id, medal });
    };
    /** Fireworks, if what just happened has any (cheer.ts). */
    const cheer = (e: Parameters<typeof rocketsFor>[0]) => { const f = rocketsFor(e); if (f) sound.rockets(view!.fireworks(f.n, f.at, speedOf(r!))); };
    /** Past a gate: how one lies against one's best. */
    const gate = (n: number) => { const t = view!.race?.t; if (t === undefined || !rec) return; rec.tape.gates[n] = t; late = tape ? behind(tape, n, t) : null; };
    /** The animals and the races, on by one of the rider's steps. */
    const life = (x0: number, z0: number) => {
        const v = view!, me = r!;
        const inIt = racingNow(); v.race = part && (!inIt || part.course === TO_TOWN) ? null : runRace(v.race, x0, z0, me.x, me.z, DT, raceEvents); if (rec && v.race) tick(rec, me, inp.lean, DT);
        for (const e of raceEvents.splice(0)) {
            const c = COURSES[e.course]!;
            if (e.type === 'start') { rec = record(me); tape = readTape(loadJson(SHADE + c.id)); late = null; if (!inIt) say(c.name, tape ? `Skuggning: åk mot ditt bästa, ${clock(tape.time)}` : 'Följ pilen mellan portarna', 'long'); sound.bells([523, 784]); }
            else if (e.type === 'gate') { sound.bells([1175], 0.1); gate(e.n); }
            else if (e.type === 'miss') { if (inIt) missed++; gate(e.n); say('Missad port', `+${MISS} sekunder`, 'crash'); sound.bells([220, 196], 0.25); }
            else if (e.type === 'off') { if (inIt) arrive(-1); else say(`${c.name} avbrutet`, 'Åk genom en startbåge för att börja om'); }
            else {
                const old = (loadJson(TIMES) ?? {}) as Record<string, number>, was = old[c.id], faster = !was || e.time < was; if (faster) saveJson(TIMES, { ...old, [c.id]: e.time });
                // the ride itself is kept when it is the best there is a tape of
                if (rec && (!tape || e.time < tape.time)) { rec.tape.time = e.time; rec.tape.gates[c.gates.length - 1] = e.time; saveJson(SHADE + c.id, rec.tape); }
                if (inIt) { arrive(raced()); give(300 + 400 * e.medal); cheer(e); did({ type: 'race', course: e.course, missed: e.missed, medal: e.medal }); } else {
                say(`${MEDAL[e.medal]} ${clock(e.time)}`, `${c.name}${faster && was ? ', nytt rekord' : ''} ${give(300 + 400 * e.medal)}`, 'bonus'); sound.bells([523, 659, 784, 1047]); cheer(e); did({ type: 'race', course: e.course, missed: e.missed, medal: e.medal }); }
            }
        }
        if (!v.race) rec = tape = null;
        if (!v.race && !part) park = runPark(park, x0, z0, me.x, me.z, parkEvents);
        for (const e of parkEvents.splice(0)) {
            if (e.type === 'start') { say(CONTESTS.park.name, 'Fem hopp och fem räcken. Olika trick ger mest', 'long'); sound.bells([523, 784]); }
            else if (e.type === 'finish') { feat('park', e.points); cheer(e); } else say('Parkfinalen avbruten', 'Åk genom den gula bågen för att börja om');
        }
        if (AVALANCHE && (!v.race || v.slide)) v.slide = runSlide(v.slide, x0, z0, me.x, me.z, DT, slideEvents);
        for (const e of slideEvents.splice(0)) {
            if (e.type === 'start') { say('Lavin!', `Åk för livet till nästa båge${asPlayed({ keys: '. Q: titta bakåt', touch: '', pad: `. ${named(BERGET.look)} bakåt: titta bakåt` })}`, 'crash'); sound.thud(1); controls.shake(1); }
            else if (e.type === 'caught') { if (me.down <= 0) crash(me, 'slide', events); else say('Lavinen tog dig', 'Åk genom startbågen och försök igen', 'crash'); }
            else if (e.type === 'aside') say('Du kom undan åt sidan', 'Åk hela vägen till bågen för medalj');
            else { feat('lavin', Math.max(1, Math.round(e.lead))); give(400); cheer(e); }
        }
        if (++ticks % 4) return;
        stepBeasts(v.world, v.beasts, [me], beastEvents);
        for (const e of beastEvents.splice(0)) {
            if (e.type === 'wake') { sound.roar(1); say('Björn!', 'Åk ifrån den', 'crash'); }
            else if (e.type === 'caught') { sound.roar(0.7); crash(me, 'bear', events); }
            else if (e.type === 'shaken') { const near = v.fear.near < CLOSE; say(near ? 'Nära ögat' : 'Björnen gav upp', near ? `Björnen var ${Math.max(1, Math.round(v.fear.near))} m bakom ${give(900)}` : give(400), 'bonus'); sound.bells(near ? [523, 660, 880, 1047] : [660, 880]); did({ type: 'shaken' }); }
        }
        herdT = !me.air && among(v.beasts, me) >= 3 ? herdT + BEAST_DT : 0;
        if (herdT > 2.5 && herds < 6) { herdT = -4; herds++; say('Med renarna', give(250), 'bonus'); sound.bells([784, 988]); did({ type: 'herd' }); }
    };
    // where the mountain ends: down in the valley one is told the way up, over the edge one is taken there
    let told = false;
    const ends = () => {
        if (r!.z > 1990 && !landedIn) { landedIn = true; say('OakValley Ski resort', 'Hoppa över tåget om du vågar'); }
        if (racingNow() && part!.course === TO_TOWN && !r!.air && inTown(r!.z)) { home = true; whole = false; arrive(raced()); cheer({ type: 'finish', course: 0, time: 0, missed: 0, medal: 3 }); }
        // home: through the arch on the square, or stopped before it. The whole way down is counted here, the last jump with it
        if (!home && !r!.air && (r!.z > GOAL.z || (r!.z > 1990 && speedOf(r!) < 2.5))) { home = true; if (whole) { whole = false; feat('topp', r!.score); } else { say('I mål', 'Välkommen till OakValley', 'bonus'); sound.bells([523, 659, 784, 1047]); } }
        if (Math.abs(r!.x) > 1225 || r!.z > 2200 || r!.z < -290) { if (part) { if (racingNow()) arrive(-1); gather(); return; } top(); told = false; say('Här slutar fjället', 'Du är på toppen igen'); }
        else if (r!.z > 1930 && speedOf(r!) < 4 && !told) { told = true; say('Nere på torget', asPlayed({ keys: 'T tar dig till toppen', touch: 'Pausa och välj Till toppen', pad: 'Pausa och välj Till toppen' })); }
        else if (r!.z < 1500) told = false;
    };
    // hunted (danger.ts): one's heart, what comes behind, and all the rest gone dull
    let stride = 0, growl = 0;
    const afraid = (dt: number) => {
        const v = view!, me = r!, f = v.fear, h = me.down > 0 ? null : hunter(v.beasts, me), s = v.slide?.on ? Math.max(0, lead(v.slide, me.z)) * 0.45 : null;
        if (h?.bear.mode === 'roar' && h.bear.t < 0.1) f.near = 1e9;
        if (fearful(f, h && s !== null ? Math.min(h.dist, s) : h ? h.dist : s, dt)) { sound.heart(f.k); if (f.k > 0.45) controls.shake(0.12 + 0.2 * f.k); }
        sound.fear(f.k); music.duck(1 - 0.72 * f.k); if (!h) return;
        const b = h.bear, a = speedOf(me) > 2 ? Math.atan2(me.vx, me.vz) : me.yaw, near = Math.max(0, 1 - h.dist / 45);
        if (b.mode === 'chase' && b.stride < stride) sound.leap(near, ((me.x - b.x) * Math.cos(a) + (b.z - me.z) * Math.sin(a)) / (h.dist || 1)); stride = b.stride;
        if ((growl -= dt) <= 0 && b.mode === 'chase' && h.dist < 12) { growl = 3.2; sound.roar(0.35 + 0.4 * near); }
    };
    let last = performance.now(), acc = 0; const took: number[] = [], cpu: number[] = []; let hudIn = 0;
    const frame = (now: number) => {
        raf = requestAnimationFrame(frame); const ms = now - last, dt = Math.min(0.05, ms / 1000); last = now; if (!view || !r) return;
        const t0 = performance.now(); inp = controls.read(dt); if (berget.probe.auto && mode === 'ride') inp = berget.probe.auto(r);
        if (mode === 'ride') { acc += dt; while (acc >= DT) { acc -= DT; const x0 = r.x, z0 = r.z; step(view.world, r, inp, events); life(x0, z0); } view.lag = (ticks % 4) * DT + acc; view.back = controls.back(); sound.slide(view.slide ? Math.min(1, view.slide.v / 12) * Math.max(0.12, 1 - Math.abs(lead(view.slide, r.z)) / 130) : 0); for (const e of events.splice(0)) handle(e); ends(); afraid(dt); const v = speedOf(r); sound.ride(v, r.down > 0 ? 1 : Math.min(1, Math.abs(r.edge) * 0.8 + Math.abs(r.skid) + r.slip / 12), r.firm, r.air, r.rail >= 0 ? view.world.rails[r.rail]!.kind : null); }
        if (mode === 'count') counting();
        if (mode !== 'pause') { shade ??= { r: newRider(view.world, gear), inp: { ...NO_INPUT } }; view.other = tape && rec && play(tape, rec.t, shade.r, shade.inp) ? shade : null; }
        together(now); if (mode !== 'pause') view.draw(r, mode === 'ride' ? inp : NO_INPUT, dt);
        if (mode === 'ride') view.pace(ms);
        took.push(ms); cpu.push(performance.now() - t0); if (took.length > 600) { took.shift(); cpu.shift(); }
        if ((hudIn -= dt) <= 0) { hudIn = 0.08; speed.textContent = String(Math.round(speedOf(r) * 3.6)); alt.textContent = String(Math.round(r.y)); score.textContent = pts(r.score); if (mode === 'ride') around(); if (show) { const s = stats(); meter.textContent = `${s.fps.toFixed(0)} bilder/s · bild ${s.size} · grafik ${s.gpu.toFixed(1)} ms · processor ${s.cpu.toFixed(1)} ms · ${s.calls} anrop · ${(s.triangles / 1e6).toFixed(2)} M trianglar`; } }
    };
    /** The words that follow what is round one: the race's clock, the bear behind, the jump ahead. */
    const around = () => {
        const v = view!, me = r!; did({ type: 'speed', kmh: Math.round(speedOf(me) * 3.6) }); let n = 0; for (let i = 0; i < KICKERS.length; i++) if (me.jumps & (1 << i)) n++;
        lamps.textContent = `Hopp ${n} av ${KICKERS.length}`;
        const c = v.race && COURSES[v.race.course]!; racing.classList.toggle('on', !!c || !!park || racingNow()); if (park) { const k = CONTESTS.park, u = nextUp(k, park.points); racing.innerHTML = `<b>${pts(park.points)}</b><span>${k.name}${u ? `, ${MEDAL[medalOf(k, park.points) + 1]!.toLowerCase()} vid ${pts(u)}` : ', guld'}</span>`; } if (c) racing.innerHTML = `<b>${clock(v.race!.t)}</b><span>${c.name}, port ${Math.min(v.race!.next, c.gates.length - 2)} av ${c.gates.length - 2}${v.race!.missed ? `, ${v.race!.missed} missade` : ''}</span>${late === null ? '' : `<em class="${late > 0 ? 'late' : 'early'}">${late > 0 ? '+' : '−'}${Math.abs(late).toFixed(2).replace('.', ',')} s</em>`}`;
        if (racingNow()) { const l = order(all, part!.go), n = l.findIndex((m) => m.me) + 1; racing.innerHTML = `<b>${clock(raced())}</b><span>${l.length > 1 ? `${nth(n)} av ${l.length}` : RACES[part!.course]!.name}${c ? `, port ${Math.min(v.race!.next, c.gates.length - 2)} av ${c.gates.length - 2}` : ''}${missed ? `, ${missed} missade` : ''}</span>`; }
        const h = hunter(v.beasts, me), s = v.slide?.on ? Math.max(0, lead(v.slide, me.z)) : -1; bear.classList.toggle('on', !!h || s >= 0); root.classList.toggle('chased', s >= 0);
        if (s >= 0) { bear.firstElementChild!.textContent = `Lavinen ${Math.round(s)} m bakom`; (bear.lastElementChild as HTMLElement).style.transform = `scaleX(${Math.max(0.03, 1 - s / 110)})`; }
        else if (h) { bear.firstElementChild!.textContent = `Björn ${Math.max(1, Math.round(h.dist))} m`; (bear.lastElementChild as HTMLElement).style.transform = `scaleX(${Math.max(0.03, 1 - h.dist / 50)})`; }
        let to = -1, d = 120; if (!me.air) KICKERS.forEach((k, i) => { const dx = k.x - me.x, dz = k.z - me.z, a = dx * Math.sin(k.yaw) + dz * Math.cos(k.yaw), u = Math.abs(dx * Math.cos(k.yaw) - dz * Math.sin(k.yaw)); if (a > 6 && a < d && u < 22 && !(me.jumps & (1 << i))) { d = a; to = i; } });
        const q = me.air ? undefined : v.world.rails.find((o) => { const a = -along(o, me.x, me.z); return a > 3 && a < Math.min(45, d) && Math.abs(beside(o, me.x, me.z)) < 9; });
        const k = KICKERS[to]; nextJump.classList.toggle('on', !!k || !!q); if (q) nextJump.innerHTML = `<b>${RAIL_NAME[q.kind]}</b> ${Math.round(-along(q, me.x, me.z))} m<span>Upp på rampen, sväng för att vrida dig</span>`; else if (k) nextJump.innerHTML = `<b>${k.name}</b> ${Math.round(d)} m${k.wish ? `<span>Gör ${k.wish === 'grab' ? 'ett grepp' : k.wish === 'spin' ? 'ett helt varv' : 'en volt'}: +500</span>` : ''}`;
    };
    const stats = () => { const n = Math.min(took.length, 240) || 1, a = took.slice(-n), s = [...took].sort((x, y) => x - y); return { fps: 1000 / (a.reduce((x, y) => x + y, 0) / n), p99: s[Math.floor(s.length * 0.99)] ?? 0, worst: s[s.length - 1] ?? 0, cpu: cpu.slice(-n).reduce((x, y) => x + y, 0) / n, gpu: view?.gpuMs ?? 0, size: view ? view.size.join('×') : '', scale: view?.scale ?? 1, calls: view?.counts.calls ?? 0, triangles: view?.counts.triangles ?? 0, textures: view?.counts.textures ?? 0 }; };

    const t0 = performance.now(); let ready = 0;
    Promise.all([makeMountain((p) => { parts.mountain = p; bar(); }), loadModels((p) => { parts.models = p; bar(); })]).then(([b, m]: [Baked, Models]) => {
        if (closed) return;
        view = new MountainView(canvas, b, m, LITE ? 'low' : 'high', LITEST); view.evening = evening; if (live) view.company(); berget.probe.view = view; resize(); top(); ready = performance.now() - t0; menu(); root.classList.add('ready');
    }, (e: Error) => { if (closed) return; console.error(e); over.innerHTML = `<div class="bg-title"><h1>Fjället gick inte att öppna</h1><p>Ladda om sidan och försök igen.</p></div>`; });
    raf = requestAnimationFrame(frame);

    function close() {
        if (closed) return; closed = true; here.on = false; clearTimeout(back); cancelAnimationFrame(raf); removeEventListener('resize', resize); document.removeEventListener('visibilitychange', away); controls.close(); sound.close(); music.stop(); alone(); view?.dispose(); view = null; Object.assign(berget.probe, { view: null, rider: null, auto: null }); root.remove(); onClose();
    }
    const berget: Berget = { close, probe: { view: null, rider: null, auto: null, state: () => ({ mode, live, group: part && all.map((m) => ({ ...m, part: { ...m.part } })), mates: [...mates.values()].map((m) => ({ name: m.name, x: m.r.x, y: m.r.y, z: m.r.z, air: m.r.air })), ready: Math.round(ready), music: music.playing(), ...stats(), rider: r && { gear: r.gear, x: r.x, y: r.y, z: r.z, v: speedOf(r) * 3.6, edge: r.edge, air: r.air, down: r.down, score: r.score } }) } };
    out = close; here.on = true;
    return berget;
}
