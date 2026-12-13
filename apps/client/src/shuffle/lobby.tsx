// Shuffleboard's own lobby (games/GameLobby.tsx draws the screen): the long table with its pucks
// at the far end, the rules in a few lines, the words of its buttons. Our own drawing (SVG).
import { boardMax, SHUF_TO, type Board, type CharacterLook } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { Figure } from '../games/figure.tsx';
import { boardSpec } from '../games/lobbyRules.ts';
import { registerLobby } from '../games/lobbyScreen.ts';

function Art(props: { looks: CharacterLook[] }) {
    return (
        <>
            <svg class="gl-art" viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <rect width="400" height="150" fill="#22170f" />
                <polygon points="20,140 380,140 300,70 100,70" fill="#3b2416" />
                <polygon points="40,134 360,134 292,76 108,76" fill="#0d0d0f" />
                <polygon points="60,130 340,130 284,80 116,80" fill="#e3d7bd" />
                {[84, 90, 104].map((y) => <line x1={116 + (y - 80) * 1.12} y1={y} x2={284 - (y - 80) * 1.12} y2={y} stroke="#7a1c1c" stroke-width="1.5" />)}
                <ellipse cx="190" cy="86" rx="9" ry="3.5" fill="#b3202a" stroke="#bbb" stroke-width="1" />
                <ellipse cx="214" cy="92" rx="9" ry="3.5" fill="#1b1b1e" stroke="#bbb" stroke-width="1" />
                <ellipse cx="200" cy="124" rx="16" ry="5" fill="#1b1b1e" stroke="#ccc" stroke-width="1.5" />
                <path d="M200 118 L 204 96" stroke="#fff" stroke-width="1" stroke-dasharray="3 4" opacity="0.8" />
            </svg>
            <div class="gl-folk" style={{ left: '6%', bottom: '4%' }}>{props.looks.map((l) => <span class="gl-fig"><Figure look={l} size={TOUCH ? 50 : 64} /></span>)}</div>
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
            <p class="gl-muted">Skjut puckarna längs bordet, i tur och ordning, fyra var. När alla åtta ligger still får bara den med pucken längst fram poäng: för varje egen puck längre fram än motståndarens bästa, 1, 2 eller 3 efter zonen den ligger helt inom, 4 om den hänger över kanten. Puckar före foullinjen tas bort. Knuffa ner de andras!</p>
            <p class="gl-muted">Ensam: träna, eller spela mot datorn. Två mot två går också; den som kommer sätter sig från nästa omgång.</p>
        </>
    );
}

registerLobby({
    kind: 'shuffleboard',
    title: 'Shuffleboard',
    tagline: 'Puckar längs pubbordet, till 15',
    theme: { bg: '#22170f', panel: '#3b2416', accent: '#e3d7bd', accentInk: '#22170f', accentEdge: '#b9a98a', ink: '#F6EFE4' },
    Art,
    Info,
    spec: (b) => (b ? boardSpec(b) : { icon: '🥌', title: 'Shuffleboard', sub: '', max: boardMax('shuffleboard'), min: 1, open: 'Spela', openKey: false, hostEnds: false, alone: '', about: '' }),
    words: { solo: 'Spela ensam nu', host: 'Nytt parti', quick: 'Gå med', session: 'parti', none: 'Ingen spelar just nu: starta ett parti' },
    most: boardMax('shuffleboard'),
});
