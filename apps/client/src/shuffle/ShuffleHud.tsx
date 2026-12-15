// Shuffleboard's HUD (section 51): the score over the table I play at or watch (zone B), practice
// or the computer before the first throw, the prompt by the table (zone E), and while I hold a puck
// the aim's screen: drag the puck across the end, drag or tap down the table to aim, pull the power
// bar down and let go. Pool's styles (pool/pool.css) and pull rules.
import { component } from 'sigx';
import { SHUF_BOT, SHUF_TO, SHUF_WATCH, type ShufCard } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { me } from '../state.ts';
import { iPlayIn, isPutAway, play } from '../games/state.ts';
import { playAgain, pressLeave, quitGame } from '../games/Leave.tsx';
import { walkedOff } from '../games/leaveRules.ts';
import { sameRoom } from '../games/sight.ts';
import { loadedHalls } from '../hall/found.ts';
import { tableHere } from '../hall/tables.ts';
import { serverNow } from '../net/clock.ts';
import { pullPower } from '../pool/frame.ts';
import { SIDE_COLOUR } from './model.ts';
import { SHUF_BOARDS, shufAct } from './Shuffle.tsx';
import { myShufCard, sendShuf, shuf, shufCard, shufNote, shufPress } from './store.ts';
import '../pool/pool.css';
import './shuffle.css';

const stop = (e: Event) => e.stopPropagation();

function shownCard(): ShufCard | null {
    const c = shufCard.card;
    if (!c || isPutAway(c.game) || !play.games.some((g) => g.id === c.game)) return null;
    // (a card can be old: left out for walking away, I was too far off for the last one)
    if (c.seats.some((s) => s.id === play.myId)) return c.over || iPlayIn(c.game) ? c : null;
    const b = SHUF_BOARDS.find((x) => x.id === c.board);
    if (!b) return null;
    const t = tableHere(b);
    return Math.hypot(me.position.x - t.x, me.position.z - t.z) < SHUF_WATCH && sameRoom(loadedHalls(), t, me.position) ? c : null;
}

/** Out of the game for good (games/Leave.tsx asks first when I play a person). */
const leaveTable = () => { shufAct.leave(); quitGame(); };

/** While I am at the table: step away from it and play on later, or leave the game. */
const Out = () => (
    <>
        <button onClick={() => shufAct.leave()}>Lägg ner pucken</button>
        <button class="pl-quit" onClick={() => pressLeave(leaveTable)}>Lämna</button>
    </>
);

const setLevel = (level: number) => sendShuf({ type: 'shuffle', action: 'level', x: 0, dx: 0, dy: 1, power: 0, level });

/** "Nytt parti": at the same table, against the computer as strong as last time. */
function again(last: ShufCard) {
    playAgain(last.board, last.game);
    let left = 40;
    const t = setInterval(() => {
        const c = myShufCard(), g = c && play.games.find((q) => q.id === c.game);
        if (play.note) { shufNote(play.note); play.note = ''; left = 0; }
        else if (c && g?.phase === 'playing' && c.game !== last.game) {
            if (last.level > 0 && c.level === 0 && c.seats.length === 1 && c.thrown[0] === 0) setLevel(last.level);
            left = 0;
        }
        if (--left <= 0) clearInterval(t);
    }, 250);
}

function Score(props: { c: ShufCard; level?: boolean }) {
    const c = props.c, practice = !c.seats.some((s) => s.side === 1);
    const secs = c.clock > 0 ? Math.max(0, Math.ceil((c.clock - serverNow()) / 1000)) : -1;
    const names = (side: number) => c.seats.filter((s) => s.side === side).map((s) => (s.id === play.myId ? 'Du' : s.name)).join(' & ');
    const left = (side: number) => 4 - (c.thrown[side] ?? 0);
    return (
        <div class="pl-score" onPointerDown={stop}>
            {(practice ? [0] : [0, 1]).map((side) => (
                <div class={`pl-seat${c.seats.find((s) => s.id === c.turn)?.side === side && !c.over ? ' pl-turn' : ''}`}>
                    <i class="sh-dot" style={{ background: SIDE_COLOUR[side] }} />
                    <b>{names(side)}</b>
                    {!practice && <span class="sh-pts">{c.score[side]}</span>}
                    <small>{'●'.repeat(Math.max(0, left(side)))}</small>
                </div>
            ))}
            {c.seats.some((s) => s.id === play.myId) && !shuf.session && (
                <div class="pl-end">
                    {c.over && <button class="pl-again" onClick={() => again(c)}>Nytt parti</button>}
                    <button onClick={() => (c.over ? quitGame() : pressLeave(leaveTable))}>Lämna</button>
                </div>
            )}
            <div class="pl-line">
                {!c.over && c.seats.some((s) => s.id === play.myId) && walkedOff(SHUF_BOARDS.find((b) => b.id === c.board) ?? null, me.position.x, me.position.z) ? 'Du har gått från bordet: partiet slutar strax'
                    : c.over ? (c.winner < 0 ? `Slut: ${c.why}` : `${names(c.winner)} vann · ${c.why}`)
                    : practice ? `Träning · omgång ${c.round}${c.round > 1 ? ` · förra: ${c.last[0]} p` : ''}`
                    : c.turn === SHUF_BOT ? 'Datorn siktar…'
                    : `${c.turn === play.myId ? 'Din tur' : `${c.seats.find((s) => s.id === c.turn)?.name ?? ''}s tur`} · till ${SHUF_TO}${c.round > 1 ? ` · förra omgången ${c.last[0]}–${c.last[1]}` : ''}${secs >= 0 && secs <= 15 ? ` · ${secs} s` : ''}`}
            </div>
            {props.level && <Level c={c} />}
        </div>
    );
}

function Level(props: { c: ShufCard }) {
    return (
        <div class="pl-level" onPointerDown={stop}>
            <button class={props.c.level === 0 ? 'on' : ''} onClick={() => setLevel(0)}>Träna</button>
            <span>Mot datorn:</span>
            {['Nybörjare', 'Lätt', 'Medel', 'Svår'].map((w, i) => <button class={props.c.level === i + 1 ? 'on' : ''} onClick={() => setLevel(i + 1)}>{w}</button>)}
        </div>
    );
}

const Aim = component(() => {
    let drag: { id: number; what: 'puck' | 'aim' | null } | null = null;
    let bar: { id: number; y: number; h: number; x: number; w: number } | null = null;
    const down = (e: PointerEvent) => {
        e.stopPropagation(); e.preventDefault();
        drag = { id: e.pointerId, what: shufAct.touch(e.clientX, e.clientY - (e.pointerType === 'touch' ? 40 : 0), null) };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => { if (drag && e.pointerId === drag.id) { e.stopPropagation(); shufAct.touch(e.clientX, e.clientY - (e.pointerType === 'touch' && drag.what === 'puck' ? 40 : 0), drag.what); } };
    const end = (e: PointerEvent) => { if (drag && e.pointerId === drag.id) drag = null; };
    const barDown = (e: PointerEvent) => {
        e.stopPropagation(); e.preventDefault();
        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
        bar = { id: e.pointerId, y: e.clientY, h: r.height, x: r.left + r.width / 2, w: r.width };
        shuf.pulling = true; shuf.power = 0;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    };
    const barMove = (e: PointerEvent) => {
        if (!bar || e.pointerId !== bar.id) return;
        e.stopPropagation();
        if (Math.abs(e.clientX - bar.x) > bar.w * 1.3) { bar = null; shuf.pulling = false; shuf.power = 0; shufNote('Ångrat', 1.2); return; }
        shuf.power = pullPower(e.clientY - bar.y, bar.h * 0.9);
    };
    const barUp = (e: PointerEvent) => { if (bar && e.pointerId === bar.id) { e.stopPropagation(); bar = null; shufAct.shoot(); } };
    return () => (
        <div class="pl-aim" data-hud-free onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
            <div class="pl-tools" onPointerDown={stop}>
                <Out />
            </div>
            <div class="pl-hint">
                {shuf.pulling ? 'Släpp för att skjuta · dra tillbaka upp eller ut åt sidan för att ångra'
                    : TOUCH ? 'Dra pucken åt sidan · dra längre fram på bordet för att sikta' : 'A/D flyttar pucken · Q/E siktar · Skift fint · håll Space'}
                {shuf.note ? <b> · {shuf.note}</b> : ''}
            </div>
            <div class="pl-bar" onPointerDown={barDown} onPointerMove={barMove} onPointerUp={barUp} onPointerCancel={barUp}>
                <div class="pl-fill" style={{ height: `${Math.round(shuf.power * 100)}%` }} />
                <span>{shuf.pulling ? `${Math.round(shuf.power * 100)} %` : TOUCH ? 'Dra ner\nsläpp' : 'Håll\nSpace'}</span>
            </div>
        </div>
    );
});

export const ShuffleHud = component((ctx) => {
    // twice a second: the shot clock, and how near I stand
    const ui = ctx.signal({ tick: 0 });
    const timer = setInterval(() => { if (shufCard.card) ui.tick++; }, 500);
    ctx.onUnmounted(() => clearInterval(timer));
    return () => {
        void ui.tick;
        const c = shownCard(), mine = myShufCard();
        // alone and nothing played yet: practice, or the computer and how strong
        const strength = !!mine && mine.seats.filter((s) => s.id !== SHUF_BOT).length === 1 && mine.round === 1 && mine.thrown[0] === 0 && mine.thrown[1] === 0 && !mine.shot;
        return (
            <>
                {c && !shuf.session && <Score c={c} level={strength} />}
                {shuf.session && !shuf.aiming && (
                    <div class="pl-watch" onPointerDown={stop}>
                        {c && <Score c={c} />}
                        <div class="pl-tools"><Out /></div>
                        {shuf.note && <div class="pl-note sh-note">{shuf.note}</div>}
                    </div>
                )}
                {shuf.prompt === 'aim' && !shuf.session && (
                    <button class="chat-prompt pl-prompt" onClick={() => { shufPress.pressed = true; }} onPointerDown={stop}>
                        <span>🥌 Ta en puck</span>{!TOUCH && <kbd>X</kbd>}
                    </button>
                )}
                {shuf.aiming && <Aim />}
                {shuf.note && !shuf.session && <div class="pl-note">{shuf.note}</div>}
            </>
        );
    };
});
