// Pool's HUD (section 49): the prompt by the table on my turn (zone E), the score line over the
// table I play at or watch (zone B), the choice of practice or the computer before the break, and
// while I hold the cue the aim's own screen: drag to aim, pull the power bar down and let go to
// shoot, the spin pad for side and draw, the top view (where the cue ball is put when it is in hand).
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { POOL_BOT, POOL_WATCH, type PoolCard, type PoolSeat } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { me } from '../state.ts';
import { iPlayIn, isPutAway, play } from '../games/state.ts';
import { gameScreen } from '../games/gameScreen.ts';
import { playAgain, quitGame } from '../games/Leave.tsx';
import { walkedOff } from '../games/leaveRules.ts';
import { sameRoom } from '../games/sight.ts';
import { loadedHalls } from '../hall/found.ts';
import { tableHere } from '../hall/tables.ts';
import { serverNow } from '../net/clock.ts';
import { groupWord, padSpin, pullPower } from './frame.ts';
import { POOL_BOARDS, poolAct } from './Pool.tsx';
import { myPoolCard, pool, poolCard, poolNote, poolPress, sendPool } from './store.ts';
import { load, save } from '../storage.ts';
import { myTurn } from '../hud/xTurn.ts';
import './pool.css';

/** How many times this device has pulled the cue: the way to take a pull back is told the first few. */
let pulls = Number(load('elmhood:pool-pulls') ?? '0') || 0;

const stop = (e: Event) => e.stopPropagation();

/** The card shown: mine, or one I stand by. */
function shownCard(): PoolCard | null {
    const c = poolCard.card;
    if (!c || isPutAway(c.game) || !play.games.some((g) => g.id === c.game)) return null;
    // (a card can be old: left out for walking away, I was too far off for the last one)
    if (c.seats.some((s) => s.id === play.myId)) return c.over || iPlayIn(c.game) ? c : null;
    const b = POOL_BOARDS.find((x) => x.id === c.board);
    if (!b) return null;
    const t = tableHere(b);
    return Math.hypot(me.position.x - t.x, me.position.z - t.z) < POOL_WATCH && sameRoom(loadedHalls(), t, me.position) ? c : null;
}

/** A seat's group as seven little balls, those still on the table bright. */
function Left(props: { c: PoolCard; s: PoolSeat }) {
    const g = props.s.group;
    if (g === 0) return <span class="pl-open">öppet bord</span>;
    const first = g === 1 ? 1 : 9;
    return (
        <span class="pl-left">{Array.from({ length: 7 }, (_, i) => first + i).map((n) => (
            <i class={`pl-b pl-b${n > 8 ? n - 8 : n}${n > 8 ? ' pl-stripe' : ''}${props.c.balls.some((b) => b.n === n) ? '' : ' pl-gone'}`} />
        ))}</span>
    );
}

/** Out of the game for good (games/Leave.tsx asks first when I play a person). */
const leaveTable = () => { poolAct.leave(); quitGame(); };

gameScreen({ kind: 'pool', on: () => pool.session, full: true, leave: leaveTable });

/** While I am at the table: step away from it and play on later. */
const Rise = () => <button onClick={() => poolAct.leave()}>Res dig</button>;

const setLevel = (level: number) => sendPool({ type: 'pool', action: 'level', dx: 0, dy: 1, power: 0, side: 0, spin: 0, cx: 0, cy: 0, level });

/** "Ny frame": at the same table, against the computer as strong as last time. */
function again(last: PoolCard) {
    playAgain(last.board, last.game);
    let left = 40;
    const t = setInterval(() => {
        const c = myPoolCard(), g = c && play.games.find((q) => q.id === c.game);
        if (play.note) { poolNote(play.note); play.note = ''; left = 0; }
        else if (c && g?.phase === 'playing' && c.game !== last.game) {
            if (last.level > 0 && c.level === 0 && c.seats.length === 1 && c.kitchen) setLevel(last.level);
            left = 0;
        }
        if (--left <= 0) clearInterval(t);
    }, 250);
}

function Score(props: { c: PoolCard; level?: boolean }) {
    const c = props.c, secs = c.clock > 0 ? Math.max(0, Math.ceil((c.clock - serverNow()) / 1000)) : -1;
    const result = c.over && !pool.rolling && c.seats.some(s => s.id === play.myId);
    const name = (s: PoolSeat) => (s.id === play.myId ? 'Du' : s.name);
    return (
        <div class={result ? 'pl-score pl-result' : 'pl-score'} onPointerDown={stop}>
            {c.seats.map((s) => (
                <div class={`pl-seat${c.turn === s.id && !c.over ? ' pl-turn' : ''}${s.away ? ' pl-away' : ''}`}>
                    <b>{name(s)}</b>
                    {c.seats.length > 1 && <small>{groupWord(s.group) || ' '}</small>}
                    {c.seats.length > 1 && <Left c={c} s={s} />}
                    {s.away && <small> borta</small>}
                </div>
            ))}
            {c.over && c.seats.some((s) => s.id === play.myId) && (!pool.session || result) && (
                <div class="pl-end">
                    <button class="pl-again" onClick={() => again(c)}>Ny frame</button>
                    <button onClick={quitGame}>Klar</button>
                </div>
            )}
            <div class="pl-line">
                {pool.rolling ? (c.shot?.by === play.myId ? 'Din stöt' : 'Vid bordet · ' + (c.seats.find(s => s.id === c.shot?.by)?.name ?? '')) : !c.over && c.seats.some((s) => s.id === play.myId) && walkedOff(POOL_BOARDS.find((b) => b.id === c.board) ?? null, me.position.x, me.position.z) ? 'Du har gått från bordet: partiet slutar strax'
                    : c.over ? (c.winner === play.myId ? `Du vann! ${c.why}` : c.winner === 0 ? `Slut: ${c.why}` : `${c.seats.find((s) => s.id === c.winner)?.name ?? ''} vann · ${c.why}`)
                    : c.seats.length === 1 ? (c.inHand ? 'Träning · fri vit' : 'Träning')
                    : c.turn === POOL_BOT ? 'Datorn tänker…'
                    : `${c.turn === play.myId ? 'Din tur' : `Vid bordet · ${c.seats.find((s) => s.id === c.turn)?.name ?? ''}`}${c.inHand ? ' · fri vit' : ''}${secs >= 0 && secs <= 20 ? ` · ${secs} s` : ''}`}
                {c.foul && !pool.rolling && !c.over ? <em> · Foul: {c.foul}</em> : ''}
            </div>
            {props.level && <Level c={c} />}
        </div>
    );
}

/** Alone before the break: practice, or the computer at a strength. */
function Level(props: { c: PoolCard }) {
    const c = props.c;
    return (
        <div class="pl-level" onPointerDown={stop}>
            <button class={c.level === 0 ? 'on' : ''} onClick={() => setLevel(0)}>Träna</button>
            <span>Mot datorn:</span>
            {['Nybörjare', 'Lätt', 'Medel', 'Svår'].map((w, i) => <button class={c.level === i + 1 ? 'on' : ''} onClick={() => setLevel(i + 1)}>{w}</button>)}
        </div>
    );
}

/** The screen while I hold the cue. */
const Aim = component<{ strength: boolean }>((ctx) => {
    let drag: { id: number; x: number; y: number; what: 'turn' | 'place' | 'point' } | null = null;
    let bar: { id: number; y: number; h: number; x: number; w: number } | null = null;
    const down = (e: PointerEvent) => {
        e.stopPropagation(); e.preventDefault();
        const c = myPoolCard();
        const what = pool.top && c?.inHand && poolAct.onCue(e.clientX, e.clientY) ? 'place' : pool.top ? 'point' : 'turn';
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, what };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        if (what === 'point') poolAct.aimAt(e.clientX, e.clientY);
    };
    const move = (e: PointerEvent) => {
        if (!drag || e.pointerId !== drag.id) return;
        e.stopPropagation();
        // the white is put a little above a finger, so the finger doesn't hide it
        if (drag.what === 'place') poolAct.place(e.clientX, e.clientY - (e.pointerType === 'touch' ? 64 : 0));
        else if (drag.what === 'point') poolAct.aimAt(e.clientX, e.clientY);
        else {
            // a slow drag aims finely: a full screen's width turns about 70°, a little more when fast
            const dx = e.clientX - drag.x, k = 1.2 / Math.max(innerWidth, 1);
            poolAct.rotate(-dx * k * (Math.abs(dx) > 12 ? 1.6 : 1));
            drag.x = e.clientX; drag.y = e.clientY;
        }
    };
    const end = (e: PointerEvent) => { if (drag && e.pointerId === drag.id) drag = null; };
    const barDown = (e: PointerEvent) => {
        e.stopPropagation(); e.preventDefault();
        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
        bar = { id: e.pointerId, y: e.clientY, h: r.height, x: r.left + r.width / 2, w: r.width };
        pool.pulling = true; pool.power = 0;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    };
    const barMove = (e: PointerEvent) => {
        if (!bar || e.pointerId !== bar.id) return;
        e.stopPropagation();
        // off the bar sideways: taken back, nothing is shot
        if (Math.abs(e.clientX - bar.x) > bar.w * 1.3) { bar = null; pool.pulling = false; pool.power = 0; poolNote('Ångrat', 1.2); return; }
        pool.power = pullPower(e.clientY - bar.y, bar.h * 0.9);
    };
    const barUp = (e: PointerEvent) => {
        if (!bar || e.pointerId !== bar.id) return;
        e.stopPropagation();
        bar = null;
        if (pool.power >= 0.02) { pulls++; save('elmhood:pool-pulls', String(pulls)); }
        poolAct.shoot();
    };
    const spin = (e: PointerEvent) => {
        e.stopPropagation(); e.preventDefault();
        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
        if (e.type === 'pointerdown') (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        if (e.type === 'pointermove' && !(e.buttons & 1) && e.pointerType === 'mouse') return;
        [pool.side, pool.spin] = padSpin(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2, r.width / 2);
    };
    return () => {
        const c = myPoolCard();
        return (
            <div class="pl-aim" data-game data-hud-free onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
                <div class="pl-tools" onPointerDown={stop}>
                    <button onClick={() => { pool.top = !pool.top; }}>{pool.top ? 'Bakom kön' : 'Ovanifrån'}</button>
                    <Rise />
                </div>
                {c && <Score c={c} />}
                {c && ctx.props.strength && <Level c={c} />}
                <div class="pl-trim" onPointerDown={stop}>
                    <button aria-label="Sikta lite åt vänster" onClick={() => poolAct.rotate(.003)}>‹</button>
                    <b class={pool.contact.startsWith('Fel') ? 'warning' : ''}>{pool.contact}</b>
                    <button aria-label="Sikta lite åt höger" onClick={() => poolAct.rotate(-.003)}>›</button>
                </div>
                <div class={pulls > 0 && !pool.note && !pool.pulling ? 'pl-hint pl-known' : 'pl-hint'}>
                    {pool.pulling ? (pulls < 3 ? 'Släpp för att stöta · dra tillbaka upp eller ut åt sidan för att ångra' : 'Släpp för att stöta')
                        : c?.inHand && pool.top ? 'Dra vit · tryck för att sikta · dra ner kraften' : pool.top ? 'Tryck för att sikta · finjustera med pilarna' : TOUCH ? 'Dra åt sidan för att sikta' : 'Dra eller A/D för att sikta · Skift fint · V ovanifrån'}
                    {pool.note ? <b> · {pool.note}</b> : ''}
                </div>
                <div class="pl-bar" onPointerDown={barDown} onPointerMove={barMove} onPointerUp={barUp} onPointerCancel={() => { bar = null; pool.power = 0; pool.pulling = false; }}>
                    <div class="pl-fill" style={{ height: `${Math.round(pool.power * 100)}%` }} />
                    <span>{pool.pulling ? `${Math.round(pool.power * 100)} %` : TOUCH ? 'Dra ner\nsläpp' : 'Dra ner\neller håll\nSpace'}</span>
                </div>
                <div class="pl-spin" onPointerDown={spin} onPointerMove={spin}>
                    <small>{pool.spin > 0.2 ? 'Följ' : pool.spin < -0.2 ? 'Dra' : 'Effekt'}</small>
                    <i style={{ left: `${50 + pool.side * 38}%`, top: `${50 - pool.spin * 38}%` }} />
                </div>
            </div>
        );
    };
});

export const PoolHud = component((ctx) => {
    // twice a second: the shot clock, and how near I stand
    const ui = ctx.signal({ tick: 0 });
    const timer = setInterval(() => { if (poolCard.card) ui.tick++; }, 500);
    ctx.onUnmounted(() => clearInterval(timer));
    return () => {
        void ui.tick;
        const c = shownCard(), mine = myPoolCard();
        // alone and nothing played yet: practice, or the computer and how strong
        const strength = !!mine && mine.seats.length <= 2 && mine.seats.filter((s) => s.id !== POOL_BOT).length === 1 && mine.frame === 1 && !mine.shot && mine.kitchen;
        return (
            <>
                {c && !pool.session && <Score c={c} level={strength} />}
                {pool.session && !pool.aiming && (
                    <div class="pl-watch" data-game onPointerDown={stop}>
                        {c && <Score c={c} />}
                        {!c?.over && <div class="pl-tools"><Rise /></div>}
                    </div>
                )}
                {pool.prompt === 'aim' && myTurn('pool') && !pool.aiming && <PromptButton cls="pl-prompt" text={`🎱 Ta kön${mine?.inHand ? ' · fri vit' : ''}`} k="X" press={() => { poolPress.pressed = true; }} />}
                {pool.aiming && <Aim strength={strength} />}
                {pool.note && !pool.session && <div class="pl-note">{pool.note}</div>}
            </>
        );
    };
});
