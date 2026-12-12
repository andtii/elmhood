// The games hub, "Spel" (docs/design/games.md, "The games hub"): full screen over the town, a lively
// scene across the top (our own drawing, in the Kuller style) and every game as a big card with how
// many play it, its open groups, and three ways in: Spela nu, Hitta en grupp, Ny grupp. L, the menu's
// Spel, the gamepad's Start, or a board's prompt open it; Esc, B or ✕ close it. The rules are in
// hub.ts (pure, tested); this draws them and carries a press out: the jump, then the message.
import { component } from 'sigx';
import { decodeLook, lookFromSeed, type CharacterLook, type GameInfo, type GameKind } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { me, teleport, travel, jumpWait } from '../state.ts';
import { remotes, sendGame, sendMessage } from '../net/net.ts';
import { mapState, roster } from '../map/store.ts';
import { closePanel, gameKey, openPanel } from '../hud/panels.ts';
import { BOARDS } from './boards.ts';
import { Figure, lookOf } from './figure.tsx';
import { busy, isHide, myGame, play } from './state.ts';
import { myCard } from '../discgolf/store.ts';
import {
    boardGoal, groupGoal, groupLine, groupsOf, hub, HUB_GAMES, joinWord, nearestBoard, nextStep, playersIn,
    quickMatch, setAfter, teeGoal, within, type Goal, type HubGame, type Pending,
} from './hub.ts';
import './hub.css';

/** Open the hub, on `focus`'s card. */
export function openHub(focus?: GameKind) {
    if (focus) hub.focus = focus;
    hub.note = '';
    hub.open = true;
    closePanel();                                       // whichever was open: the menu it came from too
    document.exitPointerLock?.();
}
export const closeHub = () => { hub.open = false; };
export const toggleHub = () => (hub.open ? closeHub() : openHub());

/** Leave my game; back to the hub if that is the player's choice. */
export function leaveGame() {
    sendGame('leave');
    if (hub.after === 'hub') openHub(myGame()?.kind);
}

/** Where player `id` is: near ones from the snapshots, the rest from the roster (the hub asks for it). */
function whereIs(id: number): { x: number; z: number } | null {
    if (id === play.myId) return { x: me.position.x, z: me.position.z };
    const r = remotes.get(id), e = r?.samples[r.samples.length - 1]?.e;
    if (e) return { x: e.x, z: e.z };
    const p = roster.players.find((q) => q.id === id);
    return p ? { x: p.x, z: p.z } : null;
}

/** A player's look: their peer's, else the roster's, else the one their name gives. */
function lookFor(id: number, name: string): CharacterLook {
    if (remotes.has(id) || id === play.myId) return lookOf(id, name);
    const p = roster.players.find((q) => q.id === id);
    return decodeLook(p?.look) ?? lookFromSeed(p?.name ?? name);
}
const nameFor = (id: number, g: GameInfo) => (id === play.myId ? 'Du' : remotes.get(id)?.name ?? roster.players.find((q) => q.id === id)?.name ?? (id === g.host ? g.hostName : '…'));

function start(p: Omit<Pending, 'began' | 'jumped' | 'there' | 'sent'>) {
    const g = myGame();
    if (g && g.phase !== 'over') { hub.note = 'Du är redan med i ett spel: lämna det först.'; return; }
    hub.note = '';
    hub.pending = { ...p, began: performance.now(), jumped: 0, there: 0, sent: 0 };
}

/** Join group `g`: jump to it, then join (also from a friend's invitation, friends/). */
export function joinGroup(g: GameInfo) {
    const board = BOARDS.find((b) => b.id === g.board);
    const goal = groupGoal(g, board, isHide(g) ? whereIs(g.host) : null);
    if (!goal) { hub.note = 'Hittar inte gruppen just nu: försök igen om en sekund.'; return; }
    start({ action: 'join', kind: g.kind, game: g.id, goal });
}

/** A press on a card: "Spela nu", "Hitta en grupp" or "Ny grupp". */
function press(kind: GameKind, what: 'play' | 'find' | 'new') {
    const found = what === 'new' ? null : quickMatch(play.games, kind, play.myId);
    if (kind === 'kurragomma') {
        if (found) return joinGroup(found);
        if (what === 'find') { hub.note = 'Ingen lek väntar just nu. Tryck Spela nu, så väntar du på andra där du står.'; return; }
        return start({ action: 'create', kind, goal: null });
    }
    const b = nearestBoard(kind, me.position.x, me.position.z, BOARDS);
    if (!b) { hub.note = 'Det finns ingen bana i stan än.'; return; }
    if (what === 'play') return start({ action: 'play', kind, board: b.id, goal: teeGoal(b) });
    if (what === 'new') return start({ action: 'host', kind, board: b.id, goal: boardGoal(b) });
    if (found) return joinGroup(found);
    hub.note = 'Ingen grupp är öppen just nu. Tryck Spela nu: andra kan hoppa in i din runda.';
}

/** One step of the press under way, ten times a second. */
function carryOut() {
    const p = hub.pending;
    if (!p) return;
    const now = performance.now(), travelling = !!travel.target;
    if (p.jumped && !travelling && !p.there && p.goal && within(p.goal, me.position.x, me.position.z)) p.there = now;
    const g = myGame();
    if (p.sent && g && g.phase !== 'over') { hub.pending = null; hub.open = false; return; }   // in: the game takes over
    if (p.sent && play.note) { hub.note = play.note; play.note = ''; hub.pending = null; return; }
    const step = nextStep(p, now, me.position.x, me.position.z, travelling);
    if (step === 'late') { hub.note = p.sent ? 'Servern svarade inte: försök igen.' : 'Hoppet tog för lång tid: försök igen.'; hub.pending = null; }
    else if (step === 'jump') {
        if (busy()) { hub.note = 'Inga hopp under ett spel: lämna det först.'; hub.pending = null; return; }
        if (jumpWait() > 0 || !p.goal) return;
        teleport(p.goal.x, p.goal.z, p.goal.yaw, p.kind === 'kurragomma' ? 'beside' : 'spot');
        p.jumped = now;
    } else if (step === 'send') {
        play.note = '';
        sendGame(p.action, p.game, undefined, p.board);
        p.sent = now;
    }
}

/** What the press under way is doing, in words. */
function pendingText(p: Pending): string {
    if (p.sent) return p.action === 'create' ? 'Startar leken…' : p.action === 'join' ? 'Går med…' : 'Startar…';
    if (p.jumped || (p.goal && !within(p.goal, me.position.x, me.position.z))) {
        return p.kind === 'kurragomma' ? 'Hoppar till värden…' : p.action === 'play' ? 'Hoppar till första utkastet…' : p.action === 'join' ? 'Hoppar till gruppen…' : 'Hoppar till tavlan…';
    }
    return 'Ett ögonblick…';
}

/** The scene across the top: hills, the lake, pines and birches, a basket with a disc on its way, and
 *  figures (the players in the games, else made-up ones). Pure SVG and CSS: nothing to load. */
function Scene(props: { looks: CharacterLook[]; playing: number }) {
    return (
        <div class="hub-scene">
            <svg class="hub-art" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
                <defs>
                    <linearGradient id="hub-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc4e8" /><stop offset="1" stop-color="#fbe7c4" /></linearGradient>
                </defs>
                <rect width="1200" height="300" fill="url(#hub-sky)" />
                <circle cx="960" cy="70" r="34" fill="#ffe08a" />
                <g class="hub-cloud" fill="#fffaf0"><ellipse cx="200" cy="70" rx="60" ry="18" /><ellipse cx="240" cy="58" rx="40" ry="20" /></g>
                <g class="hub-cloud hub-cloud2" fill="#fffaf0"><ellipse cx="700" cy="50" rx="50" ry="14" /><ellipse cx="730" cy="40" rx="30" ry="16" /></g>
                <path d="M0 210 Q180 150 380 190 T800 175 T1200 185 V300 H0 Z" fill="#8cc47a" />
                <ellipse cx="560" cy="236" rx="190" ry="20" fill="#5aa7d6" />
                <path d="M0 250 Q260 205 520 245 T1000 230 T1200 240 V300 H0 Z" fill="#5f9f53" />
                {[60, 110, 1080, 1140, 300, 860].map((x, i) => (
                    <g transform={`translate(${x} ${i < 4 ? 200 : 186}) scale(${i < 4 ? 1 : 0.7})`}>
                        <rect x="-4" y="0" width="8" height="26" fill="#6b4a2f" />
                        <path d="M0 -70 L26 -20 L-26 -20 Z M0 -48 L32 4 L-32 4 Z" fill="#2f6b3f" />
                    </g>
                ))}
                {[180, 420, 980].map((x) => (
                    <g transform={`translate(${x} 204)`}>
                        <rect x="-3" y="-6" width="6" height="30" fill="#efe9dc" />
                        <circle cx="0" cy="-22" r="24" fill="#4d9a4a" />
                    </g>
                ))}
                {/* the basket: pole, the yellow band, chains, the tray */}
                <g transform="translate(900 168)">
                    <rect x="-3" y="0" width="6" height="74" fill="#c9ccd2" />
                    <rect x="-22" y="-2" width="44" height="7" rx="3" fill="#F2C14E" />
                    {[-16, -8, 0, 8, 16].map((x) => <path d={`M${x} 5 Q${x / 2} 22 0 30`} stroke="#9aa0a8" stroke-width="2" fill="none" />)}
                    <path d="M-24 30 L24 30 L18 44 L-18 44 Z" fill="#9aa0a8" />
                </g>
                <path id="hub-arc" d="M330 220 Q620 40 892 196" fill="none" stroke="#fffaf0" stroke-width="3" stroke-dasharray="2 12" stroke-linecap="round" opacity="0.8" />
                <g class="hub-disc">
                    <ellipse rx="13" ry="5" fill="#e8463a" stroke="#fff" stroke-width="1.5" />
                </g>
            </svg>
            <div class="hub-folk">{props.looks.map((l, i) => <span class={`hub-fig hub-fig${i % 3}`}><Figure look={l} size={TOUCH ? 52 : 64} /></span>)}</div>
            <div class="hub-title"><h1>Spel</h1><span>{props.playing ? `${props.playing} spelar just nu` : 'Starta direkt, ensam eller med andra'}</span></div>
        </div>
    );
}

/** A game's little picture on its card. */
function Icon(props: { kind: GameKind }) {
    return props.kind === 'discgolf' ? (
        <svg class="hub-icon" viewBox="0 0 60 60" aria-hidden="true">
            <circle cx="30" cy="30" r="29" fill="#F2C14E" />
            <rect x="28" y="16" width="4" height="34" fill="#2E3A5C" />
            <rect x="17" y="15" width="26" height="5" rx="2" fill="#2E3A5C" />
            <path d="M19 20 Q25 30 30 33 M41 20 Q35 30 30 33 M24 20 L30 33 M36 20 L30 33" stroke="#2E3A5C" stroke-width="1.6" fill="none" />
            <path d="M16 33 L44 33 L40 41 L20 41 Z" fill="#2E3A5C" />
        </svg>
    ) : (
        <svg class="hub-icon" viewBox="0 0 60 60" aria-hidden="true">
            <circle cx="30" cy="30" r="29" fill="#5bbf6a" />
            <rect x="27" y="34" width="6" height="16" fill="#6b4a2f" />
            <circle cx="30" cy="25" r="15" fill="#2f6b3f" />
            <circle cx="44" cy="40" r="6" fill="#f3c9a5" />
            <circle cx="42" cy="39" r="1" fill="#2a2320" /><circle cx="46" cy="39" r="1" fill="#2a2320" />
        </svg>
    );
}

function GameCard(props: { game: HubGame }) {
    const k = props.game.kind, groups = groupsOf(play.games, k), n = playersIn(play.games, k);
    const busyNow = !!hub.pending;
    return (
        <section class={`hub-card${hub.focus === k ? ' hub-focus' : ''}`} data-kind={k}>
            <div class="hub-card-head">
                <Icon kind={k} />
                <div class="hub-card-name"><h2>{props.game.title}</h2><span class={n ? 'hub-live' : 'hub-quiet'}>{n ? `● ${n} spelar` : 'Ingen spelar just nu'}</span></div>
            </div>
            <p class="hub-blurb">{props.game.blurb}</p>
            <p class="hub-how">{props.game.how}</p>
            <div class="hub-actions">
                <button class="hub-btn hub-play" disabled={busyNow} onClick={() => press(k, 'play')}>▶ Spela nu</button>
                <button class="hub-btn" disabled={busyNow} onClick={() => press(k, 'find')}>Hitta en grupp</button>
                <button class="hub-btn hub-ghost" disabled={busyNow} onClick={() => press(k, 'new')}>Ny grupp</button>
            </div>
            <div class="hub-groups">
                <div class="hub-groups-head">{groups.length ? `Grupper (${groups.length})` : 'Inga grupper än'}</div>
                {groups.slice(0, 5).map((g) => (
                    <div class={`hub-group${g.players.includes(play.myId) ? ' hub-mine' : ''}`}>
                        <span class="hub-group-figs">{g.players.slice(0, 4).map((id) => <span class="hub-mini"><Figure look={lookFor(id, nameFor(id, g))} size={30} /></span>)}</span>
                        <span class="hub-group-text"><b>{g.host === play.myId ? 'Din grupp' : `${g.hostName || '…'}s grupp`}</b><small>{groupLine(g, props.game.most)}</small></span>
                        {!g.players.includes(play.myId) && <button class="hub-btn hub-small" disabled={busyNow || g.seats <= 0} onClick={() => joinGroup(g)}>{joinWord(g)}</button>}
                    </div>
                ))}
            </div>
        </section>
    );
}

/** The game I am in, at the top: to its lobby or score card, or out. */
function Mine(props: { g: GameInfo }) {
    const g = props.g, info = HUB_GAMES.find((h) => h.kind === g.kind);
    return (
        <div class="hub-mine-bar">
            <span>Du är med i <b>{info?.title ?? 'ett spel'}</b> · {groupLine(g, info?.most ?? 4)}</span>
            <button class="hub-btn hub-small" onClick={() => { closeHub(); openPanel('lekar'); }}>{g.phase === 'lobby' ? 'Till lobbyn' : 'Visa'}</button>
            <button class="hub-btn hub-small hub-ghost" onClick={() => sendGame('leave')}>Lämna</button>
        </div>
    );
}

/** Made-up townsfolk for the scene when few play. */
const EXTRAS = ['Alva', 'Hugo', 'Elsa', 'Nils', 'Maja', 'Ture'];

export const Hub = component((ctx) => {
    const ui = ctx.signal({ tick: 0 });
    let roster0 = false, padIdx = -1;
    const padWas: boolean[] = [];
    const buttons = () => Array.from(document.querySelectorAll<HTMLButtonElement>('.hub button:not(:disabled)'));
    /** Move the gamepad's focus `k` buttons on; the first move (or A with nothing focused) lands on
     *  the front card's Spela nu. */
    const focusPad = (k: number) => {
        const list = buttons();
        if (!list.length) return;
        if (padIdx < 0 || padIdx >= list.length) padIdx = Math.max(0, list.findIndex((b) => b.matches('.hub-focus .hub-play')));
        else padIdx = (padIdx + k + list.length) % list.length;
        list.forEach((b, i) => b.classList.toggle('pad-focus', i === padIdx));
        list[padIdx]!.focus({ preventScroll: false });
        list[padIdx]!.scrollIntoView({ block: 'nearest' });
    };
    const onKey = (e: KeyboardEvent) => {
        if (!gameKey(e)) return;
        if (e.code === 'Escape' && hub.open) { e.preventDefault(); closeHub(); }
        if (!hub.open) return;
        const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
        if (i >= 0 && HUB_GAMES[i]) { hub.focus = HUB_GAMES[i]!.kind; document.querySelector<HTMLButtonElement>(`.hub-card[data-kind="${hub.focus}"] .hub-play`)?.focus(); }
    };
    window.addEventListener('keydown', onKey, true);
    const timer = window.setInterval(() => {
        ui.tick++;
        // the roster while the hub is open: where far players are, and their figures
        if (hub.open !== roster0) {
            roster0 = hub.open;
            if (hub.open) sendMessage({ type: 'map', open: true });
            else if (!mapState.open) sendMessage({ type: 'map', open: false });
            padIdx = -1;
        }
        carryOut();
        // the gamepad: Start opens and closes; in the hub the d-pad moves, A presses, B closes
        const pad = navigator.getGamepads?.()[0];
        if (!pad) return;
        const pressed = (b: number) => { const now = !!pad.buttons[b]?.pressed, was = !!padWas[b]; padWas[b] = now; return now && !was; };
        if (pressed(9)) toggleHub();
        const up = pressed(12) || pressed(14), down = pressed(13) || pressed(15), a = pressed(0), b = pressed(1);
        if (!hub.open) return;
        if (up) focusPad(-1);
        if (down) focusPad(1);
        if (a) { if (padIdx < 0) focusPad(0); else buttons()[padIdx]?.click(); }
        if (b) closeHub();
    }, 100);
    ctx.onUnmounted(() => { window.removeEventListener('keydown', onKey, true); clearInterval(timer); });

    return () => {
        void ui.tick;
        if (!hub.open) return null;
        const mine = myGame(), playingNow = play.games.reduce((n, g) => n + (g.phase !== 'over' ? g.players.length : 0), 0);
        const ids = play.games.filter((g) => g.phase !== 'over').flatMap((g) => g.players).slice(0, 6);
        const looks = ids.map((id) => lookFor(id, '')).concat(EXTRAS.slice(0, Math.max(0, 4 - ids.length)).map((n) => lookFromSeed(n)));
        const order = [...HUB_GAMES].sort((a, b) => (a.kind === hub.focus ? -1 : b.kind === hub.focus ? 1 : 0));
        return (
            <div class="hub" role="dialog" aria-label="Spel" onClick={(e: MouseEvent) => e.stopPropagation()}>
                <button class="hub-x" title="Stäng (Esc)" aria-label="Stäng" onClick={closeHub}>✕</button>
                <div class="hub-scroll">
                    <Scene looks={looks} playing={playingNow} />
                    <div class="hub-body">
                        {mine && mine.phase !== 'over' && <Mine g={mine} />}
                        {hub.pending && (
                            <div class="hub-pending"><span class="hub-spin" />{pendingText(hub.pending)}<button class="hub-btn hub-small hub-ghost" onClick={() => { hub.pending = null; }}>Avbryt</button></div>
                        )}
                        {hub.note && <div class="hub-note">{hub.note}</div>}
                        <div class="hub-cards">{order.map((g) => <GameCard game={g} />)}</div>
                        <p class="hub-foot">
                            {TOUCH ? 'Tavlorna i stan fungerar också: gå fram till en.' : 'L öppnar och stänger · 1–2 väljer spel · Esc stänger · tavlorna i stan fungerar också'}
                            {' · '}Efter ett spel:{' '}
                            <button class={`hub-link${hub.after === 'hub' ? ' on' : ''}`} onClick={() => setAfter('hub')}>tillbaka hit</button>{' / '}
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
let autoAt = 0;
export function afterShown(): boolean {
    const g = myGame();
    return !!g && g.phase === 'over' && !dismissed.has(g.id) && !hub.open;
}
export function lateShown(): boolean {
    const g = myGame(), c = myCard();
    return !!g && !isHide(g) && g.phase === 'playing' && !!c && !c.players.some((p) => p.id === play.myId);
}

export const AfterGame = component((ctx) => {
    const ui = ctx.signal({ tick: 0 });
    let seen = -1;
    const timer = window.setInterval(() => {
        ui.tick++;
        const g = myGame();
        // the round is over: with "back to Spel" chosen, the hub opens once the result has shown
        if (g && g.phase === 'over' && g.id !== seen) { seen = g.id; autoAt = performance.now() + 6000; }
        if (autoAt && performance.now() > autoAt) {
            autoAt = 0;
            if (hub.after === 'hub' && g && g.phase === 'over' && !dismissed.has(g.id)) { dismissed.add(g.id); openHub(g.kind); }
        }
    }, 500);
    ctx.onUnmounted(() => clearInterval(timer));
    return () => {
        void ui.tick;
        const g = myGame();
        if (lateShown()) return <div class="lk-join hub-after"><span>Du är med från nästa hål · titta på så länge</span></div>;
        if (!g || !afterShown()) return null;
        const pick = (a: 'hub' | 'town') => { setAfter(a); dismissed.add(g.id); autoAt = 0; if (a === 'hub') openHub(g.kind); };
        return (
            <div class="lk-join hub-after">
                <span>{g.kind === 'discgolf' ? 'Rundan är slut' : 'Leken är slut'}</span>
                <button class={`lk-btn${hub.after === 'hub' ? '' : ' lk-ghost'}`} onClick={() => pick('hub')}>Till Spel</button>
                <button class={`lk-btn${hub.after === 'town' ? '' : ' lk-ghost'}`} onClick={() => pick('town')}>Stanna här</button>
            </div>
        );
    };
});
