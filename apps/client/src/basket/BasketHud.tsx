// Basket's HUD (section 59): the scoreboard over the hoop I play at or watch (zone B); before the
// first shot the game to play (Poängjakt, Runt världen, HÄST, Lag 2 mot 2), the teams ("Byt lag")
// and, alone, the computer's strength; the prompt by the court (zone E); and while I hold the ball
// the aim's screen: a slingshot drag anywhere (pull back for power, sideways to aim), the power bar
// with its "perfekt" band (or Space held), the places on a little court to pick from, and the big
// word after a shot. Pool's styles (pool/pool.css) for what is alike.
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import {
    BK_AIM_MOST, BK_BOT, BK_HAST, BK_LAG, BK_POANG, BK_ROUND_N, BK_RUNT, BK_SHOTS, BK_SPOT_COUNT, BK_TO, BK_WATCH, BK_STEP_MS, BK_MSG_MS, bkIdealPower, bkRound, bkSpot, bkZone,
    type BkCard, type BkPlayer,
} from '@elmhood/protocol';
import { releaseHint } from './release.ts';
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
import { myTurn } from '../hud/xTurn.ts';
import { PLAYER_COLOUR, SIDE_COLOUR } from './model.ts';
import { BK_BOARDS, bkAct, bkSpotFor } from './Basket.tsx';
import { bk, bkCard, bkNote, bkPress, myBkCard, sendSetup } from './store.ts';
import '../pool/pool.css';
import './basket.css';

const stop = (e: Event) => e.stopPropagation();
const MODE_NAME = ['Poängjakt', 'Runt världen', 'HÄST', 'Lag 2 mot 2'];
const MODE_ABOUT = [
    `${BK_SHOTS} skott var, flest poäng vinner`,
    `från hörna till hörna, ${BK_ROUND_N} platser: först runt vinner`,
    'sätt en korg, så måste de andra sätta samma, annars får de en bokstav',
    `lagen turas om, först till ${BK_TO}`,
];

function shownCard(): BkCard | null {
    const c = bkCard.card;
    if (!c || isPutAway(c.game) || !play.games.some((g) => g.id === c.game)) return null;
    if (c.players.some((p) => p.id === play.myId)) return c.over || iPlayIn(c.game) ? c : null;
    const b = BK_BOARDS.find((x) => x.id === c.board);
    if (!b) return null;
    const t = tableHere(b);
    return Math.hypot(me.position.x - t.x, me.position.z - t.z) < BK_WATCH && sameRoom(loadedHalls(), t, me.position) ? c : null;
}

const leaveGame = () => { bkAct.leave(); quitGame(); };
gameScreen({ kind: 'basket', on: () => bk.session, full: true, leave: leaveGame });

/** Step aside and play on later: the way out of the game is the bar's (games/GameBar.tsx). */
const Aside = () => <button onClick={() => bkAct.leave()}>Lägg ner bollen</button>;

/** "Nytt spel": the same game at the same hoop, the computer as strong as last time. */
function again(last: BkCard) {
    bkAct.leave();
    playAgain(last.board, last.game);
    let left = 20, requested = false;
    const t = setInterval(() => {
        const c = myBkCard(), g = c && play.games.find((q) => q.id === c.game);
        if (play.note) { bkNote(play.note); play.note = ''; left = 0; }
        else if (c && g?.phase === 'playing' && c.game !== last.game) {
            // Setting a level resets the server's mode. Wait for that card before restoring it.
            if (!c.begun && last.level > 0 && !c.level && c.players.length === 1) {
                if (!requested) sendSetup('level', 0, last.level);
                requested = true;
            } else {
                if (!c.begun && c.mode !== last.mode && c.players[0]?.id === play.myId) sendSetup('mode', last.mode);
                left = 0;
            }
        }
        if (--left <= 0) clearInterval(t);
    }, BK_MSG_MS + 100);
}

const modeName = (c: BkCard, m = c.mode) => m === BK_LAG && c.players.length === 2 ? 'En mot en' : MODE_NAME[m];
const who = (p: BkPlayer) => (p.id === play.myId ? 'Du' : p.name);
const colourOf = (c: BkCard, p: BkPlayer, i: number) => (c.mode === BK_LAG ? SIDE_COLOUR[p.side]! : PLAYER_COLOUR[i % PLAYER_COLOUR.length]!);

/** What a player has, in the chosen game. */
function standing(c: BkCard, p: BkPlayer) {
    if (c.mode === BK_POANG) return <><span class="bk-pts">{p.pts}</span><small>{Math.max(0, BK_SHOTS - p.shots)} kvar</small></>;
    if (c.mode === BK_RUNT) return <span class="bk-runt">{Array.from({ length: BK_ROUND_N }, (_, k) => <i class={k < p.station ? 'on' : ''} />)}</span>;
    if (c.mode === BK_HAST) return <span class={`bk-hast${p.out ? ' out' : ''}`}>{'HÄST'.split('').map((l, k) => <i class={k < p.letters ? 'on' : ''}>{l}</i>)}</span>;
    return <small>{p.made}/{p.shots}</small>;
}

function lineOf(c: BkCard): string {
    const secs = c.clock > 0 ? Math.max(0, Math.ceil((c.clock - serverNow()) / 1000)) : -1;
    const shooter = c.players.find((p) => p.id === c.turn);
    if (c.over) {
        if (c.winner < 0) return `Slut: ${c.why}`;
        if (c.mode === BK_LAG) return `${c.winner === 0 ? 'Orange' : 'Blått'} lag vann · ${c.why}`;
        const w = c.players.find((p) => p.id === c.winner);
        return `${w ? (w.id === play.myId ? 'Du vann!' : `${w.name} vann`) : 'Slut'}${c.why ? ` · ${c.why}` : ''}`;
    }
    const whoseTurn = c.turn === BK_BOT ? 'Datorn kastar…' : c.turn === play.myId ? 'Din tur' : shooter ? `${shooter.name}s tur` : '';
    const where = c.spot >= 0 ? ` · från ${bkSpot(c.spot).name.toLowerCase()}` : '';
    const lead = c.mode === BK_HAST && c.spot >= 0 ? ' (härma!)' : '';
    return `${modeName(c)} · ${whoseTurn}${where}${lead}${secs >= 0 && secs <= 15 ? ` · ${secs} s` : ''}`;
}

function Score(props: { c: BkCard; setup?: boolean }) {
    const c = props.c, inIt = c.players.some((p) => p.id === play.myId);
    if (c.shot && (bk.deciding || serverNow() < c.shot.at + c.shot.steps * BK_STEP_MS || (c.over && bk.flying))) {
        return <div class="pl-score bk-score">{bkSpot(c.shot.cue.spot).name} · Skott på väg</div>;
    }
    const result = inIt && c.over && bk.session;
    return (
        <div class={`pl-score bk-score${result ? ' bk-result' : ''}`} onPointerDown={stop}>
            {result && <strong>HAGANÄS · {modeName(c)}</strong>}
            {c.mode === BK_LAG && (
                <div class="bk-teams">
                    {[0, 1].map((s) => (
                        <span class="bk-team" style={{ background: SIDE_COLOUR[s] }}>
                            {c.players.filter((p) => p.side === s).map(who).join(' & ') || '–'} <b>{c.team[s] ?? 0}</b>
                        </span>
                    ))}
                </div>
            )}
            {c.players.map((p, i) => (
                <div class={`pl-seat${c.turn === p.id && !c.over ? ' pl-turn' : ''}${p.away ? ' pl-away' : ''}`}>
                    <i class="sh-dot" style={{ background: colourOf(c, p, i) }} />
                    <b>{who(p)}</b>
                    {standing(c, p)}
                    {result && <small>{p.made} av {p.shots} · {Math.round(100 * p.made / Math.max(1,p.shots))} %</small>}
                </div>
            ))}
            {inIt && c.over && (!bk.session || result) && (
                <div class="pl-end">
                    <button class="pl-again" onClick={() => again(c)}>Nytt spel</button>
                    <button onClick={leaveGame}>Klar</button>
                </div>
            )}
            <div class="pl-line">
                {!c.over && inIt && walkedOff(BK_BOARDS.find((b) => b.id === c.board) ?? null, me.position.x, me.position.z) ? 'Du har gått från planen: spelet slutar strax' : lineOf(c)}
            </div>
            {props.setup && <Setup c={c} />}
        </div>
    );
}

/** Before the first shot: the game, the teams, the computer. Only the first player picks the game. */
function Setup(props: { c: BkCard }) {
    const c = props.c, humans = c.players.filter((p) => p.id !== BK_BOT).length, first = c.players[0]?.id === play.myId;
    const can = (m: number) => m === BK_POANG || m === BK_RUNT || c.players.length >= 2 || (m !== BK_LAG && m !== BK_HAST);
    return (
        <div class="bk-setup" onPointerDown={stop}>
            <div class="pl-level">
                {MODE_NAME.map((_, m) => (
                    <button class={c.mode === m ? 'on' : ''} disabled={!first || !can(m)} title={MODE_ABOUT[m]} onClick={() => sendSetup('mode', m)}>{modeName(c,m)}</button>
                ))}
            </div>
            <div class="bk-about">{MODE_ABOUT[c.mode]}{!first ? ` · ${c.players[0]?.name ?? ''} väljer spel` : ''}</div>
            {c.mode === BK_LAG && humans > 1 && (
                <div class="pl-level"><button onClick={() => sendSetup('side')}>Byt lag</button></div>
            )}
            {humans === 1 && (
                <div class="pl-level">
                    <button class={c.level === 0 ? 'on' : ''} onClick={() => sendSetup('level', 0, 0)}>Ensam</button>
                    <span>Mot datorn:</span>
                    {['Nybörjare', 'Lätt', 'Medel', 'Svår'].map((w, i) => <button class={c.level === i + 1 ? 'on' : ''} onClick={() => sendSetup('level', 0, i + 1)}>{w}</button>)}
                </div>
            )}
        </div>
    );
}

/** The places on a little court, seen from above with the hoop at the top. */
function Places(props: { c: BkCard }) {
    const c = props.c, picked = bkSpotFor(c, bk.spot);
    const runt = c.mode === BK_RUNT;
    return (
        <div class="bk-map" onPointerDown={stop}>
            <svg viewBox="-8 -1.2 16 9.6" aria-hidden="true">
                <rect x="-7.5" y="-1.2" width="15" height="9.6" rx="0.4" fill="#57558d" />
                <rect x="-2.45" y="-1.2" width="4.9" height="5.8" fill="#ff6b39" opacity="0.85" />
                <path d={`M -6.6 -1.2 L -6.6 ${0.8 - 1.2 + 1.2} A 6.75 6.75 0 0 0 6.6 0.8 L 6.6 -1.2`} fill="none" stroke="#fff" stroke-width="0.08" />
                <circle cx="0" cy="0.375" r="0.225" fill="none" stroke="#ff5a14" stroke-width="0.09" />
                <line x1="-0.9" y1="0" x2="0.9" y2="0" stroke="#fff" stroke-width="0.12" />
            </svg>
            {Array.from({ length: BK_SPOT_COUNT }, (_, i) => {
                const s = bkSpot(i), allowed = c.spot < 0 || c.spot === i;
                const round = runt ? Array.from({ length: BK_ROUND_N }, (_, k) => bkRound(k)).indexOf(i) : -1;
                return (
                    <button
                        class={`bk-spot${i === picked ? ' on' : ''}${s.pts === 3 ? ' three' : ''}`}
                        disabled={!allowed}
                        style={{ left: `${((-s.x + 8) / 16) * 100}%`, top: `${((s.z + 1.2) / 9.6) * 100}%` }}
                        title={s.name}
                        onClick={() => bkAct.pick(i)}
                    >{round >= 0 ? round + 1 : s.pts}</button>
                );
            })}
            <small>{bkSpot(picked).name} · {bkSpot(picked).pts} p</small>
        </div>
    );
}

const Aim = component(() => {
    // the slingshot: from where the finger went down, back (down the screen) is power, sideways the aim the other way
    let sling: { id: number; x: number; y: number } | null = null;
    const most = () => Math.min(innerHeight * 0.42, 340);
    const down = (e: PointerEvent) => {
        e.stopPropagation(); e.preventDefault();
        if (sling || bk.pulling) return;
        sling = { id: e.pointerId, x: e.clientX, y: e.clientY };
        bk.pulling = true; bk.power = 0;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
        if (!sling || e.pointerId !== sling.id) return;
        e.stopPropagation();
        const dy = e.clientY - sling.y, dx = e.clientX - sling.x;
        bk.power = Math.max(0, Math.min(1, dy / most()));
        bk.aim = Math.max(-BK_AIM_MOST, Math.min(BK_AIM_MOST, (-dx / (innerWidth * 0.5)) * BK_AIM_MOST * 1.6));
    };
    const up = (e: PointerEvent) => {
        if (!sling || e.pointerId !== sling.id) return;
        e.stopPropagation();
        move(e);
        sling = null;
        if (bk.power < 0.04) { bk.pulling = false; bk.power = 0; bkNote('Dra bakåt för att kasta', 1.4); return; }
        bkAct.shoot();
    };
    const cancel = (e: PointerEvent) => { if (sling && e.pointerId === sling.id) { sling = null; bk.pulling = false; bk.power = 0; } };
    return () => {
        const c = myBkCard();
        const spot = bkSpotFor(c, bk.spot), ideal = bkIdealPower(spot), z = bkZone(spot);
        const hint = releaseHint({ spot, aim: bk.aim, power: bk.power });
        return (
            <div class="pl-aim bk-aim" data-game data-hud-free onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}>
                <div class="pl-tools" onPointerDown={stop}><Aside /></div>
                <div class="pl-hint">
                    {bk.pulling ? hint : TOUCH ? 'Dra nedåt · släpp på grönt' : 'Dra nedåt eller håll Space / A. Släpp på grönt. A/D eller spak siktar. W/S eller LB/RB byter plats.'}
                    {bk.note ? <b> · {bk.note}</b> : ''}
                </div>
                {c && <Places c={c} />}
                <div class="pl-bar bk-bar">
                    <div class="bk-band" style={{ bottom: `${Math.round((ideal - z) * 100)}%`, height: `${Math.round(2 * z * 100)}%` }} />
                    <div class="pl-fill bk-fill" style={{ height: `${Math.round(bk.power * 100)}%` }} />
                    {bk.previousSpot === spot && <i class="bk-last" title="Förra skottet" style={{ bottom: `${bk.previousPower * 100}%` }} />}
                    <span>{bk.pulling ? `${Math.round(bk.power * 100)} %` : 'Kraft'}</span>
                </div>
                {Math.abs(bk.aim) > 0.01 && <div class="bk-aimtag">{bk.aim < 0 ? '◀ vänster' : 'höger ▶'}</div>}
            </div>
        );
    };
});

export const BasketHud = component((ctx) => {
    const ui = ctx.signal({ tick: 0 });
    const timer = setInterval(() => { if (bkCard.card) ui.tick++; }, 500);
    ctx.onUnmounted(() => clearInterval(timer));
    return () => {
        void ui.tick;
        const c = shownCard(), mine = myBkCard();
        const setup = !!mine && !mine.begun && !mine.shot;
        return (
            <>
                {c && !bk.session && <Score c={c} setup={setup} />}
                {bk.session && !bk.aiming && (
                    <div class="pl-watch bk-watch" data-game onPointerDown={stop}>
                        {c && <Score c={c} setup={setup} />}
                        {!c?.over && <div class="pl-tools"><Aside /></div>}
                    </div>
                )}
                {bk.session && bk.aiming && c && <div class="bk-mini" data-game onPointerDown={stop}><Score c={c} setup={setup && !bk.pulling} /></div>}
                {bk.word && <div class={`bk-word${bk.wordGood ? ' good' : ''}`} data-game data-hud-free>{bk.word}</div>}
                {bk.prompt === 'shoot' && myTurn('basket') && !bk.session && <PromptButton cls="pl-prompt" text="🏀 Ta bollen" k="X" press={() => { bkPress.pressed = true; }} />}
                {bk.aiming && <Aim />}
                {bk.note && !bk.session && <div class="pl-note">{bk.note}</div>}
            </>
        );
    };
});

