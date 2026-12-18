// Boule's own lobby (games/GameLobby.tsx draws the screen): the gravel court with its board edge,
// the jack and a ball in the air, the rules for kids in short, and its waiting room: every one for
// themself or two teams of two (the first who waits picks), and the teams. Our own drawing (SVG).
import { BOULE_EACH, BOULE_PLAYERS, BOULE_TEAMS, BOULE_TO, type Board, type CharacterLook, type GameInfo } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { Figure } from '../games/figure.tsx';
import { boardSpec } from '../games/lobbyRules.ts';
import { registerLobby } from '../games/lobbyScreen.ts';
import { nameFor } from '../games/flow.ts';
import { play } from '../games/state.ts';
import { sendGame } from '../net/net.ts';
import { sideOf, teams } from '../court/sides.ts';
import { SIDE_COLOUR } from './rules.ts';
import './boule.css';

function Art(props: { looks: CharacterLook[] }) {
    return (
        <>
            <svg class="gl-art" viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <rect width="400" height="150" fill="#2f4a2a" />
                <rect y="0" width="400" height="60" fill="#7fb6d8" />
                <polygon points="30,148 370,148 262,64 138,64" fill="#7a5a3a" />
                <polygon points="44,144 356,144 258,68 142,68" fill="#d9c49a" />
                {[...Array(40)].map((_, i) => <circle cx={60 + ((i * 97) % 280)} cy={72 + ((i * 53) % 70)} r="1.1" fill="#a8916a" />)}
                <circle cx="206" cy="86" r="3" fill="#f2c14e" stroke="#7a5a20" stroke-width="0.8" />
                <circle cx="190" cy="92" r="6" fill="#b8bcc4" stroke={SIDE_COLOUR[0]} stroke-width="2" />
                <circle cx="222" cy="96" r="6" fill="#b8bcc4" stroke={SIDE_COLOUR[1]} stroke-width="2" />
                <path d="M200 140 Q 210 40 214 88" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="3 5" opacity="0.85" />
                <circle cx="210" cy="56" r="7" fill="#c9ccd2" stroke={SIDE_COLOUR[0]} stroke-width="2" />
                <ellipse cx="200" cy="138" rx="22" ry="5" fill="none" stroke="#ffffff" stroke-width="2" opacity="0.8" />
            </svg>
            <div class="gl-folk gl-folk-l" style={{ left: '6%', bottom: '4%' }}>{props.looks.map((l) => <span class="gl-fig"><Figure look={l} size={TOUCH ? 50 : 64} /></span>)}</div>
        </>
    );
}

function Info(props: { board: Board | null }) {
    const b = props.board;
    if (!b || !b.table) return <p class="gl-muted">Det finns ingen boulebana i stan än.</p>;
    return (
        <>
            <h3 class="gl-h" style={{ marginTop: 0 }}>{b.name}</h3>
            <div class="dgl-facts">
                <span class="dgl-fact"><b>{BOULE_TO}</b><small>poäng vinner</small></span>
                <span class="dgl-fact"><b>1–{BOULE_PLAYERS}</b><small>spelare</small></span>
                <span class="dgl-fact"><b>2+2</b><small>lag går också</small></span>
            </div>
            <p class="gl-muted">Först kastas lillen, den lilla gula kulan. Sedan turas ni om att kasta klot så nära lillen ni kan. Den som ligger sämst kastar. När alla klot är kastade får den som ligger närmast en poäng för varje klot som ligger närmare än motståndarnas bästa. Först till {BOULE_TO} vinner. Ni får knuffa bort de andras klot, och lillen också!</p>
            <p class="gl-muted">{TOUCH
                ? 'Dra på banan för att sikta. Välj rulla, halvlobb eller lobb, och dra mätaren nedåt och släpp för att kasta.'
                : 'Sikta med musen eller A och D. Välj rulla, halvlobb eller lobb med 1, 2 och 3, skruva med Q och E, och håll mellanslag och släpp för att kasta.'} Ensam spelar du mot datorn.</p>
        </>
    );
}

const MODES = [
    { mode: BOULE_EACH, name: 'Alla mot alla', sub: 'var och en för sig' },
    { mode: BOULE_TEAMS, name: 'Lag 2+2', sub: 'två mot två' },
];

function Room(props: { g: GameInfo }) {
    const g = props.g;
    const mode = g.mode ?? BOULE_EACH;
    const host = g.players[0] === play.myId || g.host === play.myId;
    const waiting = g.phase === 'lobby';
    const n = g.players.length;
    const sides = teams(g);
    const mine = sideOf(g, play.myId);
    return (
        <div class="pg-room bl-room">
            <div class="pg-modes">
                {MODES.map((m) => (
                    <button class={mode === m.mode ? 'pg-mode on' : 'pg-mode'} disabled={!waiting || !host} onClick={() => sendGame('mode', g.id, m.mode)}>
                        {m.name}<small>{m.sub}</small>
                    </button>
                ))}
            </div>
            {waiting && !host && <p class="gl-muted">Den som väntade först väljer.</p>}
            {mode === BOULE_TEAMS && (
                <div class="tr-room">
                    {[0, 1].map((t) => (
                        <div class="tr-side">
                            <span class="tr-head"><i class="bl-dot" style={{ background: SIDE_COLOUR[t] }} /> {t === 0 ? 'Röda laget' : 'Blå laget'} · {sides[t]!.length} av 2</span>
                            <ul>{sides[t]!.map((p) => <li class={p === play.myId ? 'tr-me' : ''}>{nameFor(p, g)}</li>)}</ul>
                        </div>
                    ))}
                    {waiting && (
                        <button class="gl-btn gl-ghost gl-wide tr-swap" disabled={sides[1 - mine]!.length >= 2} onClick={() => sendGame('side', g.id, 1 - mine)}>
                            {sides[1 - mine]!.length >= 2 ? 'Andra laget är fullt' : 'Byt lag'}
                        </button>
                    )}
                    {n < 4 && <small class="gl-muted">Ett lag med en spelare kastar fler klot.</small>}
                </div>
            )}
            {mode === BOULE_EACH && <p class="gl-muted">{n >= 3 ? `${n} spelare, var och en för sig · 2 klot var` : n === 2 ? 'En mot en · 3 klot var' : 'Du mot datorn, eller vänta på fler'}</p>}
        </div>
    );
}

registerLobby({
    kind: 'boule',
    title: 'Boule',
    tagline: 'Klot på gruset, närmast lillen, till 13',
    theme: { bg: '#24341f', panel: '#3a5230', accent: '#f2c14e', accentInk: '#24341f', accentEdge: '#b98f2e', ink: '#F6EFE4' },
    Art,
    Info,
    spec: (b) => (b ? boardSpec(b) : { icon: '🟤', title: 'Boule', sub: '', max: BOULE_PLAYERS, min: 1, open: 'Spela', openKey: false, hostEnds: false, alone: '', about: '' }),
    words: { solo: 'Spela mot datorn', host: 'Nytt parti', quick: 'Gå med', session: 'parti', none: 'Ingen spelar just nu: starta ett parti' },
    Room,
    most: BOULE_PLAYERS,
});
