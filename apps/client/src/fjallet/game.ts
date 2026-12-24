// Paradisfjället, the game: loaded when one goes through the portal (FjallGate.tsx), on a full-screen
// layer of its own over the town. The menu (snowboard or skis, the colours, the keys), the countdown,
// the run with its HUD, pause, and the result with this device's records. Keys go to the game while
// it is open (as the arcade's do); the town stands still behind it and isn't drawn.
import { signal } from 'sigx';
import { LITE, TOUCH } from '../device.ts';
import { gameScreen } from '../games/gameScreen.ts';
import { takeMusic } from '../radio/ownMusic.ts';
import { typingIn } from '../hud/typing.ts';
import { loadJson, saveJson } from '../storage.ts';
import { FINISH } from './course.ts';
import { Sound } from './music.ts';
import { NO_INPUT, newRider, restart, speedOf, step, type Event, type Gear, type Input, type Rider } from './ride.ts';
import { FjallScene, LOOKS } from './scene.ts';
import { fjallProbe } from './state.ts';
import './fjallet.css';
import { FJALLET, holds, padLine, type Does } from '../input/games.ts';
import { gamepad } from '../input/pad.ts';
import { btn, hands, told } from '../input/playing.ts';

/** The hill on the page now: the bar over it has the way out and the sound (games/GameBar.tsx). */
const here = signal({ on: false });
let out = () => {};
gameScreen({ on: () => here.on, full: true, ownStart: true, leave: () => out() });

type Mode = 'menu' | 'count' | 'ride' | 'pause' | 'done';
type Best = { time: number; score: number };
const BEST_KEY = 'elmhood:fjallet-best', PICK_KEY = 'elmhood:fjallet-pick';
const DT = 1 / 120;

const fmtTime = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
const fmtPts = (n: number) => Math.round(n).toLocaleString('sv-SE');
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, html = '') => { const e = document.createElement(tag); e.className = cls; if (html) e.innerHTML = html; return e; };

const KEYS: Record<string, string> = {
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    Space: 'jump', ShiftLeft: 'boost', ShiftRight: 'boost', KeyE: 'boost', KeyJ: 'g1', KeyK: 'g2', KeyL: 'g3', KeyI: 'g4',
    Digit1: 'g1', Digit2: 'g2', Digit3: 'g3', Digit4: 'g4',
};

/** Opens the game. `onClose` runs when the player leaves it. */
export function openFjallet(onClose: () => void): { close(): void } {
    const pick = (loadJson(PICK_KEY) ?? {}) as { gear?: Gear; look?: number };
    let gear: Gear = pick.gear === 'ski' ? 'ski' : 'board', look = Math.min(LOOKS.length - 1, Math.max(0, pick.look ?? 0));
    let mode: Mode = 'menu', count = 0, closed = false;
    let r: Rider = newRider(gear);

    // ---------- the page ----------
    const root = el('div', 'fj');
    root.setAttribute('data-hud-free', '');
    const canvas = el('canvas', 'fj-canvas');
    const hud = el('div', 'fj-hud');
    hud.innerHTML = `
        <div class="fj-tl"><div class="fj-time">0:00.00</div><div class="fj-speed"><b>0</b><span>km/h</span></div></div>
        <div class="fj-tr"><div class="fj-score">0</div><div class="fj-combo"></div></div>
        <div class="fj-section"></div>
        <div class="fj-tricks"></div>
        <div class="fj-meter"><div class="fj-meter-fill"></div><span>BOOST</span></div>
        <div class="fj-progress"><i></i></div>
        <button class="fj-pausebtn" aria-label="Paus">❚❚</button>`;
    const overlay = el('div', 'fj-over');
    const speedFx = el('div', 'fj-speedfx');
    root.append(canvas, speedFx, hud, overlay);
    document.body.append(root);
    (document.activeElement as HTMLElement | null)?.blur?.(); // keys are the game's now, not a field's
    const q = <T extends HTMLElement>(s: string) => root.querySelector(s) as T;
    const timeEl = q('.fj-time'), speedEl = q('.fj-speed b'), scoreEl = q('.fj-score'), comboEl = q('.fj-combo');
    const sectionEl = q('.fj-section'), tricksEl = q('.fj-tricks'), meterEl = q('.fj-meter'), meterFill = q('.fj-meter-fill'), progEl = q('.fj-progress i');

    const sound = new Sound(), giveBack = takeMusic(); // the radio and the music player wait while the hill plays
    const scene = new FjallScene(canvas, gear, LOOKS[look]!, LITE);
    const resize = () => scene.resize(root.clientWidth, root.clientHeight);
    resize();
    addEventListener('resize', resize);
    scene.snap(r);

    // ---------- input ----------
    const held: Record<string, boolean> = {};
    const touch = { x: 0, y: 0, jump: false, boost: false, grab: false };
    const down = (e: KeyboardEvent) => {
        e.stopPropagation();
        if (typingIn(e.target)) return;
        if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); if (!e.repeat) escape(); return; }
        if (e.code === 'KeyR' && !e.repeat && (mode === 'ride' || mode === 'pause' || mode === 'done')) { go(); return; }
        if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat && (mode === 'menu' || mode === 'done')) { e.preventDefault(); go(); return; }
        const k = KEYS[e.code];
        if (k) { held[k] = true; e.preventDefault(); }
    };
    // (the town hears it too: one walks in with W down)
    const up = (e: KeyboardEvent) => { const k = KEYS[e.code]; if (k) held[k] = false; };
    const blur = () => { for (const k of Object.keys(held)) held[k] = false; if (mode === 'ride') pause(); };
    addEventListener('keydown', down, true);
    addEventListener('keyup', up, true);
    addEventListener('blur', blur);

    let padStart = false;
    const input = (): Input => {
        const i: Input = { ...NO_INPUT };
        let sx = (held.right ? 1 : 0) - (held.left ? 1 : 0), py = (held.up ? 1 : 0) - (held.down ? 1 : 0);
        let jump = !!held.jump, boost = !!held.boost, grab = held.g1 ? 1 : held.g2 ? 2 : held.g3 ? 3 : held.g4 ? 4 : 0;
        const gp = gamepad();
        if (gp) {
            const b = (n: number) => !!gp.buttons[n]?.pressed, on = (d: Does) => holds(gp, d);
            const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0;
            if (Math.abs(ax) > 0.15) sx = ax; if (Math.abs(ay) > 0.3) py = -ay;
            if (b(14)) sx = -1; if (b(15)) sx = 1; if (b(12)) py = 1; if (b(13)) py = -1;
            jump ||= on(FJALLET.jump); boost ||= on(FJALLET.boost);
            grab ||= on(FJALLET.g1) ? 1 : on(FJALLET.g2) ? 2 : on(FJALLET.g3) ? 3 : on(FJALLET.g4) ? 4 : 0;
            const st = on(FJALLET.pause);
            if (st && !padStart) escape();
            padStart = st;
        }
        if (touch.x || touch.y) { sx = touch.x; py = touch.y; }
        jump ||= touch.jump; boost ||= touch.boost; if (touch.grab) grab = 1;
        i.steer = Math.max(-1, Math.min(1, sx)); i.pitch = Math.max(-1, Math.min(1, py));
        i.tuck = py > 0.4; i.brake = py < -0.5; i.jump = jump; i.boost = boost; i.grab = grab;
        return i;
    };

    // touch: a stick on the left half, buttons on the right
    if (TOUCH) {
        const pad = el('div', 'fj-touch');
        pad.innerHTML = `<div class="fj-stick"><i></i></div><div class="fj-btns"><button data-k="grab">GRAB</button><button data-k="boost">BOOST</button><button data-k="jump" class="big">HOPPA</button></div>`;
        hud.append(pad);
        const stick = pad.querySelector('.fj-stick') as HTMLElement, knob = stick.querySelector('i') as HTMLElement;
        let id = -1, cx = 0, cy = 0;
        stick.addEventListener('pointerdown', (e) => { id = e.pointerId; cx = e.clientX; cy = e.clientY; stick.setPointerCapture(id); });
        stick.addEventListener('pointermove', (e) => {
            if (e.pointerId !== id) return;
            const dx = (e.clientX - cx) / 50, dy = (e.clientY - cy) / 50, l = Math.max(1, Math.hypot(dx, dy));
            touch.x = dx / l; touch.y = -dy / l;
            knob.style.transform = `translate(${(dx / l) * 40}px, ${(dy / l) * 40}px)`;
        });
        const end = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; touch.x = 0; touch.y = 0; knob.style.transform = ''; };
        stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
        for (const b of pad.querySelectorAll('button')) {
            const k = (b as HTMLElement).dataset.k as 'jump' | 'boost' | 'grab';
            b.addEventListener('pointerdown', (e) => { e.preventDefault(); touch[k] = true; b.classList.add('on'); });
            for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { touch[k] = false; b.classList.remove('on'); });
        }
    }
    q('.fj-pausebtn').addEventListener('click', () => escape());
    root.addEventListener('pointerdown', () => { if (sound.ctx.state !== 'running') void sound.ctx.resume(); });

    // ---------- the screens ----------
    const bests = (): Partial<Record<Gear, Best>> => (loadJson(BEST_KEY) ?? {}) as Partial<Record<Gear, Best>>;
    const enter = () => told({ keys: 'Enter', touch: '', pad: btn('A') });
    const menu = () => {
        mode = 'menu'; hud.classList.remove('on'); sound.level = 0; sound.muffle(false); sound.hush();
        const b = bests();
        const card = (g: Gear, icon: string, name: string, tag: string) => `
            <button class="fj-card${gear === g ? ' on' : ''}" data-gear="${g}"><span class="fj-icon">${icon}</span><b>${name}</b><em>${tag}</em>
            <small>${b[g] ? `Rekord ${fmtTime(b[g]!.time)} · ${fmtPts(b[g]!.score)} p` : 'Inget rekord än'}</small></button>`;
        overlay.className = 'fj-over fj-menu';
        overlay.innerHTML = `
            <div class="fj-logo"><span>PARADIS</span><b>FJÄLLET</b><i>Snowboard &amp; skidor</i></div>
            <div class="fj-cards">${card('board', '🏂', 'Snowboard', 'Spinn, flippa, grinda')}${card('ski', '⛷️', 'Skidor', 'Snabbare svängar')}</div>
            <div class="fj-looks">${LOOKS.map((l, i) => `<button class="fj-look${i === look ? ' on' : ''}" data-look="${i}" style="--a:${l.jacket};--b:${l.board}" aria-label="Färg ${i + 1}"></button>`).join('')}</div>
            <button class="fj-go">ÅK! <kbd>${enter()}</kbd></button>
            <div class="fj-keys">${hands() === 'pad' ? padLine(FJALLET) : TOUCH
                ? 'Spaken: styr, i luften spinn och flippa · HOPPA: håll och släpp · BOOST: fart · GRAB: håll i luften'
                : 'A/D styr och spinner · W tuckar, i luften frontflip · S bromsar, i luften backflip · Space håll och släpp: hopp · Shift boost · J K L I grabs · R börja om · Esc paus'}</div>
            <div class="fj-tips">Landa med brädan rakt fram eller baklänges. Trick fyller boostmätaren, och full mätare ger TURBO. Flyg genom ringarna för extra fart.</div>`;
        overlay.querySelectorAll<HTMLElement>('[data-gear]').forEach((c) => c.addEventListener('click', () => { gear = c.dataset.gear as Gear; savePick(); scene.setRider(gear, LOOKS[look]!); r = newRider(gear); scene.snap(r); menu(); }));
        overlay.querySelectorAll<HTMLElement>('[data-look]').forEach((c) => c.addEventListener('click', () => { look = Number(c.dataset.look); savePick(); scene.setRider(gear, LOOKS[look]!); menu(); }));
        q('.fj-go').addEventListener('click', go);
        sound.start();
    };
    const savePick = () => saveJson(PICK_KEY, { gear, look });

    /** A new run: the countdown, then off. */
    const go = () => {
        if (sound.ctx.state !== 'running') void sound.ctx.resume();
        sound.start();
        r = newRider(gear); restart(r); scene.snap(r);
        mode = 'count'; count = 3.2; hud.classList.add('on');
        overlay.className = 'fj-over fj-count'; overlay.innerHTML = '<b></b>';
        tricksEl.innerHTML = ''; comboEl.textContent = '';
        sound.level = 1; sound.muffle(false);
    };
    const pause = () => {
        if (mode !== 'ride' && mode !== 'count') return;
        mode = 'pause'; sound.muffle(true); sound.hush();
        overlay.className = 'fj-over fj-pause';
        overlay.innerHTML = `<h2>Paus</h2><button class="fj-resume">Fortsätt</button><button class="fj-again">Börja om</button>
            <label class="fj-vol">Hur högt <input type="range" min="0.1" max="1" step="0.05" value="${sound.volume}"></label>
            <button class="fj-menu-btn">Byt utrustning</button>`;
        q('.fj-resume').addEventListener('click', resume);
        q('.fj-again').addEventListener('click', go);
        q('.fj-menu-btn').addEventListener('click', menu);
        (q('.fj-vol input') as HTMLInputElement).addEventListener('input', (e) => sound.setVolume(Number((e.target as HTMLInputElement).value)));
    };
    const resume = () => { mode = r.started ? 'ride' : 'count'; if (!r.started) count = Math.max(count, 1.2); overlay.className = 'fj-over'; overlay.innerHTML = ''; sound.muffle(false); };
    const escape = () => { if (mode === 'ride' || mode === 'count') pause(); else if (mode === 'pause') resume(); else if (mode === 'done') menu(); else close(); };
    const done = (time: number, score: number) => {
        mode = 'done'; sound.level = 1; sound.cheer();
        const all = bests(), old = all[gear];
        const recT = !old || time < old.time, recS = !old || score > old.score;
        all[gear] = { time: recT ? time : old!.time, score: recS ? score : old!.score };
        saveJson(BEST_KEY, all);
        overlay.className = 'fj-over fj-done';
        overlay.innerHTML = `<h2>I MÅL!</h2>
            <div class="fj-res"><div><span>Tid</span><b>${fmtTime(time)}</b>${recT ? '<em>Nytt rekord!</em>' : `<small>Rekord ${fmtTime(old!.time)}</small>`}</div>
            <div><span>Poäng</span><b>${fmtPts(score)}</b>${recS ? '<em>Nytt rekord!</em>' : `<small>Rekord ${fmtPts(old!.score)}</small>`}</div>
            <div><span>Bästa trick</span><b class="fj-best">${r.bestName || '–'}</b><small>${r.best ? fmtPts(r.best) + ' p' : ''}</small></div></div>
            <button class="fj-go">Åk igen <kbd>${enter()}</kbd></button><button class="fj-menu-btn">Byt utrustning</button>`;
        q('.fj-go').addEventListener('click', go);
        q('.fj-menu-btn').addEventListener('click', menu);
    };

    // ---------- what happens on the run ----------
    const pop = (text: string, sub = '', cls = '') => {
        const p = el('div', `fj-pop ${cls}`, `<b>${text}</b>${sub ? `<span>${sub}</span>` : ''}`);
        tricksEl.prepend(p);
        while (tricksEl.children.length > 4) tricksEl.lastChild!.remove();
        setTimeout(() => p.remove(), 1800);
    };
    let sectionT = 0, bigAir = 0, hold = 0;
    // a white flash over the screen: a big landing, a big trick
    const flashEl = el('div', 'fj-flash'); root.append(flashEl);
    const flash = () => { flashEl.classList.remove('on'); void flashEl.offsetWidth; flashEl.classList.add('on'); };
    const handle = (ev: Event[]) => {
        for (const e of ev) switch (e.type) {
            case 'trick': pop(e.name, `+${fmtPts(e.points)}`); sound.trick(e.points); if (e.points > 600) flash(); break;
            case 'bank': if (e.mult > 1 || e.points > 800) pop(`${fmtPts(e.points)}`, `kombo ×${e.mult}`, 'bank'); sound.bank(e.points); break;
            case 'crash': pop('VURPA!', '', 'crash'); sound.crash(); scene.bump(0.5); scene.puff(r, 2); sound.muffle(true); setTimeout(() => { if (mode === 'ride') sound.muffle(false); }, 1500); break;
            case 'land': sound.land(e.hard); if (e.hard > 5) { scene.bump(Math.min(0.5, e.hard * 0.035)); scene.puff(r, Math.min(2, e.hard / 6)); } if (bigAir > 1.2) { flash(); hold = 0.07; } break;
            case 'takeoff': bigAir = 0; sound.takeoff(); break;
            case 'ring': pop('FARTRING', '+boost', 'ring'); sound.ring(); break;
            case 'turbo': pop('TURBO!', 'fri boost och dubbla poäng', 'turbo'); sound.turbo(); break;
            case 'section': sectionEl.textContent = e.name; sectionEl.classList.add('on'); sectionT = 2.2; break;
            case 'finish': done(e.time, e.score); break;
            case 'grind': break;
        }
    };

    // ---------- the loop ----------
    let last = performance.now(), acc = 0, raf = 0, lastCount = 4, drawMs = 0;
    const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        const inp = mode === 'ride' ? input() : NO_INPUT;
        if (mode === 'count') input();   // (Start pauses then too; the cards are input/focus.ts')
        if (mode === 'count') {
            count -= dt;
            const n = Math.ceil(count - 0.2);
            if (n !== lastCount) {
                lastCount = n;
                const b = overlay.querySelector('b');
                if (b) { b.textContent = n > 0 ? String(n) : 'KÖR!'; b.classList.remove('beat'); void b.offsetWidth; b.classList.add('beat'); }
                sound.beep(n <= 0);
            }
            if (count <= 0.2) { mode = 'ride'; r.started = true; lastCount = 4; setTimeout(() => { if (mode === 'ride') { overlay.className = 'fj-over'; overlay.innerHTML = ''; } }, 600); }
        }
        if (mode === 'ride' || mode === 'done') {
            // a hit-stop: the world holds a moment on a big landing
            if (hold > 0) hold -= dt; else acc += dt;
            if (r.air) bigAir = Math.max(bigAir, r.airT);
            while (acc >= DT) { acc -= DT; handle(step(r, inp, DT)); }
        }
        // the HUD
        const v = speedOf(r);
        if (mode === 'ride' || mode === 'count' || mode === 'pause') {
            timeEl.textContent = fmtTime(r.t);
            speedEl.textContent = String(Math.round(v * 3.6));
            scoreEl.textContent = fmtPts(r.score);
            comboEl.textContent = r.combo.points > 0 ? `${fmtPts(r.combo.points)} × ${r.combo.mult}` : '';
            meterFill.style.width = `${r.turbo > 0 ? (r.turbo / 10) * 100 : r.meter}%`;
            meterEl.classList.toggle('turbo', r.turbo > 0);
            meterEl.classList.toggle('full', r.meter > 60);
            progEl.style.width = `${Math.max(0, Math.min(1, -r.z / FINISH)) * 100}%`;
        }
        if (sectionT > 0) { sectionT -= dt; if (sectionT <= 0) sectionEl.classList.remove('on'); }
        const boosting = mode === 'ride' && inp.boost && (r.turbo > 0 || r.meter > 0);
        speedFx.style.opacity = String(mode === 'ride' ? Math.min(1, Math.max(0, (v - 20) / 22)) * 0.85 + (boosting ? 0.35 : 0) : 0);
        root.classList.toggle('fj-turbo', r.turbo > 0 && mode === 'ride');
        sound.level = mode === 'menu' ? 0 : r.turbo > 0 ? 2 : 1;
        if (mode === 'ride') sound.ride(v, Math.min(1, Math.abs(inp.steer) * 0.8 + (inp.brake ? 1 : 0)), !!r.grind, r.air, r.airT);
        const crouch = r.held ? r.charge / 0.55 : inp.tuck ? 0.75 : 0.25;
        const t0 = performance.now();
        scene.draw(r, dt, crouch, Math.min(1, Math.abs(inp.steer) + (inp.brake ? 1 : 0)), boosting, inp.steer);
        drawMs += (performance.now() - t0 - drawMs) * 0.1;
    };
    raf = requestAnimationFrame(frame);
    menu();

    fjallProbe.state = () => ({ mode, gear, s: Math.round(-r.z), speed: Math.round(speedOf(r) * 3.6), air: r.air, grind: !!r.grind, score: r.score, t: r.t, finished: r.finished, meter: Math.round(r.meter), turbo: r.turbo > 0, drawMs: Math.round(drawMs * 10) / 10, calls: scene.renderer.info.render.calls, tris: scene.renderer.info.render.triangles });
    fjallProbe.scene = scene;
    fjallProbe.start = (g: Gear) => { gear = g; scene.setRider(gear, LOOKS[look]!); go(); };

    function close() {
        if (closed) return;
        closed = true;
        here.on = false;
        cancelAnimationFrame(raf);
        removeEventListener('keydown', down, true);
        removeEventListener('keyup', up, true);
        removeEventListener('blur', blur);
        removeEventListener('resize', resize);
        sound.close();
        giveBack();
        scene.dispose();
        root.remove();
        fjallProbe.state = () => null; fjallProbe.start = null; fjallProbe.scene = null;
        onClose();
    }
    out = close; here.on = true;
    return { close };
}
