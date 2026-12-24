// The summer course, played: loaded when one goes through the door. The loading, the aim and the stroke, the
// few words on the screen, and out through the door again. Alone the page keeps the score by itself; in a round (a game at
// the board, up to four) the server's card does, as in the cellar: one ball at a time, everybody rolls every putt (round.ts).
import { signal } from 'sigx';
import { LITE } from '../../device.ts';
import { gameScreen } from '../../games/gameScreen.ts';
import { padNav } from '../../games/pad.ts';
import { typingIn } from '../../hud/typing.ts';
import { serverNow } from '../../net/clock.ts';
import { strength } from '../putting.ts';
import { carry, lieHeight, pathAt, shoot, speedOf, type Shot } from '../sim.ts';
import { sounds, themeSound } from '../sound.ts';
import { MINI_SUMMER, type MiniCard } from '@elmhood/protocol';
import { ANSWER, heard } from '../../games/heard.ts';
import { play } from '../../games/state.ts';
import { ballColour, mini, MOST, myMiniCard, overPar, parText, scoreWord, sendMini } from '../store.ts';
import { active, ENDED, GRACE, lieOf, lineUp, mayPutt, SEEN } from './round.ts';
import { address } from './floor.ts';
import { SOMMAR } from './holes.ts';
import type { Baked } from './bake.ts';
import { bakeLand } from './baking.ts';
import { loadModels, type Models } from './models.ts';
import { GRADES, SummerView, type Grade } from './view/scene.ts';
import '../minigolf.css';
import './sommar.css';
import { hits, padLine, MINIGOLF as PAD } from '../../input/games.ts';
import { gamepad } from '../../input/pad.ts';
import { told } from '../../input/playing.ts';

/** The course on the page now: the bar over it has the way out (games/GameBar.tsx). */
const here = signal({ on: false });
let out = () => {};
gameScreen({ on: () => here.on, full: true, leave: () => out() });

const metres = (m: number) => m.toFixed(1).replace('.', ',') + ' m';
const TIPS = ['Vänta tills tåget har åkt förbi', 'Ta fart uppför backen, in genom porten', 'Vänta på dörrarna, sedan bär rullbanden bollen', 'Runt muren, förbi målvakten. Bäst väg är genom krysset', 'Slå när första blomman slår ut, så följer de andra efter', 'Slå när lampan lyser grönt, då ligger färjan inne', 'Slå när en randig skovel har gått förbi', 'Älgen lyfter snart huvudet, då är genvägen fri', 'Ta fart uppför, runt vulkanen och ner i kratern'];
/** `round`: play the round of the server's I am in; `leave`: out of it. `others`: alone, and one would rather play with others. */
export type Ways = { round?: boolean; leave?: () => void; others?: () => void };
export type Summer = { round: boolean; close(): void; /** the first card on a new connection */ back(c: MiniCard): void; probe: { view: SummerView | null; to(k: number): void; state(): object; putt(aim: number, v: number): void; auto(): Promise<number> } };

/** Everything the island needs, on its way: begun when one stands at the door, or when one goes in. */
type Coming = { grade: Grade; got: Promise<[Models, Baked]>; say: (part: number) => void };
let coming: Coming | null = null;
export function prepare(): Coming {
    if (coming) return coming; const grade: Grade = new URLSearchParams(location.search).get('grad') === 'low' || LITE ? 'low' : 'high', part = [0, 0], say = (k: number) => (p: number) => { part[k] = p; mine.say((part[0]! + part[1]!) / 2); };
    const mine: Coming = { grade, say: () => {}, got: Promise.all([loadModels(say(0)), bakeLand(GRADES[grade], say(1))]) }, drop = () => { if (coming === mine) coming = null; };
    coming = mine; mine.got.then(() => setTimeout(drop, 60_000), drop); return mine;   // who walks on past the door doesn't carry an island
}

/** `onClose`: one has gone out again (or it couldn't be loaded). */
export function openSummer(onClose: () => void, ways: Ways = {}): Summer {
    const round = !!ways.round;
    let hole = 0, h = SOMMAR[0]!; const card: number[] = [], root = document.createElement('div'), ask = new URLSearchParams(location.search); root.className = 'so'; root.setAttribute('data-hud-free', '');
    root.innerHTML = `<canvas class="so-canvas"></canvas><div class="mg-game so-hud" hidden><div class="mg-drag"></div>
        <div class="mg-bar"><b class="mg-hole"></b><strong></strong><span class="so-par"></span><span class="so-strokes">Slag 0</span><button class="so-look">Överblick</button><button class="so-others" hidden>Spela med andra</button></div>
        <div class="mg-score so-who" hidden></div>
        <div class="mg-tip"></div><div class="mg-meter"><div class="mg-how"></div><label>Styrka <b class="so-power"></b></label><input type="range" min="0" max="1" step="0.002" aria-label="Styrka"><button class="mg-hit">Slå</button><small></small></div></div>
        <div class="so-done" hidden></div><div class="so-load"><h1>Sommarbanan</h1><p>Dörren öppnas till ön.</p><div class="so-bar"><i></i></div></div><div class="so-ms" hidden></div>`;
    document.body.append(root); (document.activeElement as HTMLElement | null)?.blur?.(); document.exitPointerLock?.();
    const q = <T extends HTMLElement>(s: string) => root.querySelector(s) as T, hud = q('.so-hud'), tip = q('.mg-tip'), meter = q('.mg-meter'), range = q<HTMLInputElement>('.mg-meter input'), done = q('.so-done'), ms = q('.so-ms'), drag = q('.mg-drag');
    let view: SummerView | null = null, closed = false, raf = 0, last = 0, arrived = 0;
    let lie: [number, number] = [...h.tee] as [number, number], floor = 0, aim = 0, power = 0.5, strokes = 0, inside = false, shot: Shot | null = null, shotAt = 0, evAt = 0, holed = false, over = false, next = () => {}, note = '', noteTill = 0, before = 0, ready = false;
    const clock = () => (serverNow() / 1000) % 86400, say = (s: string, sec = 2.2) => { note = s; noteTill = performance.now() + sec * 1000; };
    const aimed = () => { const s = address(h, ...lie, floor); aim = s.aim; power = s.power; q('.mg-how').textContent = `${told({ keys: 'Dra eller ← → · ↑ ↓ styrka · Slå med mellanslag', touch: 'Dra för att sikta', pad: padLine(PAD) })} · Till hål ${metres(s.distance)}`; };
    // a round: whose ball is on the lane, and what of it is still being seen here
    /** the putt rolling is mine to tell of; who I was when I last struck or told (heard.ts); whose it is; the last heard of */
    let mine = false, struckAs = -1, by = -1, seenShot = '', lined = '', holdTill = 0, gone = 0, colour = '', whoKey = '';
    /** where the ball stopped, until the card says so (its `v` then) or no answer comes */
    let rest: { v: number; until: number } | null = null;
    const nameIn = (c: MiniCard, id: number) => c.players.find((p) => p.id === id)?.name ?? '…', whose = () => { const c = myMiniCard(); return by === play.myId || !c ? '' : `${nameIn(c, by)}: `; };
    /** On to hole k. */
    const to = (k: number) => { hole = k; h = SOMMAR[k]!; q('.mg-hole').textContent = `${h.n} / 9`; q('.mg-bar strong').textContent = h.name; q('.so-par').textContent = `Par ${h.par}`; view?.hole(k); again(); };
    const again = () => { lie = [...h.tee] as [number, number]; floor = 0; strokes = 0; shot = null; holed = over = false; before = 0; done.hidden = true; note = ''; aimed(); if (view) view.look = 'ball'; };
    const putt = (a: number, v: number) => {
        const t = clock(); roll(a, v, t, performance.now()); if (!round) return;
        const c = myMiniCard(), me = c && active(c); mine = true; by = struckAs = play.myId; rest = null;
        sendMini({ type: 'minigolf', action: 'hit', x: lie[0], y: lie[1], aim: a, v, t, holed: false, water: false, s: floor, ...(me && lieOf(h, me, hole).lost && { lost: true }) });
    };
    /** The putt from the lie, hit at clock `t`, on its way since `start` (performance.now()). */
    const roll = (a: number, v: number, t: number, start: number) => { shot = shoot(h, lie[0], lie[1], a, v, t, floor); shotAt = start; evAt = 0; inside = false; strokes++; view?.contact({ x: lie[0], y: lie[1], k: 'hit' }); if (view) view.look = 'ball'; };
    const hit = () => { if (!ready) return; before = power; sounds.putt(power); putt(aim, speedOf(power)); };
    const finish = (s: Shot) => {
        shot = null; if (round) return stopped(s); if (!s.water) floor = s.s; lie = s.water ? [s.path[0]!.x, s.path[0]!.y] : [s.x, s.y];
        if (s.holed) { holed = true; sounds.fanfare(strokes === 1); end(scoreWord(strokes, h.par)); return; }
        if (s.water) { strokes++; say(h.theme === 'lake' || h.theme === 'tower' ? 'Plask! +1 slag, tillbaka dit du slog' : 'Utanför banan! +1 slag, tillbaka dit du slog'); }
        if (strokes >= MOST) { end(`${MOST} slag: bollen plockas upp`); return; }
        if (Math.hypot(s.x - h.cup[0], s.y - h.cup[1]) < 0.24) { say('Så nära!', 1.4); sounds.near(); }
        aimed();
    };
    /** A putt of the round has come to its end: who hit it tells the server; everybody sees and hears it. */
    const stopped = (s: Shot) => {
        const c = myMiniCard(), from: [number, number] = [s.path[0]!.x, s.path[0]!.y];
        if (mine) { struckAs = play.myId; sendMini({ type: 'minigolf', action: 'rest', x: s.x, y: s.y, aim: 0, v: 0, t: 0, holed: s.holed, water: s.water, s: s.s }); }
        rest = mine || c?.shot ? { v: c?.v ?? -1, until: performance.now() + ANSWER } : null; mine = false;
        if (s.holed) { holed = true; holdTill = performance.now() + SEEN; sounds.fanfare(strokes === 1); say(whose() + scoreWord(strokes, h.par), 2.6); return; }
        if (s.water) { strokes++; lie = from; say(`${whose()}${h.theme === 'lake' || h.theme === 'tower' ? 'Plask!' : 'Utanför banan!'} +1 slag`); } else { lie = [s.x, s.y]; floor = s.s; }
        if (strokes >= MOST) { holdTill = performance.now() + SEEN; say(`${whose()}${MOST} slag: bollen plockas upp`, 2.4); }
        else if (!s.water && Math.hypot(s.x - h.cup[0], s.y - h.cup[1]) < 0.24) { say(`${whose()}Så nära!`, 1.4); sounds.near(); }
    };
    /** The round as the card has it now; false when the island is to be left. */
    const follow = (now: number): boolean => {
        const c = myMiniCard(); if (!c) { gone ||= now; return now - gone < GRACE; } gone = 0;
        if (c.shot) {
            const news = heard(c.game, c.shot, play.myId, { rolling: mine && !!shot, as: struckAs }, seenShot);
            if (news.key !== seenShot) { seenShot = news.key; if (news.roll) {
                const p = c.shot; if (hole !== c.hole) to(c.hole);
                holed = false; rest = null; holdTill = 0; lie = [p.x, p.y]; floor = p.s ?? 0; strokes = Math.max(0, (active(c)?.strokes[c.hole] ?? 1) - 1); by = p.id; mine = news.mine; if (mine) struckAs = play.myId; colour = ballColour(c, by);
                sounds.putt(Math.min(1, p.v / speedOf(1))); roll(p.aim, p.v, p.t, now - Math.max(0, serverNow() - p.at));
            } }
        }
        if (shot || now < holdTill) return true;
        if (rest && !(c.v !== rest.v && !c.shot) && now < rest.until) return true;   // (the card hasn't heard yet)
        if (rest && c.v === rest.v) lined = '';   // no answer: from where the card has the ball
        rest = null; if (c.over) return now < holdTill + ENDED - SEEN;
        const key = lineUp(c), p = active(c); if (key === lined || c.shot || !p) return true;
        const fresh = !lined || !lined.startsWith(`${c.game}:${c.hole}:${c.turn}:`); lined = key; holed = false; if (hole !== c.hole) to(c.hole);
        const l = lieOf(h, p, hole); lie = [l.x, l.y]; floor = l.s; strokes = p.strokes[hole] ?? 0; colour = ballColour(c, p.id); if (fresh) before = 0; aimed();
        if (fresh && c.players.length > 1) say(p.id === play.myId ? 'Din tur!' : `${p.name}s tur`, 2);
        return true;
    };
    /** Everybody in the round, their score against par, and whose turn it is. */
    const people = () => {
        const c = myMiniCard(); if (!c) return; const key = `${c.game}:${c.v}:${play.myId}`; if (key === whoKey) return; whoKey = key;
        q('.so-who').hidden = c.players.length < 2;
        q('.so-who').replaceChildren(...c.players.map((p) => { const row = document.createElement('div'), dot = document.createElement('i'); row.className = p.id === c.turn ? 'so-now' : ''; dot.className = 'mg-dot'; dot.style.background = ballColour(c, p.id); row.append(dot, `${p.id === play.myId ? 'Du' : p.name}${p.away ? ' (borta)' : ''} ${parText(overPar(p.strokes, c.hole, c.over, MINI_SUMMER))}`); return row; }));
    };
    const end = (word: string) => { over = true; card[hole] = strokes; const last = hole === SOMMAR.length - 1, sum = card.reduce((a, b) => a + b, 0), par = SOMMAR.reduce((a, b, i) => a + (card[i] ? b.par : 0), 0);
        done.innerHTML = `<b>${word}</b><span>${h.name} på ${strokes} slag (par ${h.par})</span>${hole || last ? `<span>Totalt ${sum} slag (par ${par})</span>` : ''}<div><button class="mg-hit so-next">${last ? 'Spela från början' : 'Nästa hål'}</button><button class="so-again">Slå om hålet</button></div>`; done.hidden = false; next = () => { if (last) card.length = 0; to(last ? 0 : hole + 1); }; q('.so-next').addEventListener('click', () => next()); q('.so-again').addEventListener('click', again); };

    // ---------- the hands ----------
    const keys = new Map<string, number>(), pad = padNav('.so-done', '.so-next'), pressed = hits();
    const down = (e: KeyboardEvent) => {
        if (typingIn(e.target) && e.target !== range) return;
        if (!e.metaKey && !e.ctrlKey) e.stopPropagation(); // the town hears nothing of it
        if (!view) return;
        if (e.code.startsWith('Arrow') || e.code === 'ShiftLeft') { if (!e.repeat && ready) { keys.set(e.code, performance.now()); if (e.code === 'ArrowLeft') aim -= 0.003; if (e.code === 'ArrowRight') aim += 0.003; if (e.code === 'ArrowUp') power = strength(power + 0.005); if (e.code === 'ArrowDown') power = strength(power - 0.005); } }
        else if (e.code === 'Space' || e.code === 'Enter') { if (e.repeat) { /* one stroke a press */ } else if (over) next(); else hit(); }
        else if (e.code === 'KeyV') { if (!e.repeat) survey(); } else if (e.code === 'Escape') { if (round) return; close(); } else return;
        e.preventDefault();
    };
    const up = (e: KeyboardEvent) => { keys.delete(e.code); }, clear = () => keys.clear();
    const survey = () => { if (view && !shot && !over) view.look = view.look === 'survey' ? 'ball' : 'survey'; };
    addEventListener('keydown', down, true); addEventListener('keyup', up); addEventListener('blur', clear);
    let held: { x: number; aim: number; id: number } | null = null;
    drag.addEventListener('pointerdown', (e) => { if (ready) { drag.setPointerCapture(e.pointerId); held = { x: e.clientX, aim, id: e.pointerId }; } });
    drag.addEventListener('pointermove', (e) => { if (ready && held?.id === e.pointerId) aim = held.aim + (e.clientX - held.x) * 0.004; }); drag.addEventListener('lostpointercapture', () => { held = null; });
    range.addEventListener('input', () => { power = Number(range.value); }); q('.mg-meter .mg-hit').addEventListener('click', hit); q('.so-look').addEventListener('click', survey);  q('.so-others').hidden = round || !ways.others; q('.so-others').addEventListener('click', () => { close(); ways.others?.(); });
    let tall = 0;   // the page's height when the meter was last measured
    const resize = () => view?.resize(root.clientWidth, root.clientHeight); addEventListener('resize', resize);
    const hands = (dt: number) => {
        const g = gamepad();
        if (over) { if (g) pad.step(g, () => close()); return; }
        if (g && pressed(g, PAD.look)) survey(); if (g && pressed(g, PAD.hit)) hit(); if (!ready) return;
        const now = performance.now(), on = (c: string) => Number(keys.has(c) && now - keys.get(c)! > 150), axis = (i: number, lo: string, hi: string) => { const v = g?.axes[i] ?? 0; return on(hi) - on(lo) + (Math.abs(v) > 0.15 ? v ** 3 : 0); }, st = Math.min(0.05, dt);
        aim += axis(0, 'ArrowLeft', 'ArrowRight') * st * (keys.has('ShiftLeft') ? 0.15 : 1.55); power = strength(power - axis(1, 'ArrowUp', 'ArrowDown') * st * 0.48);
    };

    // ---------- a picture ----------
    const text = (e: HTMLElement, s: string) => { if (e.textContent !== s) e.textContent = s; };
    const frame = (now: number) => {
        if (closed || !view) return; raf = requestAnimationFrame(frame);
        const dt = Math.min(0.25, (now - last) / 1000); last = now; if (round) { if (!follow(performance.now())) { close(); return; } people(); } hands(dt);
        if (view.look === 'door' && now - arrived > (hole ? 60 : 1700)) view.look = 'ball';
        let [x, y] = lie, hidden = holed, z = lieHeight(h, x, y, floor); const el = (performance.now() - shotAt) / 1000;
        if (shot) {
            const s = pathAt(shot, el); x = s.x; y = s.y; hidden = s.hidden; z = s.z; if (shot.water && el >= shot.time) hidden = true;
            while (evAt < shot.events.length && shot.events[evAt]!.t <= el) {
                const e = shot.events[evAt++]!; if (e.k === 'on' || e.k === 'fly') continue;
                if (e.k === 'ride') inside = true; else if (e.k === 'off' || e.k === 'back') inside = false;   // in the pipe, behind the goal: unseen
                view.contact(e);
                if (e.k === 'wall' || e.k === 'land') sounds.wall(e.v); else if (e.k === 'post') sounds.post(e.v); else if (e.k === 'ride' && h.theme === 'football') { sounds.goal(); say(whose() + (e.id !== 'goal' ? 'Rakt i krysset!' : 'Mål!')); } else if (e.k === 'ride') sounds.tunnel(); else if (e.k === 'back') sounds.back(); else if (e.k === 'mover') themeSound(h.theme, h.movers?.[e.i]?.look ?? ''); else if (e.k === 'splash' || e.k === 'out') sounds.splash();
                else if (e.k === 'lip') { sounds.lip(); say(`${whose()}På hålkanten!`, 1); } else if (e.k === 'cup') sounds.cup();
            }
        }
        hidden ||= inside && !!shot; ready = !shot && !over && view.look !== 'door'; const c = round ? myMiniCard() : null; if (round) ready &&= !!c && mayPutt(c, play.myId) && lineUp(c) === lined && !rest && now >= holdTill;
        // another's putt came late over the net: what moves goes by the ball's own time, as it did where it was hit
        view.draw({ x, y, z, seen: !hidden, ready, aim, power, shot, elapsed: el, t: shot && round && !mine ? (shot.t0 + el) % 86400 : clock(), strokes, colour }, dt);
        if (shot && el >= shot.time + (shot.water ? 1.1 : 0)) finish(shot);   // one sees the splash out first
        if (note && now > noteTill) note = '';
        text(tip, note || (round && mini.note && now < mini.noteUntil ? mini.note : c && c.players.length > 1 && c.turn >= 0 && c.turn !== play.myId ? `${nameIn(c, c.turn)}s tur` : TIPS[hole]!)); text(q('.so-strokes'), `Slag ${strokes}`); text(q('.so-look'), view.look === 'survey' ? 'Följ' : 'Överblick'); if (meter.hidden === ready || tall !== root.clientHeight) { meter.hidden = !ready; if (ready) { tall = root.clientHeight; view.clear(tall - meter.offsetTop); } } hud.hidden = false; tip.hidden = over;
        text(q('.so-power'), `${Math.round(power * 100)} %`); if (document.activeElement !== range || Math.abs(Number(range.value) - power) > 0.004) range.value = String(power);
        text(q('.mg-meter small'), `På plan filt ≈ ${metres(carry(power))}${before ? ` · Förra slaget ${Math.round(before * 100)} %` : ''}`);
        if (!ms.hidden) text(ms, `${(1000 / view.frameMs).toFixed(0)} fps · grafik ${view.gpuMs.toFixed(1)} ms · ${view.gl.domElement.width}×${view.gl.domElement.height} · ${(view.gl.info.render.triangles / 1e6).toFixed(2)} M trianglar · ${view.gl.info.render.calls} anrop`);
    };
    function close() {
        if (closed) return; closed = true; here.on = false; cancelAnimationFrame(raf); removeEventListener('keydown', down, true); removeEventListener('keyup', up); removeEventListener('blur', clear); removeEventListener('resize', resize);
        view?.dispose(); view = null; root.remove(); onClose();
    }
    out = () => { if (round) ways.leave?.(); close(); }; here.on = true;
    const load = prepare(); load.say = (p) => { q('.so-bar i').style.transform = `scaleX(${p * 0.8})`; };
    void load.got.then(async ([models, land]) => {
        coming = null;
        await new Promise((r) => setTimeout(r, 30)); if (closed) return;
        view = new SummerView(q<HTMLCanvasElement>('.so-canvas'), models, land, load.grade); summer.probe.view = view; resize(); to(round ? myMiniCard()?.hole ?? 0 : Math.min(SOMMAR.length, Math.max(1, Number(ask.get('hal')) || 1)) - 1); view.look = 'door'; ms.hidden = !ask.has('matt');
        await view.ready(); if (closed || !view) return;
        const at = { x: lie[0], y: lie[1], z: lieHeight(h, ...lie), seen: true, ready: false, aim, power, shot: null, elapsed: 0, strokes: 0, t: clock() }; view.draw(at, 0.001); view.jump();
        const l = q('.so-load'); l.classList.add('gone'); setTimeout(() => l.remove(), 900); last = arrived = performance.now(); raf = requestAnimationFrame(frame);
    }).catch((e: unknown) => { console.error(e); if (round) ways.leave?.(); close(); });
    const summer: Summer = { round, close, back(c) { if (c.shot?.id === play.myId) return; shot = null; mine = false; rest = null; lined = ''; holdTill = 0; }, probe: {
        view: null, to: (k: number) => to(k), state: () => ({ hole, lie, strokes, holed, over, ready, rolling: !!shot, aim, power }), putt: (a, v) => { if (ready) putt(a, v); },
        /** Dev: plays the hole by the solver; how many strokes it took. */
        async auto() {
            const rolled = async () => { while (shot) await new Promise((r) => setTimeout(r, 20)); };
            if (round && strokes) { if (ready) { putt(aim, speedOf(power)); await rolled(); } return holed ? strokes : -1; }   // past the tee: as suggested
            const { solve } = await import('../solve.ts'), s = solve(h, clock(), h.par + 2); if (!s) return -1; for (const k of s.strokes) { while (clock() < k.t || !ready) await new Promise((r) => setTimeout(r, 4)); if (round && Math.hypot(lie[0] - k.x, lie[1] - k.y) > 0.04) return -1; lie = [k.x, k.y]; floor = k.s ?? 0; putt(k.aim, k.v); await rolled(); } return holed ? strokes : -1; },
    } };
    return summer;
}
