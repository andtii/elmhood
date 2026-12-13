// Badminton's own lobby (games/GameLobby.tsx draws the screen): a court in a hall with the net and a
// shuttle on its way over; the rules in short; the words of its buttons. Our own drawing (SVG).
import { boardMax, type Board, type CharacterLook } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { Figure } from '../games/figure.tsx';
import { boardSpec } from '../games/lobbyRules.ts';
import { registerLobby } from '../games/lobbyScreen.ts';
import { POINTS } from './sim.ts';

function Art(props: { looks: CharacterLook[] }) {
    return (
        <>
            <svg class="gl-art" viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <rect width="400" height="150" fill="#e9e3d6" />
                <rect y="96" width="400" height="54" fill="#c99556" />
                {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect x={40 + i * 42} y="26" width="30" height="62" fill="none" stroke="#8a5a32" stroke-width="2" />)}
                <polygon points="60,146 340,146 300,100 100,100" fill="#2f7d5a" stroke="#f4f4ef" stroke-width="2.5" stroke-linejoin="round" />
                <line x1="200" y1="100" x2="200" y2="146" stroke="#f4f4ef" stroke-width="1.5" />
                <rect x="196" y="82" width="8" height="40" fill="#1d222866" stroke="#f4f4ef" stroke-width="1.5" />
                <path d="M150 128 Q 210 40 268 110" fill="none" stroke="#2f3a4a" stroke-width="2" stroke-dasharray="3 5" opacity="0.7" />
                <g transform="translate(268 110) rotate(35)"><path d="M-6 0 L6 0 L3 -12 L-3 -12 Z" fill="#ffffff" stroke="#555" stroke-width="1" /><circle cx="0" cy="1" r="3" fill="#f1e7d0" /></g>
                <rect x="0" y="0" width="400" height="20" fill="#2a3346" />
                <text x="200" y="15" text-anchor="middle" font-family="Fredoka, Nunito, sans-serif" font-size="13" fill="#ffe27a">Singel · först till {POINTS}</text>
            </svg>
            <div class="gl-folk" style={{ left: '8%', bottom: '4%' }}>{props.looks.map((l) => <span class="gl-fig"><Figure look={l} size={TOUCH ? 50 : 64} /></span>)}</div>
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
                <span class="dgl-fact"><b>inne</b><small>i hallen</small></span>
            </div>
            <p class="gl-muted">Singel inne i idrottshallen: spela ensam mot datorn, eller två mot varandra. Först till {POINTS}, två poäng före (högst 15). Den som vann bollen servar, från höger ruta när ens poäng är jämna.</p>
            <p class="gl-muted">{TOUCH ? 'Styr med spaken. Hårt: clear eller smash (när bollen är högt). Mjukt: stoppboll eller nätboll. Spaken åt sidan när du slår väljer håll.' : 'WASD springer. Mellanslag slår hårt (clear, smash när bollen är högt), E slår mjukt (stoppboll, nätboll). Håll en riktning när du slår för att välja håll.'}</p>
        </>
    );
}

registerLobby({
    kind: 'badminton',
    title: 'Badminton',
    tagline: 'Singel inomhus, först till 11',
    theme: { bg: '#20283a', panel: '#2a3346', accent: '#ffe27a', accentInk: '#20283a', accentEdge: '#c9a93f', ink: '#F6EFE4' },
    Art,
    Info,
    spec: (b) => (b ? { ...boardSpec(b), sub: `Singel · ${boardMax('badminton')} spelare som mest` } : { icon: '🏸', title: 'Badminton', sub: '', max: boardMax('badminton'), min: 1, open: 'Spela', openKey: false, hostEnds: false, alone: '', about: '' }),
    words: { solo: 'Spela mot datorn', host: 'Ny match', quick: 'Hoppa in', session: 'match', none: 'Ingen spelar just nu: starta en match' },
    most: boardMax('badminton'),
});
