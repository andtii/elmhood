// Basket's own lobby (games/GameLobby.tsx draws the screen): a hoop over a painted court, the games
// in a few lines, the words of its buttons. Our own drawing (SVG).
import { boardMax, BK_ROUND_N, BK_SHOTS, BK_TO, type Board, type CharacterLook } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { Figure } from '../games/figure.tsx';
import { boardSpec } from '../games/lobbyRules.ts';
import { registerLobby } from '../games/lobbyScreen.ts';

function Art(props: { looks: CharacterLook[] }) {
    return (
        <>
            <svg class="gl-art" viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <rect width="400" height="150" fill="#1b110a" />
                <polygon points="0,150 400,150 330,92 70,92" fill="#d9a66a" />
                <polygon points="160,150 240,150 228,104 172,104" fill="#c2471f" opacity="0.85" />
                <path d="M 92 150 Q 200 70 308 150" fill="none" stroke="#fff" stroke-width="2" />
                <rect x="186" y="24" width="4" height="70" fill="#1d3f7a" />
                <rect x="164" y="18" width="72" height="44" rx="2" fill="#dff3ff55" stroke="#fff" stroke-width="2" />
                <rect x="188" y="36" width="24" height="18" fill="none" stroke="#fff" stroke-width="1.5" />
                <ellipse cx="200" cy="58" rx="13" ry="3.5" fill="none" stroke="#ff5a14" stroke-width="2.5" />
                <path d="M188 59 L 194 76 M 200 61 L 200 78 M 212 59 L 206 76 M 191 66 L 209 66" stroke="#f4f4f0" stroke-width="1" />
                <path d="M 120 120 Q 160 20 196 52" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 5" opacity="0.8" />
                <circle cx="120" cy="120" r="9" fill="#e8701f" stroke="#1b1210" stroke-width="1.2" />
            </svg>
            <div class="gl-folk" style={{ left: '6%', bottom: '4%' }}>{props.looks.map((l) => <span class="gl-fig"><Figure look={l} size={TOUCH ? 50 : 64} /></span>)}</div>
        </>
    );
}

function Info(props: { board: Board | null }) {
    const b = props.board;
    if (!b) return <p class="gl-muted">Det finns ingen basketkorg i stan än.</p>;
    return (
        <>
            <h3 class="gl-h" style={{ marginTop: 0 }}>{b.name}</h3>
            <div class="dgl-facts">
                <span class="dgl-fact"><b>1–{boardMax('basket')}</b><small>spelare</small></span>
                <span class="dgl-fact"><b>4</b><small>spel</small></span>
                <span class="dgl-fact"><b>2 mot 2</b><small>i lag</small></span>
            </div>
            <p class="gl-muted">Dra bakåt och släpp, som en slangbella, eller håll Space. Släpp i det gröna så blir kastet perfekt. Välj var du kastar från: inne vid korgen ger 2 poäng, bakom linjen 3.</p>
            <p class="gl-muted"><b>Poängjakt</b>: {BK_SHOTS} skott var. <b>Runt världen</b>: sätt korgen från {BK_ROUND_N} platser i tur och ordning. <b>HÄST</b>: sätter någon en korg måste nästa sätta samma, annars en bokstav. <b>Lag 2 mot 2</b>: först till {BK_TO}. Ensam kan du träna eller spela mot datorn.</p>
        </>
    );
}

registerLobby({
    kind: 'basket',
    title: 'Basket',
    tagline: 'Korgar i sporthallen, ensam eller i lag',
    theme: { bg: '#1b110a', panel: '#3a1d0e', accent: '#ff8a2b', accentInk: '#1b110a', accentEdge: '#c25f12', ink: '#F6EFE4' },
    Art,
    Info,
    spec: (b) => (b ? boardSpec(b) : { icon: '🏀', title: 'Basket', sub: '', max: boardMax('basket'), min: 1, open: 'Spela', openKey: false, hostEnds: false, alone: '', about: '' }),
    words: { solo: 'Spela ensam nu', host: 'Nytt spel', quick: 'Gå med', session: 'spel', none: 'Ingen spelar just nu: starta ett spel' },
    most: boardMax('basket'),
});
