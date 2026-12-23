// Bowling's HUD (section 59): the score sheet over the lane I bowl at or watch (zone B), practice,
// the computer or two against two before the first ball, the ball rack's picker (weight and colour),
// the prompts (zone E), and while I hold the ball the aim's screen: drag the ball across, drag on the
// lane where it should go, the spin, the bumpers, the power bar held and let go. A strike is said
// big. Pool's styles (pool/pool.css) and pull rules, as shuffleboard's.
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { cleanFrames } from './challenge.ts';
import { BOWL_HW, BOWL_X_MOST, bowlSpeed, bowlTotal, bowlAt, pinX, BOWL_BOT, BOWL_WATCH, bowlFrames, bowlMarks, type BowlCard, type BowlSeat } from '@elmhood/protocol';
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
import { pullPower } from '../pool/frame.ts';
import { myTurn } from '../hud/xTurn.ts';
import { BALLS } from './model.ts';
import { BOWL_BOARDS, bowlAct, pickBall, setBumpers } from './Bowling.tsx';
import { bowl, bowlCard, bowlNote, bowlPress, myBowlCard, sendBowl, shownRolls } from './store.ts';
import '../pool/pool.css';
import './bowling.css';

const stop = (e: Event) => e.stopPropagation();

function shownCard(): BowlCard | null {
    const c = bowlCard.card;
    if (!c || isPutAway(c.game) || !play.games.some((g) => g.id === c.game)) return null;
    if (c.seats.some((s) => s.id === play.myId)) return c.over || iPlayIn(c.game) ? c : null;
    const b = BOWL_BOARDS.find((x) => x.id === c.board);
    if (!b) return null;
    const t = tableHere(b);
    return Math.hypot(me.position.x - t.x, me.position.z - t.z) < BOWL_WATCH && sameRoom(loadedHalls(), t, me.position) ? c : null;
}

const leaveLane = () => { bowlAct.leave(); quitGame(); };
gameScreen({ kind: 'bowling', on: () => bowl.session, full: true, leave: leaveLane });

/** Step aside and play on later: the way out of the game is the bar's (games/GameBar.tsx). */
const Aside = () => <button onClick={() => bowlAct.leave()}>Lägg ner</button>;

const msg = (action: 'level' | 'teams', level: number) => sendBowl({ type: 'bowling', action, x: 0, dx: 0, dy: 1, power: 0, spin: 0, weight: 12, bumpers: 0, level });

/** "Ny serie": at the same lane, against the computer as strong as last time. */
function again(last: BowlCard) {
    playAgain(last.board, last.game);
    let left = 40;
    const t = setInterval(() => {
        const c = myBowlCard(), g = c && play.games.find((q) => q.id === c.game);
        if (play.note) { bowlNote(play.note); play.note = ''; left = 0; }
        else if (c && g?.phase === 'playing' && c.game !== last.game) {
            if (last.level > 0 && c.level === 0 && c.seats.length === 1 && !c.shot) msg('level', last.level);
            left = 0;
        }
        if (--left <= 0) clearInterval(t);
    }, 250);
}

const nameOf = (s: BowlSeat) => (s.id === play.myId ? 'Du' : s.name);
const totalOf = (s: BowlSeat, c: BowlCard) => bowlTotal(shownRolls(c, s));

/** The sheet: a row per bowler, ten frames with their boxes and running totals. */
function Sheet(props: { c: BowlCard }) {
    const c = props.c;
    return (
        <table class="bw-sheet">
            <tbody>
                {c.seats.map((s) => {
                    const rolls = shownRolls(c, s);
                    const marks = bowlMarks(rolls), frames = bowlFrames(rolls);
                    return (
                        <tr class={(bowl.hiding ? c.shot?.by : c.turn) === s.id && (!c.over || bowl.hiding) ? 'bw-turn' : ''}>
                            <th>{c.teams && <i class={`bw-team bw-t${s.side}`} />}{nameOf(s)}</th>
                            {Array.from({ length: 10 }, (_, f) => (
                                <td>
                                    <div class="bw-boxes">{(f < 9 ? [marks[f * 2], marks[f * 2 + 1]] : [marks[18], marks[19], marks[20]]).map((m) => <span class={m === 'X' ? 'bw-x' : m === '/' ? 'bw-sp' : ''}>{m}</span>)}</div>
                                    <b>{frames[f]! >= 0 ? frames[f] : ''}</b>
                                </td>
                            ))}
                            <td class="bw-tot">{totalOf(s, c)}</td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}

function Score(props: { c: BowlCard; level?: boolean }) {
    const c = props.c;
    const secs = c.clock > 0 ? Math.max(0, Math.ceil((c.clock - serverNow()) / 1000)) : -1;
    const turn = c.seats.find((s) => s.id === (bowl.hiding ? c.shot?.by : c.turn));
    const mineIn = c.seats.some((s) => s.id === play.myId);
    const humans = c.seats.filter((s) => s.id !== BOWL_BOT).length;
    return (
        <div class={`pl-score bw-score${c.over && !bowl.hiding ? ' bw-final' : ''}`} onPointerDown={stop}>
            {c.over && !bowl.hiding && <strong>OAKVALLEY · Serien är klar</strong>}
            {c.over && !bowl.hiding && c.seats.map(s => <div>{nameOf(s)} · {cleanFrames(s.rolls)} av 10 rutor med strike eller spärr</div>)}
            <Sheet c={c} />
            {mineIn && c.over && !bowl.session && (
                <div class="pl-end">
                    <button class="pl-again" onClick={() => again(c)}>Ny serie</button>
                    <button onClick={quitGame}>Klar</button>
                </div>
            )}
            <div class="pl-line">
                {!c.over && mineIn && walkedOff(BOWL_BOARDS.find((b) => b.id === c.board) ?? null, me.position.x, me.position.z) ? 'Du har gått från banan: serien slutar strax'
                    : bowl.hiding ? (turn ? nameOf(turn) + ' · Klotet rullar…' : 'Klotet rullar…')
                    : c.over ? (c.winner < 0 || humans === 1 && !c.level ? `Klart: ${c.why}` : `${c.teams ? `Lag ${c.winner + 1}` : nameOf(c.seats[c.winner] ?? c.seats[0]!)} vann · ${c.why}`)
                    : c.turn === BOWL_BOT ? 'Datorn bowlar…'
                    : `${c.turn === play.myId ? 'Din tur: gå till banan och tryck X' : `${turn?.name ?? ''}s tur`}${secs >= 0 && secs <= 15 ? ` · ${secs} s` : ''}`}
            </div>
            {props.level && <Level c={c} />}
        </div>
    );
}

/** Before the first ball: alone, practice or the computer; four, two against two or each alone. */
function Level(props: { c: BowlCard }) {
    const c = props.c, humans = c.seats.filter((s) => s.id !== BOWL_BOT).length;
    if (humans === 4) return (
        <div class="pl-level" onPointerDown={stop}>
            <button class={!c.teams ? 'on' : ''} onClick={() => msg('teams', 0)}>Var för sig</button>
            <button class={c.teams ? 'on' : ''} onClick={() => msg('teams', 1)}>Lag 2 mot 2</button>
        </div>
    );
    if (humans !== 1) return null;
    return (
        <div class="pl-level" onPointerDown={stop}>
            <button class={c.level === 0 ? 'on' : ''} onClick={() => msg('level', 0)}>Ensam</button>
            <span>Mot datorn:</span>
            {['Nybörjare', 'Lätt', 'Medel', 'Svår'].map((w, i) => <button class={c.level === i + 1 ? 'on' : ''} onClick={() => msg('level', i + 1)}>{w}</button>)}
        </div>
    );
}

/** The rack: the balls by weight, each its colour; and the bumpers. */
function Picker() {
    return (
        <div class="bw-pick" data-game onPointerDown={stop}>
            <h3>Välj ett klot</h3>
            <p>Lätta klot är lätta att rulla. Tunga klot fäller käglorna bättre.</p>
            <div class="bw-balls">
                {BALLS.map((b) => (
                    <button class={bowl.weight === b.lb ? 'on' : ''} onClick={() => { pickBall(b.lb); bowlNote(`${b.name} klot, ${b.lb} pund`, 2); }}>
                        <i style={{ background: `radial-gradient(circle at 35% 30%, #fff8, ${b.colour} 45%, #0006)` }} />
                        <b>{b.lb} lb</b>
                        <small>{b.name}</small>
                    </button>
                ))}
            </div>
            <label class="bw-bump"><input type="checkbox" checked={bowl.bumpers} onChange={(e) => setBumpers((e.target as HTMLInputElement).checked)} /> Barnräcken (klotet kan inte hamna i rännan)</label>
            <button class="bw-close" onClick={() => { bowl.picking = false; }}>Klar</button>
        </div>
    );
}

const SPINS: [number, string][] = [[-1, '↶↶'], [-0.5, '↶'], [0, 'Rakt'], [0.5, '↷'], [1, '↷↷']];

function Guide({ c }: { c: BowlCard }) {
    const seat = c.seats.find(s => s.id === play.myId)!;
    const at = bowlAt(seat.rolls);
    const target = (e: PointerEvent) => {
        e.stopPropagation();
        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
        bowl.aimX = BOWL_HW * (2 * Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) - 1);
    };
    return (
        <div class="bw-guide" onPointerDown={stop}>
            <strong>Ruta {at.frame + 1} · {bowlTotal(seat.rolls)} p</strong>
            <div class="bw-rack" onPointerDown={target} onPointerMove={e => { if (e.buttons) target(e); }}>
                {Array.from({ length: 10 }, (_,i) => {
                    const pin = c.pins.find(p => p.n === i+1);
                    const row = i < 1 ? 0 : i < 3 ? 1 : i < 6 ? 2 : 3;
                    return <i class={pin ? 'up' : ''} style={{left: (50+50*(pin?.x ?? pinX(i+1))/BOWL_HW)+'%', bottom: (row*23+3)+'%'}}>{i+1}</i>;
                })}
                <b style={{left: (50+50*bowl.aimX/BOWL_HW)+'%'}} />
            </div>
            {bowl.short ? <strong>Mot rännan!</strong> : at.fresh ? 'Sikta mellan 1 och 3' : (c.mark === 'split' ? 'Split' : 'Spärr') + ' · ' + c.pins.length + ' kvar'}
            <small>{bowl.short || (!at.fresh && c.pins.length === 1 && bowl.spin !== 0) ? 'Prova ett rakt slag' : `Stängda rutor · ${cleanFrames(seat.rolls)}/10`}</small>
        </div>
    );
}

const Aim = component(() => {
    let drag: { id: number; start: number; x: number; ball: boolean } | null = null;
    let bar: { id: number; y: number; h: number; x: number; w: number } | null = null;
    const down = (e: PointerEvent) => {
        e.stopPropagation(); e.preventDefault();
        const ball = e.clientY > innerHeight * (innerWidth < innerHeight ? .59 : .64);
        drag = { id: e.pointerId, start: e.clientX, x: ball ? bowl.x : bowl.aimX, ball };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
        if (!drag || e.pointerId !== drag.id) return;
        const x = drag.x + (e.clientX - drag.start) / Math.min(700, innerWidth);
        if (drag.ball) bowl.x = Math.min(BOWL_X_MOST, Math.max(-BOWL_X_MOST, x));
        else bowl.aimX = Math.min(BOWL_HW, Math.max(-BOWL_HW, x));
    };
    const end = (e: PointerEvent) => { if (drag && e.pointerId === drag.id) drag = null; };
    const barDown = (e: PointerEvent) => {
        e.stopPropagation(); e.preventDefault();
        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
        bar = { id: e.pointerId, y: e.clientY, h: r.height, x: r.left + r.width / 2, w: r.width };
        bowl.pulling = true; bowl.power = 0;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    };
    const barMove = (e: PointerEvent) => {
        if (!bar || e.pointerId !== bar.id) return;
        e.stopPropagation();
        if (Math.abs(e.clientX - bar.x) > bar.w * 1.3) { bar = null; bowl.pulling = false; bowl.power = 0; bowlNote('Ångrat', 1.2); return; }
        bowl.power = pullPower(e.clientY - bar.y, bar.h * 0.9);
    };
    const barUp = (e: PointerEvent) => { if (bar && e.pointerId === bar.id) { e.stopPropagation(); bar = null; bowlAct.roll(); } };
    return () => (
        <div class="pl-aim bw-aim" data-game data-hud-free onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
            {myBowlCard() && <Guide c={myBowlCard()!} />}
            <div class="pl-tools" onPointerDown={stop}>
                <button onClick={() => { bowl.picking = true; }}>{bowl.weight} lb · Byt</button>
                <Aside />
            </div>
            <div class="pl-hint">
                {bowl.pulling ? 'Släpp för att rulla · dra ut åt sidan för att ångra'
                    : TOUCH ? 'Peka på käglorna · flytta klotet i sidled · dra ner kraften'
                    : 'A/D flytta · Q/E sikta · Z/C skruva · håll Space och släpp'}
                {bowl.note ? <b> · {bowl.note}</b> : ''}
            </div>
            <div class="bw-spin" onPointerDown={stop}>
                <small>Skruv</small>
                {SPINS.map(([s, w]) => <button class={bowl.spin === s ? 'on' : ''} onClick={() => bowlAct.spin(s)}>{w}</button>)}
                <button class={`bw-bumps${bowl.bumpers ? ' on' : ''}`} onClick={() => setBumpers(!bowl.bumpers)}>{bowl.bumpers ? 'Räcken uppe' : 'Räcken nere'}</button>
            </div>
            <div class="pl-bar" onPointerDown={barDown} onPointerMove={barMove} onPointerUp={barUp} onPointerCancel={() => { bar = null; bowl.pulling = false; bowl.power = 0; }}>
                <div class="pl-fill" style={{ height: `${Math.round(bowl.power * 100)}%` }} />
                <span>{bowl.pulling ? `${Math.round(bowlSpeed(bowl.power) * 3.6)} km/h` : TOUCH ? 'Dra ner\nsläpp' : 'Håll\nSpace'}</span>
            </div>
        </div>
    );
});

export const BowlingHud = component((ctx) => {
    const ui = ctx.signal({ tick: 0 });
    const timer = setInterval(() => { if (bowlCard.card || bowl.prompt) ui.tick++; }, 500);
    ctx.onUnmounted(() => clearInterval(timer));
    return () => {
        void ui.tick;
        const c = shownCard(), mine = myBowlCard();
        const first = !!mine && !mine.shot && mine.seats.every((s) => s.rolls.length === 0);
        return (
            <>
                {c && !bowl.session && <Score c={c} level={first} />}
                {bowl.session && !bowl.aiming && (
                    <div class="pl-watch bw-watch" data-game onPointerDown={stop}>
                        {c && <Score c={c} />}
                        <div class="pl-tools"><Aside /></div>
                        {bowl.note && <div class="pl-note bw-note">{bowl.note}</div>}
                    </div>
                )}
                {bowl.prompt === 'roll' && myTurn('bowling') && !bowl.session && <PromptButton cls="pl-prompt" text="🎳 Ta klotet" k="X" press={() => { bowlPress.pressed = true; }} />}
                {bowl.prompt === 'rack' && myTurn('bowling') && !bowl.picking && <PromptButton cls="pl-prompt" text={bowl.weight ? `🎳 Byt klot (${bowl.weight} lb)` : '🎳 Välj klot'} k="X" press={() => { bowlPress.pressed = true; }} />}
                {bowl.aiming && <Aim />}
                {bowl.aiming && first && c && <div class="bw-mode" data-game><Level c={c} /></div>}
                {bowl.picking && <Picker />}
                {bowl.big && <div class="bw-big" data-game key={bowl.bigUntil}><span>{bowl.big}</span></div>}
                {bowl.note && !bowl.session && <div class="pl-note">{bowl.note}</div>}
            </>
        );
    };
});
