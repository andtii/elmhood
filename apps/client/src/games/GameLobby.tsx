// A game's own lobby, full screen over the town (lobbyScreen.ts): the game's art across the top in
// its colours, what you play on (its `Info`: the course and its wind, the rules), and on the other
// side the ways in (a game of your own now, a lobby of your own, quick match), the sessions going on
// now with their seats, host and state, each with Gå med. In a lobby of this game the same screen
// is its waiting room: the seats, ready marks, Start, and the friends online to invite. The game
// takes over when it starts. Opened by a game's board in town (its prompt), the list of all games
// (Hub.tsx), or "Till lobbyn" after a round. Esc, B or the bar's door (GameBar.tsx) close it; the d-pad and A move and press.
import { component } from 'sigx';
import { lookFromSeed, type GameInfo } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { me } from '../state.ts';
import { wantRoster } from '../map/store.ts';
import { closePanel, gameKey } from '../hud/panels.ts';
import { BOARDS, holesAt } from './boards.ts';
import { Figure } from './figure.tsx';
import { myGame, play, isAway } from './state.ts';
import { freeBoard, hub, joinWord } from './hub.ts';
import { carryOut, joinGroup, lookFor, nameFor, pendingText, pressGame } from './flow.ts';
import { inviteFriend } from './invite.ts';
import { LobbyCard } from './Lobby.tsx';
import { inLobby } from './lobbyRules.ts';
import { lobbyDef, lobbyScreen, sessionsOf, sessionState, type GameLobbyDef } from './lobbyScreen.ts';
import { padNav } from './pad.ts';
import { gameScreen } from './gameScreen.ts';
import { pressLeave, quitGame } from './Leave.tsx';
import type { GameKind } from '@elmhood/protocol';
import './gamelobby.css';

/** Open `kind`'s lobby, for the board `board` (its id; '' for the nearest). */
export function openLobby(kind: GameKind, board = '') {
    lobbyScreen.kind = kind;
    lobbyScreen.board = board;
    lobbyScreen.inviting = false;
    lobbyScreen.invited = [];
    hub.note = play.note = '';
    hub.open = false;                                    // the list of all games, when it came from there
    lobbyScreen.open = true;
    closePanel();
    document.exitPointerLock?.();
}
export const closeLobby = () => { lobbyScreen.open = false; hub.pending = null; };
// the bar's door (GameBar.tsx): out of the waiting room too; Esc, B and "Vänta i stan" only close the screen
gameScreen({ on: () => lobbyScreen.open, full: true, leave: () => { if (myGame()?.kind === lobbyScreen.kind) quitGame(); closeLobby(); } });

/** The board the screen was opened at, if any (from Alla spel: none). */
const askedFor = (kind: GameKind) => BOARDS.find((b) => b.id === lobbyScreen.board && b.kind === kind);

/** One session in the list: the players' figures, whose it is, its state and seats, and the way in. */
function Session(props: { g: GameInfo; def: GameLobbyDef; place: string }) {
    const { g, def } = props, mine = g.players.includes(play.myId);
    return (
        <li class={`gl-session${mine ? ' gl-mine' : ''}`}>
            <span class="gl-figs">{g.players.slice(0, 4).map((id) => <span class={`gl-mini${isAway(g, id) ? ' gl-away' : ''}`}><Figure look={lookFor(id, nameFor(id, g))} size={34} /></span>)}</span>
            <span class="gl-session-text">
                <b>{g.host === play.myId ? 'Din grupp' : `${g.hostName || '…'}s ${def.words.session}`}</b>
                <small>{props.place}{sessionState(g, holesAt(g.board))} · {g.players.length} av {def.most}{g.seats > 0 && g.phase !== 'lobby' ? ` · ${g.seats} plats${g.seats > 1 ? 'er' : ''} kvar` : ''}</small>
            </span>
            {!mine && <button class="gl-btn gl-small" disabled={!!hub.pending || g.seats <= 0} onClick={() => joinGroup(g)}>{joinWord(g)}</button>}
        </li>
    );
}

/** The friends online, to invite into `g` (the waiting room). */
function Invites(props: { g: GameInfo }) {
    const here = inviteFriend.here?.() ?? { list: [], why: 'Vänner finns inte här.' };
    const list = here.list.filter((f) => !props.g.players.includes(f.id));
    return (
        <div class="gl-invite">
            <div class="gl-invite-head"><b>Bjud in vänner</b><button class="gl-link" onClick={() => { lobbyScreen.inviting = false; }}>Stäng</button></div>
            {list.length ? (
                <ul>{list.map((f) => {
                    const sent = lobbyScreen.invited.includes(f.pid);
                    return (
                        <li>
                            <span class="gl-mini"><Figure look={lookFor(f.id, f.name)} size={30} /></span>
                            <span class="gl-session-text"><b>{f.name}</b><small>{f.busy || 'inne nu'}</small></span>
                            <button class="gl-btn gl-small" disabled={sent} onClick={() => { inviteFriend.send?.(f.pid, props.g); lobbyScreen.invited = [...lobbyScreen.invited, f.pid]; }}>{sent ? 'Inbjuden ✓' : 'Bjud in'}</button>
                        </li>
                    );
                })}</ul>
            ) : <p class="gl-muted">{here.list.length ? 'Alla dina vänner som är inne är redan med.' : here.why}</p>}
        </div>
    );
}

export const GameLobby = component((ctx) => {
    const ui = ctx.signal({ tick: 0 });
    const pad = padNav('.gl', '.gl-main');
    let roster0 = false;
    const onKey = (e: KeyboardEvent) => {
        if (!gameKey(e) || !lobbyScreen.open) return;
        if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); closeLobby(); }
    };
    window.addEventListener('keydown', onKey, true);
    const timer = window.setInterval(() => {
        ui.tick++;
        // the roster while open: the sessions' players far away, their figures, friends to invite
        if (lobbyScreen.open !== roster0) {
            roster0 = lobbyScreen.open;
            wantRoster('lobby', lobbyScreen.open);
            pad.reset();
        }
        if (!lobbyScreen.open) return;
        // in: a lobby stays here (its waiting room); a game being played takes over the screen
        carryOut(() => { const g = myGame(); if (g && !inLobby(g)) closeLobby(); });
        const g = myGame();
        if (g && g.kind === lobbyScreen.kind && g.phase !== 'lobby' && g.phase !== 'counting' && g.phase !== 'over') closeLobby();
        const p = navigator.getGamepads?.()[0];
        if (p) pad.step(p, closeLobby);
    }, 100);
    ctx.onUnmounted(() => { window.removeEventListener('keydown', onKey, true); clearInterval(timer); });

    return () => {
        void ui.tick;
        if (!lobbyScreen.open) return null;
        const def = lobbyDef(lobbyScreen.kind);
        if (!def) return null;
        const asked = askedFor(def.kind);
        // on the way to one (a press): that one, not whichever is nearest during the jump
        const board = BOARDS.find((b) => b.id === hub.pending?.board) ?? freeBoard(def.kind, me.position.x, me.position.z, BOARDS, play.games, asked);
        const mine = myGame();
        const here = mine && mine.phase !== 'over' && mine.kind === def.kind ? mine : null;
        const elsewhere = mine && mine.phase !== 'over' && !here ? mine : null;
        const sessions = sessionsOf(play.games, def.kind, asked && def.kind !== 'kurragomma' ? asked.id : '');
        // whose place it is is told only where the list has several
        const several = !asked && BOARDS.filter((b) => b.kind === def.kind).length > 1;
        const ids = sessions.flatMap((g) => g.players).slice(0, 5);
        const looks = ids.map((id) => lookFor(id, '')).concat(['Alva', 'Hugo', 'Elsa', 'Nils'].slice(0, Math.max(0, 3 - ids.length)).map((n) => lookFromSeed(n)));
        const playing = sessions.reduce((n, g) => n + g.players.length, 0);
        const t = def.theme, busy = !!hub.pending;
        const style = { '--gl-bg': t.bg, '--gl-panel': t.panel, '--gl-accent': t.accent, '--gl-accent-ink': t.accentInk, '--gl-accent-edge': t.accentEdge, '--gl-ink': t.ink };
        let side;
        if (here && inLobby(here)) {
            side = (
                <div class="gl-room">
                    <LobbyCard spec={def.spec(board)} game={here} onJoin={() => {}} onWait={closeLobby} onInvite={inviteFriend.here ? () => { lobbyScreen.inviting = !lobbyScreen.inviting; } : undefined} />
                    {play.note && <div class="gl-note" role="status">{play.note}</div>}
                    {def.Room && def.Room({ g: here })}
                    {lobbyScreen.inviting && here.phase === 'lobby' && <Invites g={here} />}
                    {here.phase === 'lobby' && !lobbyScreen.inviting && inviteFriend.here && here.players.length < def.most && (
                        <button class="gl-btn gl-ghost gl-wide" onClick={() => { lobbyScreen.inviting = true; }}>+ Bjud in vänner</button>
                    )}
                </div>
            );
        } else {
            side = (
                <>
                    {elsewhere && (
                        <div class="gl-bar">
                            <span>Du är med i {lobbyDef(elsewhere.kind)?.title ?? 'ett annat spel'}.</span>
                            <button class="gl-btn gl-small gl-ghost" onClick={() => pressLeave()}>Lämna det</button>
                        </div>
                    )}
                    {here && here.phase !== 'lobby' && (
                        <div class="gl-bar">
                            <span>Du är med: {sessionState(here, holesAt(here.board)).toLowerCase()}.</span>
                            <button class="gl-btn gl-small" onClick={closeLobby}>Tillbaka till spelet</button>
                        </div>
                    )}
                    <div class="gl-actions">
                        {def.words.solo && <button class="gl-btn gl-main" disabled={busy || !!mine} onClick={() => pressGame(def.kind, 'solo', asked)}>▶ {def.words.solo}</button>}
                        <button class={`gl-btn${def.words.solo ? '' : ' gl-main'}`} disabled={busy || !!mine} onClick={() => pressGame(def.kind, 'host', asked)}>{def.words.host}</button>
                        <button class="gl-btn gl-ghost" disabled={busy || !!mine} onClick={() => pressGame(def.kind, 'quick', asked)}>{def.words.quick}</button>
                    </div>
                    {hub.pending && (
                        <div class="gl-pending"><span class="gl-spin" />{pendingText(hub.pending)}<button class="gl-btn gl-small gl-ghost" onClick={() => { hub.pending = null; }}>Avbryt</button></div>
                    )}
                    {hub.note && <div class="gl-note">{hub.note}</div>}
                    <h3 class="gl-h">{sessions.length ? `Pågår nu (${sessions.length})` : def.words.none}</h3>
                    {sessions.length > 0 && <ul class="gl-sessions">{sessions.map((g) => <Session g={g} def={def} place={several ? `${BOARDS.find((b) => b.id === g.board)?.name ?? 'Annan plats'} · ` : ''} />)}</ul>}
                </>
            );
        }
        return (
            <div class="gl" data-game data-kind={def.kind} style={style} role="dialog" aria-label={def.title} onClick={(e: MouseEvent) => e.stopPropagation()}>
                <div class="gl-scroll">
                    <header class="gl-head">
                        {def.Art({ looks })}
                        <div class="gl-title">
                            <h1>{def.title}</h1>
                            <span>{playing ? `● ${playing} är med just nu` : def.tagline}</span>
                        </div>
                    </header>
                    <div class="gl-body">
                        <section class="gl-info">{def.Info({ board })}</section>
                        <section class="gl-side">{side}</section>
                    </div>
                    <p class="gl-foot">{TOUCH ? '' : 'Esc stänger · '}<button class="gl-link" onClick={() => { closeLobby(); hub.open = true; }}>Alla spel</button></p>
                </div>
            </div>
        );
    };
});
