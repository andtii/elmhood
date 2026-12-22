// "Alla spel" (docs/design/games.md, "Each game's own lobby"): every game as a tile with its own art
// and colours and how many play it now; a tap opens that game's own lobby (GameLobby.tsx), where
// its sessions are and the ways in. Each game's place in town (its board, its sign) opens its lobby
// directly; this is the way to them from anywhere: L, the menu's Spel, the gamepad's Start. Esc, B
// or ✕ close it. After a game zone E offers "Till lobbyn" (that game's) or "Stanna här".
import { component } from 'sigx';
import { gameKey, closePanel } from '../hud/panels.ts';
import { sendGame, sendMessage } from '../net/net.ts';
import { mapState } from '../map/store.ts';
import { TOUCH } from '../device.ts';
import { isHide, myGame, play } from './state.ts';
import { hub, playersIn, setAfter } from './hub.ts';
import { golfRoundActive, myCard } from '../discgolf/store.ts';
import { myMiniCard } from '../minigolf/store.ts';
import { closeLobby, openLobby } from './GameLobby.tsx';
import { lobbyDefs, lobbyScreen, sessionState } from './lobbyScreen.ts';
import { holesAt } from './boards.ts';
import { padNav } from './pad.ts';
import { GAME_SPOTS } from './spots.ts';
import { teleport } from '../state.ts';
import { busy } from './state.ts';
import { pressLeave } from './Leave.tsx';
import { TopLists } from './TopLists.tsx';
import type { ListDef } from './topLists.ts';
import type { GameKind } from '@elmhood/protocol';
import './hub.css';

export { joinGroup } from './flow.ts';

/** Open the list of all games. */
export function openHub() {
    if (golfRoundActive()) return;
    hub.note = '';
    hub.lists = false;
    closeLobby();
    hub.open = true;
    closePanel();                                       // whichever was open: the menu it came from too
    document.exitPointerLock?.();
}
export const closeHub = () => { hub.open = false; };
/** Esc and B: from Topplistor back to the games, from there back to the town. */
const back = () => { if (hub.lists) hub.lists = false; else closeHub(); };

/** The places to play that have no lobby of their own (the arcade, the lit track): a jump there. */
const PLACES = GAME_SPOTS.filter((s) => s.kind === 'arcade' || s.kind === 'elljus');
function goTo(id: string) {
    const s = PLACES.find((p) => p.id === id);
    if (!s) return;
    if (busy()) { hub.note = 'Inga hopp mitt i ett spel'; return; }
    closeHub();
    teleport(s.x, s.z, s.yaw, 'spot');
}
/** From a list to its game: its lobby, or the arcade where its machine stands. */
const playList = (d: ListDef) => {
    if (d.kind) { openLobby(d.kind); return; }
    hub.lists = false;                                   // the note, when no jump may be made, is there
    const arcade = PLACES.find((p) => p.kind === 'arcade');
    if (arcade) goTo(arcade.id);
};
/** L and the gamepad's Start: the list, or close whichever games view is open. */
export const toggleHub = () => (hub.open || lobbyScreen.open ? (closeHub(), closeLobby()) : openHub());

/** Leave my game; back to its lobby if that is the player's choice. */
export function leaveGame() {
    const g = myGame();
    sendGame('leave');
    if (hub.after === 'hub' && g) openLobby(g.kind, g.board);
}

export const Hub = component((ctx) => {
    const ui = ctx.signal({ tick: 0 });
    const pad = padNav('.hub', '.hub-tile, .hub-place, .tl-on');
    let roster0 = false;
    const onKey = (e: KeyboardEvent) => {
        if (!gameKey(e)) return;
        if (e.code === 'Escape' && hub.open) { e.preventDefault(); back(); }
        if (!hub.open || hub.lists) return;
        const defs = lobbyDefs(), i = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
        if (i >= 0 && defs[i]) openLobby(defs[i]!.kind);
    };
    window.addEventListener('keydown', onKey, true);
    const timer = window.setInterval(() => {
        ui.tick++;
        if (hub.open !== roster0) {
            roster0 = hub.open;
            if (hub.open) sendMessage({ type: 'map', open: true });
            else if (!mapState.open && !lobbyScreen.open) sendMessage({ type: 'map', open: false });
            pad.reset();
        }
        const p = navigator.getGamepads?.()[0];
        if (!p) return;
        if (pad.pressed(p, 9)) toggleHub();
        if (hub.open) pad.step(p, back);
    }, 100);
    ctx.onUnmounted(() => { window.removeEventListener('keydown', onKey, true); clearInterval(timer); });

    return () => {
        void ui.tick;
        if (!hub.open) return null;
        if (hub.lists) {
            return (
                <div class="hub" role="dialog" aria-label="Topplistor" onClick={(e: MouseEvent) => e.stopPropagation()}>
                    <button class="hub-x" title="Stäng" aria-label="Stäng" onClick={closeHub}>✕</button>
                    <div class="hub-scroll"><TopLists play={playList} /></div>
                </div>
            );
        }
        const mine = myGame();
        return (
            <div class="hub" role="dialog" aria-label="Alla spel" onClick={(e: MouseEvent) => e.stopPropagation()}>
                <button class="hub-x" title="Stäng (Esc)" aria-label="Stäng" onClick={closeHub}>✕</button>
                <div class="hub-scroll">
                    <div class="hub-body">
                        <h1 class="hub-h1">Alla spel</h1>
                        <p class="hub-sub">Varje spel har sin plats i stan och sin egen lobby. Välj ett spel för att se vilka som spelar och vara med.</p>
                        <p class="tl-open"><button class="hub-btn" onClick={() => { hub.lists = true; pad.reset(); }}>🏆 Topplistor</button></p>
                        {mine && mine.phase !== 'over' && (
                            <div class="hub-mine-bar">
                                <span>Du är med i <b>{lobbyDefs().find((d) => d.kind === mine.kind)?.title ?? 'ett spel'}</b> · {sessionState(mine, holesAt(mine.board))}</span>
                                <button class="hub-btn hub-small" onClick={() => openLobby(mine.kind, mine.board)}>Till lobbyn</button>
                                <button class="hub-btn hub-small hub-ghost" onClick={() => pressLeave()}>Lämna</button>
                            </div>
                        )}
                        <div class="hub-tiles">
                            {lobbyDefs().map((d, i) => {
                                const n = playersIn(play.games, d.kind as GameKind);
                                return (
                                    <button class="hub-tile" data-kind={d.kind} style={{ '--gl-bg': d.theme.bg, '--gl-accent': d.theme.accent }} onClick={() => openLobby(d.kind)}>
                                        <span class="hub-tile-art">{d.Art({ looks: [] })}</span>
                                        <span class="hub-tile-text">
                                            <b>{d.title}</b>
                                            <small>{d.tagline}</small>
                                            <span class={n ? 'hub-live' : 'hub-quiet'}>{n ? `● ${n} spelar just nu` : 'Ingen spelar just nu'}</span>
                                        </span>
                                        <span class="hub-tile-go">Till lobbyn{TOUCH ? '' : ` (${i + 1})`} ›</span>
                                    </button>
                                );
                            })}
                        </div>
                        <h2 class="hub-h2">Fler ställen att spela</h2>
                        <div class="hub-places">
                            {PLACES.map((p) => (
                                <button class="hub-place" style={{ '--gl-bg': p.bg, '--gl-accent': p.ink }} onClick={() => goTo(p.id)}>
                                    <span class="hub-place-icon">{p.icon}</span>
                                    <span class="hub-tile-text"><b>{p.name}</b><small>{p.kind === 'arcade' ? 'Spelautomater, dart och mer' : 'Skidor när det är snö, löpning annars'}</small></span>
                                    <span class="hub-tile-go">Ta mig dit ›</span>
                                </button>
                            ))}
                        </div>
                        {hub.note && <p class="hub-foot hub-note">{hub.note}</p>}
                        <p class="hub-foot">
                            {TOUCH ? '' : 'L öppnar och stänger · Esc stänger · '}Efter ett spel:{' '}
                            <button class={`hub-link${hub.after === 'hub' ? ' on' : ''}`} onClick={() => setAfter('hub')}>tillbaka till lobbyn</button>{' / '}
                            <button class={`hub-link${hub.after === 'town' ? ' on' : ''}`} onClick={() => setAfter('town')}>stanna i stan</button>
                        </p>
                    </div>
                </div>
            </div>
        );
    };
});

/** Zone E after a game, and for whoever dropped into a round: what now. */
const dismissed = new Set<number>();
const ownEnd = (k: GameKind) => k === 'pool' || k === 'shuffleboard' || k === 'basket' || k === 'bowling' || k === 'boule';
let autoAt = 0;
export function afterShown(): boolean {
    const g = myGame();
    // the tables show their own end, with "Ny frame" and "Lämna" (pool/PoolHud.tsx, shuffle/ShuffleHud.tsx)
    return !!g && !ownEnd(g.kind) && g.phase === 'over' && !dismissed.has(g.id) && !hub.open && !lobbyScreen.open;
}
export function lateShown(): boolean {
    const g = myGame(), c = g?.kind === 'minigolf' ? myMiniCard() : myCard();
    return !!g && !isHide(g) && g.phase === 'playing' && !!c && !c.players.some((p) => p.id === play.myId);
}

export const AfterGame = component((ctx) => {
    const ui = ctx.signal({ tick: 0 });
    let seen = -1;
    const timer = window.setInterval(() => {
        ui.tick++;
        const g = myGame();
        // the round is over: with "back to the lobby" chosen, its lobby opens once the result has shown
        if (g && g.phase === 'over' && g.id !== seen) { seen = g.id; autoAt = performance.now() + 6000; }
        if (autoAt && performance.now() > autoAt) {
            autoAt = 0;
            if (hub.after === 'hub' && g && !ownEnd(g.kind) && g.phase === 'over' && !dismissed.has(g.id)) { dismissed.add(g.id); openLobby(g.kind, g.board); }
        }
    }, 500);
    ctx.onUnmounted(() => clearInterval(timer));
    return () => {
        void ui.tick;
        const g = myGame();
        if (lateShown()) return <div class="lk-join hub-after"><span>Du är med från nästa hål · titta på så länge</span></div>;
        if (!g || !afterShown()) return null;
        const pick = (a: 'hub' | 'town') => { setAfter(a); dismissed.add(g.id); autoAt = 0; if (a === 'hub') openLobby(g.kind, g.board); };
        return (
            <div class="lk-join hub-after">
                <span>{g.kind === 'kurragomma' ? 'Leken är slut' : 'Rundan är slut'}</span>
                <button class={`lk-btn${hub.after === 'hub' ? '' : ' lk-ghost'}`} onClick={() => pick('hub')}>Till lobbyn</button>
                <button class={`lk-btn${hub.after === 'town' ? ' ' : ' lk-ghost'}`} onClick={() => pick('town')}>Stanna här</button>
            </div>
        );
    };
});
