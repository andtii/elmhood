// Pool's own lobby (games/GameLobby.tsx draws the screen): a table under its three lamps with a
// rack and a cue, the rules of eight-ball in a few lines, the words of its buttons. Our own drawing (SVG).
import { boardMax, type Board, type CharacterLook } from '@elmhood/protocol';
import { padLine, POOL } from '../input/games.ts';
import { hands } from '../input/playing.ts';
import { TOUCH } from '../device.ts';
import { Figure } from '../games/figure.tsx';
import { boardSpec } from '../games/lobbyRules.ts';
import { registerLobby } from '../games/lobbyScreen.ts';

const RACK = ['#f2c418', '#1a4fb4', '#d4231f', '#5a2a86', '#111111', '#f07a1a', '#1d7a3a', '#7a1f22', '#f2c418', '#1a4fb4', '#d4231f', '#5a2a86', '#f07a1a', '#1d7a3a', '#7a1f22'];

function Art(props: { looks: CharacterLook[] }) {
    const balls: { x: number; y: number; c: string; s: boolean }[] = [];
    let i = 0;
    for (let row = 0; row < 5; row++) for (let k = 0; k <= row; k++) { balls.push({ x: 270 + row * 9.5, y: 104 + (k - row / 2) * 11, c: RACK[i]!, s: i % 2 === 1 && i !== 4 }); i++; }
    return (
        <>
            <svg class="gl-art" viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <defs>
                    <linearGradient id="pl-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1713" /><stop offset="1" stop-color="#2d231b" /></linearGradient>
                    <radialGradient id="pl-glow" cx="0.5" cy="0" r="0.9"><stop offset="0" stop-color="#fff2c8" stop-opacity="0.5" /><stop offset="1" stop-color="#fff2c8" stop-opacity="0" /></radialGradient>
                </defs>
                <rect width="400" height="150" fill="url(#pl-wall)" />
                {Array.from({ length: 26 }, (_, n) => <rect x={n * 16} y="0" width="14" height="150" fill="#60371f" opacity=".34" />)}
                <path d="M0 75H400" stroke="#bc9056" />
                {[140, 200, 260].map((x) => (
                    <g>
                        <line x1={x} y1="0" x2={x} y2="30" stroke="#b8913f" stroke-width="1.5" />
                        <path d={`M${x - 20} 50 L${x - 7} 30 L${x + 7} 30 L${x + 20} 50 Z`} fill="#1f5a3a" />
                        <ellipse cx={x} cy="50" rx="20" ry="3" fill="#fff4d6" />
                        <ellipse cx={x} cy="60" rx="70" ry="60" fill="url(#pl-glow)" />
                    </g>
                ))}
                <polygon points="60,140 340,140 316,84 84,84" fill="#643823" stroke="#deae65" />
                <defs><radialGradient id="pl-ball" cx=".35" cy=".25" r=".75"><stop stop-color="#fff" /><stop offset=".25" stop-color="#fff" stop-opacity=".1" /><stop offset="1" stop-opacity=".6" /></radialGradient></defs>
                <polygon points="74,134 326,134 306,90 94,90" fill="#16786a" />
                {balls.map((b) => <g><circle cx={b.x} cy={b.y} r="5" fill={b.s ? '#f8f6ee' : b.c} />{b.s && <rect x={b.x - 5} y={b.y - 2.2} width="10" height="4.4" fill={b.c} />}<circle cx={b.x} cy={b.y} r="5" fill="url(#pl-ball)" /></g>)}
                <circle cx="150" cy="112" r="5" fill="#f8f6ee" />
                <line x1="40" y1="128" x2="142" y2="113" stroke="#d9b98a" stroke-width="3" stroke-linecap="round" />
                <line x1="150" y1="112" x2="258" y2="104" stroke="#ffffff" stroke-width="1" stroke-dasharray="3 4" opacity="0.8" />
            </svg>
            <div class="gl-folk gl-folk-l" style={{ left: '6%', bottom: '4%' }}>{props.looks.map((l) => <span class="gl-fig"><Figure look={l} size={TOUCH ? 50 : 64} /></span>)}</div>
        </>
    );
}

function Info(props: { board: Board | null }) {
    const b = props.board;
    if (!b) return <p class="gl-muted">Det finns inget biljardbord i stan än.</p>;
    return (
        <>
            <h3 class="gl-h" style={{ marginTop: 0 }}>{b.name}</h3>
            <div class="dgl-facts">
                <span class="dgl-fact"><b>7</b><small>fot</small></span>
                <span class="dgl-fact"><b>15</b><small>bollar</small></span>
                <span class="dgl-fact"><b>{boardMax('pool')}</b><small>spelare som mest</small></span>
            </div>
            <p>Tryck för att sikta. Dra ner kraften och släpp. Byt till bakom kön för att se vinkeln.</p>
            {hands() === 'pad' ? <p class="gl-muted">{padLine(POOL)}.</p> : !TOUCH && <p class="gl-muted">A/D siktar · Skift finjusterar · V byter vy · Alt + pilar flyttar fri vit · håll mellanslag och släpp. Handkontroll: vänster spak siktar, höger ger effekt, styrkorset flyttar fri vit, Y byter vy, RT stöter.</p>}
            <p class="gl-muted">Åttaboll. Efter avslaget får den som först sätter en boll de hela (1–7) eller de halva (9–15). Träffa en egen boll först och sätt den, eller få en boll till vallen. Sätter du en egen fortsätter du. Foul – vit i hål, fel boll först, ingen boll till vallen – ger den andra fri vit. Svarta sist vinner; svarta för tidigt förlorar.</p>
            <p class="gl-muted">Ensam: träna, eller spela mot datorn (fyra nivåer). Står någon ensam vid bordet kan en till sätta sig, så blir det en ny frame mellan er två.</p>
        </>
    );
}

registerLobby({
    kind: 'pool',
    title: 'Biljard',
    tagline: 'Åttaboll · Älmhult',
    theme: { bg: '#0a2328', panel: '#103937', accent: '#efc17b', accentInk: '#0a2328', accentEdge: '#b8913f', ink: '#F6EFE4' },
    Art,
    Info,
    spec: (b) => (b ? boardSpec(b) : { icon: '🎱', title: 'Biljard', sub: '', max: boardMax('pool'), min: 1, open: 'Spela', openKey: false, hostEnds: false, alone: '', about: '' }),
    words: { solo: 'Spela ensam nu', host: 'Ny frame', quick: 'Sätt dig', session: 'frame', none: 'Ingen spelar just nu: starta en frame' },
    most: boardMax('pool'),
});
