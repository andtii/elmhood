// Boule's own lobby (games/GameLobby.tsx draws the screen): the gravel court with its board edge,
// the jack and a ball in the air, the rules for kids in short, and its waiting room: every one for
// themself or two teams of two (the first who waits picks), and the teams. Our own drawing (SVG).
import { BOULE_EACH, BOULE_PLAYERS, BOULE_TEAMS, BOULE_TO, type Board, type CharacterLook, type GameInfo } from '@elmhood/protocol';
import { BOULE, padLine } from '../input/games.ts';
import { hands } from '../input/playing.ts';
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
                <defs>
                    <linearGradient id="bl-sunset" x2="0" y2="1"><stop stop-color="#633a5c"/><stop offset="1" stop-color="#ffc367"/></linearGradient>
                    <radialGradient id="bl-steel" cx=".35" cy=".2" r=".8"><stop stop-color="white"/><stop offset=".34" stop-color="#8f99a9"/><stop offset=".63" stop-color="#271f30"/><stop offset=".76" stop-color="#efac60"/><stop offset="1" stop-color="#443343"/></radialGradient>
                </defs>
                <rect width="400" height="150" fill="url(#bl-sunset)" />
                <circle cx="298" cy="55" r="27" fill="#ffe5a0"/>
                {Array.from({ length: 45 }, (_,i) => <path d="M-14 90 L0 0 L14 90Z" fill="#173533" transform={`translate(${i*10} ${24+(i*47)%39})`} />)}
                <path d="M0 89 L400 80 V150 H0Z" fill="#b46b43"/>
                {Array.from({ length: 185 }, (_,i) => <ellipse cx={(i*79)%400} cy={90+i%61} rx="2" ry=".6" fill="#f3b066"/>)}
                {[[184,78,30],[251,72,23]].map(([x,y,r])=><g transform={`translate(${x} ${y}) rotate(-24)`}><circle r={r} fill="url(#bl-steel)" /><path d={`M-${r} 0 Q0 16 ${r} 0 M-${r} -4 Q0 12 ${r} -4`} stroke="#302a37" fill="none"/></g>)}
                <circle cx="222" cy="96" r="10" fill="#ffdb37" stroke="#965116"/>
                <circle cx="219" cy="92" r="3" fill="#fff3cd"/>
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
            <p class="gl-muted">Först kastas lillen, den lilla gula kulan. Sedan turas ni om att kasta klot så nära lillen ni kan. Laget som inte har poängen kastar igen. När alla klot är kastade får den som ligger närmast en poäng för varje klot som ligger närmare än motståndarnas bästa. Först till {BOULE_TO} vinner. Ni får knuffa bort de andras klot, och lillen också!</p>
            <p class="gl-muted">{hands() === 'pad' ? `${padLine(BOULE)}.` : TOUCH
                ? 'Dra på banan för att sikta. Tryck på Kasta. Bromslobben stannar fort. Mät visar kloten på nära håll.'
                : 'Sikta med musen eller A och D. Välj rulla, halvlobb eller lobb med 1, 2 och 3, skruva med Q och E, kasta med Enter. M mäter och F siktar för skott. Handkontroll: sikta med spaken, X byter höjd, LB/RB skruvar, Y mäter, RT siktar för skott och A kastar.'} Ensam spelar du mot datorn.</p>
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
    tagline: 'Kväll på Fiskevägen · närmast lillen',
    theme: { bg: '#172a2a', panel: '#62332d', accent: '#ffc469', accentInk: '#172a2a', accentEdge: '#b98f2e', ink: '#F6EFE4' },
    Art,
    Info,
    spec: (b) => (b ? boardSpec(b) : { icon: '🟤', title: 'Boule', sub: '', max: BOULE_PLAYERS, min: 1, open: 'Spela', openKey: false, hostEnds: false, alone: '', about: '' }),
    words: { solo: 'Spela mot datorn', host: 'Nytt parti', quick: 'Gå med', session: 'parti', none: 'Ingen spelar just nu: starta ett parti' },
    Room,
    most: BOULE_PLAYERS,
});
