// Pingis's own lobby (games/GameLobby.tsx draws the screen): a park table seen from one end with a
// ball on its way over the net, the rules in short, and its waiting room: which game (singel,
// dubbel or rundpingis, the first who waits picks; the server moves to a bigger one when more come),
// and in dubbel the two sides. Our own drawing (SVG).
import { PINGIS_DUBBEL, PINGIS_RUND, PINGIS_SINGEL, pingisPlaces, type Board, type CharacterLook, type GameInfo } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { Figure } from '../games/figure.tsx';
import { boardSpec } from '../games/lobbyRules.ts';
import { registerLobby } from '../games/lobbyScreen.ts';
import { nameFor } from '../games/flow.ts';
import { play } from '../games/state.ts';
import { sendGame } from '../net/net.ts';
import { sideOf, teams } from '../court/sides.ts';
import './pingis.css';

const MODES = [
    { mode: PINGIS_SINGEL, name: 'Singel', sub: 'en mot en' },
    { mode: PINGIS_DUBBEL, name: 'Dubbel', sub: 'två mot två' },
    { mode: PINGIS_RUND, name: 'Rundpingis', sub: 'spring runt bordet' },
];

function Art(props: { looks: CharacterLook[] }) {
    return (
        <>
            <svg class="gl-art" viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <rect width="400" height="150" fill="#1f3f5e" />
                <rect y="112" width="400" height="38" fill="#3d7a46" />
                <polygon points="80,128 320,128 280,70 120,70" fill="#2d5f86" stroke="#f1f1ea" stroke-width="3" stroke-linejoin="round" />
                <line x1="200" y1="70" x2="200" y2="128" stroke="#f1f1ea" stroke-width="1.5" />
                <rect x="96" y="92" width="208" height="12" fill="#2e3236" opacity="0.85" />
                <line x1="96" y1="92" x2="304" y2="92" stroke="#3b3f44" stroke-width="3" />
                <rect x="128" y="128" width="12" height="16" fill="#8d8b84" /><rect x="260" y="128" width="12" height="16" fill="#8d8b84" />
                <path d="M150 116 Q 200 40 252 80" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="3 5" opacity="0.8" />
                <circle cx="252" cy="80" r="5" fill="#fff6e6" />
                <g transform="translate(322 58) rotate(25)"><ellipse rx="15" ry="17" fill="#c8262b" /><rect x="-3.5" y="14" width="7" height="20" rx="3" fill="#d9b77e" /></g>
            </svg>
            <div class="gl-folk gl-folk-l" style={{ left: '6%', bottom: '4%' }}>{props.looks.map((l) => <span class="gl-fig"><Figure look={l} size={TOUCH ? 50 : 64} /></span>)}</div>
        </>
    );
}

function Info(props: { board: Board | null }) {
    const b = props.board;
    if (!b || !b.table) return <p class="gl-muted">Det finns inget pingisbord i stan än.</p>;
    return (
        <>
            <h3 class="gl-h" style={{ marginTop: 0 }}>{b.name}</h3>
            <div class="dgl-facts">
                <span class="dgl-fact"><b>11</b><small>poäng</small></span>
                <span class="dgl-fact"><b>1–6</b><small>spelare</small></span>
                <span class="dgl-fact"><b>3</b><small>spel</small></span>
            </div>
            <p class="gl-muted">Singel och dubbel till 11 (vinn med två). I rundpingis springer alla runt bordet: slå bollen och spring till andra sidan. Missar du förlorar du ett liv, och de två sista spelar final. Datorn fyller ut om ni är för få.</p>
            <p class="gl-muted">{TOUCH
                ? 'Racketen slår själv när bollen kommer. Dra fingret åt sidorna för att flytta den. Skruv slår hårt och snabbt, Skär slår lågt och mjukt.'
                : 'Racketen slår själv när bollen kommer. Flytta den med musen eller A och D, och sikta med rörelsen. Mellanslag (klick) slår skruv, E (högerklick) slår skär, W och S slår långt och kort.'}</p>
        </>
    );
}

function Room(props: { g: GameInfo }) {
    const g = props.g;
    const mode = g.mode ?? PINGIS_SINGEL;
    const host = g.players[0] === play.myId || g.host === play.myId;
    const waiting = g.phase === 'lobby';
    const n = g.players.length;
    const sides = teams(g);
    const mine = sideOf(g, play.myId);
    return (
        <div class="pg-room">
            <div class="pg-modes">
                {MODES.map((m) => (
                    <button class={mode === m.mode ? 'pg-mode on' : 'pg-mode'} disabled={!waiting || !host || n > pingisPlaces(m.mode)} onClick={() => sendGame('mode', g.id, m.mode)}>
                        {m.name}<small>{m.sub}</small>
                    </button>
                ))}
            </div>
            {waiting && !host && <p class="gl-muted">Den som väntade först väljer spel.</p>}
            {mode === PINGIS_DUBBEL && (
                <div class="tr-room">
                    {[0, 1].map((t) => (
                        <div class="tr-side">
                            <span class="tr-head">{t === 0 ? 'Lag 1' : 'Lag 2'} · {sides[t]!.length} av 2</span>
                            <ul>{sides[t]!.map((p) => <li class={p === play.myId ? 'tr-me' : ''}>{nameFor(p, g)}</li>)}</ul>
                            {sides[t]!.length < 2 && <small>Datorn spelar {2 - sides[t]!.length}</small>}
                        </div>
                    ))}
                    {waiting && (
                        <button class="gl-btn gl-ghost gl-wide tr-swap" disabled={sides[1 - mine]!.length >= 2} onClick={() => sendGame('side', g.id, 1 - mine)}>
                            {sides[1 - mine]!.length >= 2 ? 'Andra laget är fullt' : 'Byt lag'}
                        </button>
                    )}
                </div>
            )}
            {mode !== PINGIS_DUBBEL && <p class="gl-muted">{mode === PINGIS_RUND ? `Upp till 6 springer runt bordet · ${Math.max(0, 6 - n)} spelas av datorn` : n >= 2 ? 'En mot en' : 'Du mot datorn, eller vänta på någon'}</p>}
        </div>
    );
}

registerLobby({
    kind: 'pingis',
    title: 'Pingis',
    tagline: 'singel, dubbel och rundpingis',
    theme: { bg: '#14283d', panel: '#1f3f5e', accent: '#ff8a3d', accentInk: '#1c2230', accentEdge: '#c4652a', ink: '#F6EFE4' },
    Art,
    Info,
    spec: (b) => (b ? { ...boardSpec(b), sub: 'singel, dubbel eller rundpingis · upp till 6' } : { icon: '🏓', title: 'Pingis', sub: '', max: 6, min: 1, open: 'Spela', openKey: false, hostEnds: false, alone: '', about: '' }),
    words: { solo: 'Spela mot datorn', host: 'Ny match', quick: 'Hoppa in', session: 'match', none: 'Ingen spelar just nu: starta en match' },
    Room,
    most: 6,
});
