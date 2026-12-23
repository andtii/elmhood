// Shuffleboard's own lobby (games/GameLobby.tsx draws the screen): the long table with its pucks
// at the far end, the rules in a few lines, the words of its buttons. Our own drawing (SVG).
import { boardMax, SHUF_TO, type Board, type CharacterLook } from '@elmhood/protocol';
import { named, padLine, SHUFFLE } from '../input/games.ts';
import { hands } from '../input/playing.ts';
import { TOUCH } from '../device.ts';
import { Figure } from '../games/figure.tsx';
import { boardSpec } from '../games/lobbyRules.ts';
import { registerLobby } from '../games/lobbyScreen.ts';

function Art(props: { looks: CharacterLook[] }) {
    return (
        <>
            <svg class="gl-art" viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <rect width="400" height="150" fill="#11152b" />
                <circle cx="200" cy="68" r="52" fill="#ff9560" />
                {[-1, 1].map(s => <g>{Array.from({ length: 10 }, (_, i) => <rect x={200 + s * (68 + i * 14)} y={24 + (i * 43 % 39)} rx="5" width="9" height="74" fill={i % 3 ? "#1b8caa" : "#ff9e59"} />)}</g>)}
                <text class="gl-sign" x="200" y="58" text-anchor="middle" fill="#302043" font-size="15" font-weight="900">TWO GUYS</text>
                <polygon points="20,140 380,140 300,70 100,70" fill="#353057" />
                <polygon points="40,134 360,134 292,76 108,76" fill="#0d0d0f" />
                <polygon points="60,130 340,130 284,80 116,80" fill="#ffc573" />
                {[84, 90, 104].map((y) => <line x1={116 + (y - 80) * 1.12} y1={y} x2={284 - (y - 80) * 1.12} y2={y} stroke="#7a1c1c" stroke-width="1.5" />)}
                <ellipse cx="190" cy="86" rx="9" ry="3.5" fill="#ff5349" stroke="#bbb" stroke-width="1" />
                <ellipse cx="214" cy="92" rx="9" ry="3.5" fill="#22ece4" stroke="#bbb" stroke-width="1" />
                <ellipse cx="200" cy="124" rx="16" ry="5" fill="#22ece4" stroke="#ccc" stroke-width="1.5" />
                <path d="M200 118 L 204 96" stroke="#fff" stroke-width="1" stroke-dasharray="3 4" opacity="0.8" />
            </svg>
            <div class="gl-folk gl-folk-l" style={{ left: '6%', bottom: '4%' }}>{props.looks.map((l) => <span class="gl-fig"><Figure look={l} size={TOUCH ? 50 : 64} /></span>)}</div>
        </>
    );
}

function Info(props: { board: Board | null }) {
    const b = props.board;
    if (!b) return <p class="gl-muted">Det finns inget shuffleboard i stan än.</p>;
    return (
        <>
            <h3 class="gl-h" style={{ marginTop: 0 }}>{b.name}</h3>
            <div class="dgl-facts">
                <span class="dgl-fact"><b>4</b><small>puckar var</small></span>
                <span class="dgl-fact"><b>{SHUF_TO}</b><small>poäng vinner</small></span>
                <span class="dgl-fact"><b>{boardMax('shuffleboard')}</b><small>spelare, två lag</small></span>
            </div>
            <p class="gl-muted">Flytta pucken och sikta längs bordet. Dra ner mätaren eller håll mellanslag. Släpp vid guldet för att nå poängzonerna längst bort. När alla åtta ligger still får bara den med pucken längst fram poäng: för varje egen puck längre fram än motståndarens bästa, 1, 2 eller 3 efter zonen den ligger helt inom, 4 om den hänger över kanten. Puckar före foullinjen tas bort. Knuffa ner de andras!</p>
            <p class="gl-muted">Träna eller välj en motståndare vid bordet. {hands() === 'pad' ? `${named(SHUFFLE.level)} väljer nivå · ${padLine(SHUFFLE)}.` : 'Välj nivå med 0–4 eller Y på handkontrollen. Med handkontroll flyttar du med styrkorset, siktar med vänster spak och släpper höger avtryckare för att skjuta.'}</p>
        </>
    );
}

registerLobby({
    kind: 'shuffleboard',
    title: 'Shuffleboard',
    tagline: 'Two Guys · Häng över kanten för fyra poäng',
    theme: { bg: '#11152b', panel: '#353057', accent: '#ffc573', accentInk: '#11152b', accentEdge: '#c47551', ink: '#F6EFE4' },
    Art,
    Info,
    spec: (b) => (b ? boardSpec(b) : { icon: '🥌', title: 'Shuffleboard', sub: '', max: boardMax('shuffleboard'), min: 1, open: 'Spela', openKey: false, hostEnds: false, alone: '', about: '' }),
    words: { solo: 'Spela ensam nu', host: 'Nytt parti', quick: 'Gå med', session: 'parti', none: 'Ingen spelar just nu: starta ett parti' },
    most: boardMax('shuffleboard'),
});
