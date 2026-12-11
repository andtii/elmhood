// "Lekar" (games): a panel in the HUD's panel slot (key L, or Lekar in the menu).
// Kurragömma: make a game (your figure starts to glow), others walk up and join, you start it. One
// random player counts for 30 s with a blurred screen, then has 3 minutes to find the rest.
// Games at a board (docs/design/games.md): walk up to a board and its lobby opens (Lobby.tsx): join
// (J), say you are ready, the first one there starts it and it counts down. While it is played the
// screen has a game's frame and the hole's bar (discgolf/GolfHud.tsx).
import { component } from 'sigx';
import { boardMax, HIDE_FIND_NEAR, HIDE_JOIN_NEAR, type Board, type GameInfo } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { me } from '../state.ts';
import { remotes, sendGame } from '../net/net.ts';
import { play, myGame, secondsLeft, endsAt, counting, isHide } from './state.ts';
import { BOARDS, boardNear, waitingAt } from './boards.ts';
import { GolfBanner, GolfCardTable, GolfPrompt } from '../discgolf/GolfHud.tsx';
import { LobbyCard } from './Lobby.tsx';
import { readiness } from './lobbyRules.ts';
import { nameOf } from './names.ts';
import { myCard } from '../discgolf/store.ts';
import { closePanel, isOpen, openPanel, togglePanel } from '../hud/panels.ts';
import './lekar.css';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Where a remote player is now (their newest sample), or null. */
function whereIs(id: number) {
    const r = remotes.get(id);
    const e = r?.samples[r.samples.length - 1]?.e;
    return e ? { x: e.x, z: e.z } : null;
}

/** The nearest waiting game whose host is within HIDE_JOIN_NEAR metres. */
export function joinable(): GameInfo | null {
    if (myGame()) return null;
    let best: GameInfo | null = null, bd: number = HIDE_JOIN_NEAR;
    for (const g of play.games) {
        if (!isHide(g) || g.phase !== 'lobby') continue;
        const p = whereIs(g.host);
        if (!p) continue;
        const d = Math.hypot(p.x - me.position.x, p.z - me.position.z);
        if (d < bd) { bd = d; best = g; }
    }
    return best;
}

/** The board I stand by, when I am in no game: its game to open, or the one waiting there to join. */
export function boardHere(): { board: Board; waiting: GameInfo | null } | null {
    if (myGame()) return null;
    const board = boardNear(me.position.x, me.position.z);
    return board ? { board, waiting: waitingAt(board, play.games) } : null;
}

const boardOf = (g: GameInfo) => BOARDS.find((b) => b.id === g.board);
const titleOf = (g: GameInfo) => boardOf(g)?.name ?? 'Spelet';
const openHere = (board: Board) => { play.note = ''; sendGame('open', undefined, undefined, board.id); };

/** My game at a board, in the panel: its lobby until it starts, then the score card. */
function BoardCard(props: { g: GameInfo }) {
    const g = props.g, host = g.host === play.myId, max = boardMax(g.kind);
    const card = myCard(), board = boardOf(g);
    if (board && (g.phase === 'lobby' || g.phase === 'counting')) return <LobbyCard board={board} game={g} onJoin={() => {}} />;
    if (card && g.phase !== 'lobby') {
        const won = card.over && card.winners.includes(play.myId);
        return (
            <div class={`lk-card${card.over ? ' lk-result' : ''}`}>
                <div class="lk-title">{card.over ? (won ? '🏆 Du vann!' : '🥏 Rundan är slut') : `🥏 ${titleOf(g)}`}</div>
                <GolfCardTable />
                <div class="lk-row" style={{ marginTop: '10px' }}>
                    {g.phase !== 'over' && <button class="lk-btn lk-ghost" onClick={() => sendGame('leave')}>Lämna</button>}
                </div>
            </div>
        );
    }
    return (
        <div class="lk-card">
            <div class="lk-title">🥏 {titleOf(g)}</div>
            <p>{g.phase === 'lobby'
                ? host ? `Starta när alla är med (högst ${max}). Den som går iväg från tavlan är inte med längre.` : `Du är med. Väntar på att ${g.hostName} startar.`
                : g.phase === 'playing' ? 'Spelet pågår.' : 'Spelet är slut.'}</p>
            <ul class="lk-players">{g.players.map((id) => <li>{nameOf(id)}{id === g.host && g.phase === 'lobby' ? ' ⭐' : ''}</li>)}</ul>
            <div class="lk-row">
                {host && g.phase === 'lobby' && <button class="lk-btn" onClick={() => sendGame('start')}>Starta</button>}
                {g.phase !== 'over' && <button class="lk-btn lk-ghost" onClick={() => sendGame('leave')}>Lämna</button>}
            </div>
        </div>
    );
}

function Panel() {
    const g = myGame();
    const close = () => { closePanel('lekar'); play.note = ''; };
    let body;
    if (g && !isHide(g)) {
        body = <BoardCard g={g} />;
    } else if (!g) {
        const here = boardHere();
        body = (
            <>
                {here && <LobbyCard board={here.board} game={here.waiting} onJoin={() => openHere(here.board)} />}
                <div class="lk-card">
                    <div class="lk-title">🙈 Kurragömma</div>
                    <p>En räknar i 30 sekunder med suddig skärm medan de andra gömmer sig. Sedan har räknaren 3 minuter på sig att hitta alla. Gå fram till någon för att hitta den. Flygläget är avstängt under leken.</p>
                    <button class="lk-btn" onClick={() => { play.note = ''; sendGame('create'); }}>Skapa lek</button>
                </div>
                <p class="lk-muted">Ser du någon som lyser? Gå fram till den och tryck {TOUCH ? '"Gå med"' : 'J'} för att vara med.</p>
                {BOARDS.length > 0 && <p class="lk-muted">Spel vid en tavla: {BOARDS.map((b) => b.name).join(', ')}. Tavlorna finns på kartan.</p>}
            </>
        );
    } else if (g.phase === 'lobby') {
        const host = g.host === play.myId;
        body = (
            <div class="lk-card">
                <div class="lk-title">🙈 Kurragömma</div>
                <p>{host ? 'Du lyser nu. Be de andra gå fram till dig och trycka "Gå med".' : `Du är med i ${g.hostName}s lek. Väntar på att ${g.hostName} startar.`}</p>
                <ul class="lk-players">{g.players.map((id) => <li>{nameOf(id)}{id === g.host ? ' ⭐' : ''}</li>)}</ul>
                <div class="lk-row">
                    {host && <button class="lk-btn" disabled={g.players.length < 2} onClick={() => sendGame('start')}>{g.players.length < 2 ? 'Väntar på spelare…' : 'Starta'}</button>}
                    <button class="lk-btn lk-ghost" onClick={() => sendGame('leave')}>{host ? 'Avbryt' : 'Lämna'}</button>
                </div>
            </div>
        );
    } else {
        body = (
            <div class="lk-card">
                <div class="lk-title">🙈 Kurragömma</div>
                <p>{g.phase === 'over' ? 'Leken är slut.' : g.seeker === play.myId ? 'Du letar.' : 'Du gömmer dig.'} Räknare: {nameOf(g.seeker)}</p>
                <ul class="lk-players">{g.players.map((id) => <li class={g.found.includes(id) ? 'found' : ''}>{nameOf(id)}{id === g.seeker ? ' 👀' : g.found.includes(id) ? ' ✓' : ''}</li>)}</ul>
                {g.phase !== 'over' && <button class="lk-btn lk-ghost" onClick={() => sendGame('leave')}>Lämna leken</button>}
            </div>
        );
    }
    return (
        <div class="lk-panel panel" onClick={(e: MouseEvent) => e.stopPropagation()}>
            <div class="lk-head"><b>Lekar</b><button class="lk-x" title="Stäng (L)" onClick={close}>✕</button></div>
            {body}
            {play.note && <div class="lk-note">{play.note}</div>}
        </div>
    );
}

export const Lekar = component((ctx) => {
    const ui = ctx.signal({ tick: 0 });
    const onKey = (e: KeyboardEvent) => {
        const el = e.target as HTMLElement | null;
        if (e.repeat || (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA'))) return;
        if (e.code === 'KeyL') { togglePanel('lekar'); play.note = ''; }
        if (e.code === 'KeyJ') {
            const g = joinable(), here = boardHere();
            if (g) { play.note = ''; sendGame('join', g.id); }
            else if (here) openHere(here.board);
        }
    };
    window.addEventListener('keydown', onKey);
    // 4 times a second: redraw the clocks, blur the counting seeker's screen, report finds, and open
    // a board's lobby when you walk up to it (and close it again when you walk off without joining)
    const reported = new Map<number, number>();
    let atBoard = '', opened = false;
    const timer = window.setInterval(() => {
        ui.tick++;
        document.body.classList.toggle('lk-blind', counting());
        const mineNow = myGame(), here = boardHere();
        const by = here?.board.id ?? (mineNow && !isHide(mineNow) && mineNow.phase === 'lobby' ? mineNow.board : '');
        if (by !== atBoard) {
            if (by && !isOpen('lekar')) { openPanel('lekar'); opened = true; }
            else if (!by && opened && !mineNow) closePanel('lekar');
            if (!by) opened = false;
            atBoard = by;
        }
        const g = myGame();
        if (!g || g.phase !== 'seeking' || g.seeker !== play.myId) return;
        const now = performance.now();
        for (const id of g.players) {
            if (id === play.myId || g.found.includes(id) || now - (reported.get(id) ?? -1e9) < 1000) continue;
            const p = whereIs(id);
            if (p && Math.hypot(p.x - me.position.x, p.z - me.position.z) <= HIDE_FIND_NEAR) { reported.set(id, now); sendGame('found', g.id, id); }
        }
    }, 250);
    ctx.onUnmounted(() => { window.removeEventListener('keydown', onKey); clearInterval(timer); document.body.classList.remove('lk-blind'); });

    return () => {
        void ui.tick; void endsAt;
        const g = myGame();
        const join = joinable();
        const here = join || isOpen('lekar') ? null : boardHere();
        const board = !!g && !isHide(g);
        const seeker = g?.seeker === play.myId;
        const s = g ? secondsLeft(g) : 0;
        const hidersLeft = g ? g.players.length - 1 - g.found.length : 0;
        return (
            <>
                {isOpen('lekar') && <Panel />}
                {join && (
                    <div class="lk-join">
                        <span>🙈 {join.hostName} vill leka kurragömma</span>
                        <button class="lk-btn" onClick={() => { play.note = ''; sendGame('join', join.id); }}>Gå med{TOUCH ? '' : ' (J)'}</button>
                    </div>
                )}
                {here && (
                    <div class="lk-join">
                        <span>🥏 {here.board.name}{here.waiting ? ` · ${here.waiting.hostName} väntar (${here.waiting.players.length} av ${boardMax(here.board.kind)})` : ''}</span>
                        <button class="lk-btn" onClick={() => openHere(here.board)}>{here.waiting ? 'Var med' : 'Spela'}{TOUCH ? '' : ' (J)'}</button>
                    </div>
                )}
                {board && g.phase === 'lobby' && !isOpen('lekar') && (
                    <div class="lk-pill">🥏 {titleOf(g)} · {g.players.length} av {boardMax(g.kind)}{g.players.length > 1 ? ` · ${readiness(g).all ? 'alla redo' : `${readiness(g).ready} redo`}` : ''} · <button class="lk-link" onClick={() => openPanel('lekar')}>{g.host === play.myId ? 'starta' : 'lobbyn'}</button></div>
                )}
                {board && (g.phase === 'playing' || g.phase === 'counting') && <div class="dg-frame" data-hud-free="" />}
                {board && g.phase === 'counting' && (
                    <div class="lk-big dg-countdown"><div class="lk-count">{Math.max(1, s)}</div><div>{titleOf(g)} börjar!</div></div>
                )}
                {g && !isHide(g) && g.phase === 'playing' && !isOpen('lekar') && !myCard() && (
                    <div class="lk-pill">🥏 {titleOf(g)} · <button class="lk-link" onClick={() => openPanel('lekar')}>spelet pågår</button></div>
                )}
                {board && g.phase !== 'lobby' && g.phase !== 'counting' && !isOpen('lekar') && <GolfBanner />}
                {g && !isHide(g) && g.phase === 'playing' && <GolfPrompt />}
                {g && isHide(g) && g.phase === 'counting' && (seeker
                    ? <div class="lk-big"><div class="lk-count">{s}</div><div>Blunda och räkna! De andra gömmer sig.</div></div>
                    : <div class="lk-pill">Göm dig! {nameOf(g.seeker)} räknar · {s}</div>)}
                {g && g.phase === 'seeking' && (seeker
                    ? <div class="lk-pill">👀 Leta! Hittade {g.found.length} av {g.players.length - 1} · {clock(s)}</div>
                    : g.found.includes(play.myId)
                        ? <div class="lk-pill">Du blev hittad! {hidersLeft} gömmer sig fortfarande · {clock(s)}</div>
                        : <div class="lk-pill">🤫 Göm dig! {nameOf(g.seeker)} letar · {clock(s)}</div>)}
                {g && isHide(g) && g.phase === 'over' && (
                    <div class="lk-big lk-result"><div class="lk-title">{g.winner === 'seeker' ? `${nameOf(g.seeker)} hittade alla!` : 'De gömda vann!'}</div><div>Kurragömman är slut.</div></div>
                )}
                {g && isHide(g) && g.phase === 'lobby' && g.host === play.myId && !isOpen('lekar') && (
                    <div class="lk-pill">Du lyser! {g.players.length - 1} med · <button class="lk-link" onClick={() => openPanel('lekar')}>{g.players.length < 2 ? 'väntar' : 'starta'}</button></div>
                )}
            </>
        );
    };
});
