// Badminton's own lobby (games/GameLobby.tsx draws the screen): a court in a hall with the net and a
// shuttle on its way over; the rules in short; the words of its buttons. Our own drawing (SVG).
import { boardMax, type Board, type CharacterLook } from '@elmhood/protocol';
import { BADMINTON, padLine } from '../input/games.ts';
import { hands } from '../input/playing.ts';
import { TOUCH } from '../device.ts';
import { Figure } from '../games/figure.tsx';
import { boardSpec } from '../games/lobbyRules.ts';
import { registerLobby } from '../games/lobbyScreen.ts';
import { badminton as B } from '@elmhood/sports'; const { POINTS } = B;

function Art(props: { looks: CharacterLook[] }) {
    return (
        <>
            <svg class="gl-art" viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <rect width="400" height="150" fill="#f5a66c" />
                <rect y="96" width="400" height="54" fill="#c99556" />
                <circle cx="281" cy="48" r="30" fill="#ffe4a4"/>
                {Array.from({ length: 28 }, (_, i) => <path d="M-21 0L0 -73L21 0Z" fill={i%2 ? '#275859' : '#103943'} transform={`translate(${i * 15} 96) scale(1 ${.7 + .32 * Math.cos(i * 3.2)})`} />)}
                <polygon points="60,146 340,146 300,100 100,100" fill="#096065" stroke="#f4f4ef" stroke-width="2.5" stroke-linejoin="round" />
                <line x1="200" y1="100" x2="200" y2="146" stroke="#f4f4ef" stroke-width="1.5" />
                <rect x="196" y="82" width="8" height="40" fill="#1d222866" stroke="#f4f4ef" stroke-width="1.5" />
                <path d="M150 128 Q 210 40 268 110" fill="none" stroke="#fff3c8" stroke-width="2" stroke-dasharray="3 5" opacity="0.7" />
                <g transform="translate(268 110) rotate(35)"><path d="M-6 0 L6 0 L3 -12 L-3 -12 Z" fill="#ffffff" stroke="#555" stroke-width="1" /><circle cx="0" cy="1" r="3" fill="#f1e7d0" /></g>
            </svg>
            <div class="gl-folk gl-folk-l" style={{ left: '8%', bottom: '4%' }}>{props.looks.map((l) => <span class="gl-fig"><Figure look={l} size={TOUCH ? 50 : 64} /></span>)}</div>
        </>
    );
}

function Info(props: { board: Board | null }) {
    const b = props.board;
    if (!b || !b.court) return <p class="gl-muted">Det finns ingen badmintonhall i stan än.</p>;
    return (
        <>
            <h3 class="gl-h" style={{ marginTop: 0 }}>{b.name}</h3>
            <div class="dgl-facts">
                <span class="dgl-fact"><b>1</b><small>mot 1</small></span>
                <span class="dgl-fact"><b>{POINTS}</b><small>poäng</small></span>
                <span class="dgl-fact"><b>3</b><small>slag</small></span>
            </div>
            <p class="gl-muted">Spring till guldringen. Racketen slår själv en hög boll. Styr åt sidan vid träffen för att välja hörn. Tillbaka till mitten!</p>
            <p class="gl-muted">{hands() === 'pad' ? `${padLine(BADMINTON)}.` : TOUCH ? 'Styr med spaken. Håll Smash för en hög träff eller Kort för en stoppboll.' : 'Spring med pilar, WASD eller spak. Smash på hög boll med mellanslag eller A. Stoppboll med E eller X. Dra med vänster eller höger musknapp för samma slag.'}</p>
        </>
    );
}

registerLobby({
    kind: 'badminton',
    title: 'Badminton',
    tagline: `Spring till ringen, först till ${POINTS}`,
    theme: { bg: '#092c31', panel: '#13454a', accent: '#ffc667', accentInk: '#092c31', accentEdge: '#c9a93f', ink: '#F6EFE4' },
    Art,
    Info,
    spec: (b) => (b ? { ...boardSpec(b), sub: `Först till ${POINTS} · ${boardMax('badminton')} spelare som mest` } : { icon: '🏸', title: 'Badminton', sub: '', max: boardMax('badminton'), min: 1, open: 'Spela', openKey: false, hostEnds: false, alone: '', about: '' }),
    words: { solo: 'Spela mot datorn', host: 'Ny match', quick: 'Hoppa in', session: 'match', none: 'Ingen spelar just nu: starta en match' },
    most: boardMax('badminton'),
});
