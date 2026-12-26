// The basketball match's own lobby (games/GameLobby.tsx draws the screen): the hall from the side with
// somebody on the way up to the ring; the rules in short; the words of its buttons. Our own drawing (SVG).
import { boardMax, type Board, type CharacterLook } from '@elmhood/protocol';
import { basketball as K } from '@elmhood/sports';
import { COURT, padLine } from '../input/games.ts';
import { hands } from '../input/playing.ts';
import { TOUCH } from '../device.ts';
import { Figure } from '../games/figure.tsx';
import { boardSpec } from '../games/lobbyRules.ts';
import { registerLobby } from '../games/lobbyScreen.ts';
import { TeamRoom } from '../court/teamRoom.tsx';
import './match.css';

const SUB = `${K.TEAM} mot ${K.TEAM} · ${boardMax('basketmatch')} spelare som mest`;

function Hoop(props: { x: number; side: number }) {
    return (
        <g transform={`translate(${props.x} 44) scale(${props.side} 1)`}>
            <rect x="20" y="-4" width="5" height="86" fill="#58306f" /><rect x="6" y="10" width="16" height="4" fill="#58306f" />
            <rect x="3" y="-18" width="4" height="38" rx="1.5" fill="#eaf6ff" />
            <line x1="-16" y1="14" x2="4" y2="14" stroke="#ff5a14" stroke-width="3.5" stroke-linecap="round" />
            <path d="M-15 16 L-10 33 M-9 16 L-7 33 M-3 16 L-4 33 M3 16 L-1 33 M-13 24 L1 24" stroke="#f4f4f0" stroke-width="1.2" fill="none" />
        </g>
    );
}

function Art(props: { looks: CharacterLook[] }) {
    return (
        <>
            <svg class="gl-art" viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <rect width="400" height="150" fill="#1a0b2b" />
                {[40, 120, 200, 280, 360].map((x, i) => <polygon points={`${x - 5},0 ${x + 5},0 ${x + 46},112 ${x - 46},112`} fill={i % 2 ? '#4f95ff' : '#ff8436'} opacity="0.16" />)}
                {Array.from({ length: 66 }, (_, i) => <circle cx={(i % 33) * 12.4 + (i > 32 ? 6 : 0)} cy={i > 32 ? 92 : 80} r="5" fill={['#1cc9b7', '#6a2fc9', '#ffb45c', '#f3f0e6'][(i * 7) % 4]} opacity="0.75" />)}
                <polygon points="0,150 400,150 372,104 28,104" fill="#d9a66a" />
                <path d="M200 104 V150 M28 104 H372 M62 104 Q132 124 78 150 M338 104 Q268 124 322 150" stroke="#fff" stroke-width="2" fill="none" />
                <ellipse cx="200" cy="126" rx="30" ry="9" fill="#1f4e8c" stroke="#fff" stroke-width="2" />
                <Hoop x={52} side={-1} /><Hoop x={348} side={1} />
                <path d="M212 96 Q 268 -6 330 50" fill="none" stroke="#ffcf8a" stroke-width="2.5" stroke-dasharray="2 7" stroke-linecap="round" />
                <circle cx="282" cy="27" r="10" fill="#e8701f" stroke="#1b1210" stroke-width="1.6" /><path d="M272 27 H292 M282 17 V37" stroke="#1b1210" stroke-width="1.3" />
            </svg>
            <div class="gl-folk gl-folk-l" style={{ left: '24%', bottom: '4%' }}>{props.looks.map((l) => <span class="gl-fig"><Figure look={l} size={TOUCH ? 50 : 64} /></span>)}</div>
        </>
    );
}

function Info(props: { board: Board | null }) {
    const b = props.board;
    if (!b || !b.court) return <p class="gl-muted">Det finns ingen basketplan i stan än.</p>;
    return (
        <>
            <h3 class="gl-h" style={{ marginTop: 0 }}>{b.name}</h3>
            <div class="dgl-facts">
                <span class="dgl-fact"><b>{K.TEAM}</b><small>mot {K.TEAM}</small></span>
                <span class="dgl-fact"><b>{K.SECONDS / 60}</b><small>minuter</small></span>
                <span class="dgl-fact"><b>2 · 3</b><small>poäng</small></span>
            </div>
            <p class="gl-muted">{hands() === 'pad' ? `${padLine(COURT)}. Håll skottet och släpp på grönt.` : TOUCH
                ? 'Spring med spaken. Håll Skjut och släpp på grönt. Utan boll hoppar samma knapp och täcker skott, och den lila snor bollen.'
                : 'Spring med WASD eller pilarna. Håll mellanslag eller vänster musknapp och släpp på grönt. Passa med E eller höger musknapp. Utan boll: hoppa med mellanslag, sno bollen med E.'}</p>
            <p class="gl-muted">Spring rakt mot korgen och skjut, så blir det en dunk. Utanför bågen ger tre poäng. Är någon tätt på blir det gröna mindre: passa! Bollen är igång hela tiden, och datorn spelar på lediga platser.</p>
        </>
    );
}

registerLobby({
    kind: 'basketmatch',
    title: 'Basket 3 mot 3',
    tagline: 'Match i Haganäs sporthall',
    theme: { bg: '#1a0b2b', panel: '#33204a', accent: '#ff8436', accentInk: '#1a0b2b', accentEdge: '#b9481a', ink: '#F6EFE4' },
    Art,
    Info,
    spec: (b) => (b ? { ...boardSpec(b), sub: SUB } : { icon: '🏀', title: 'Basket 3 mot 3', sub: '', max: boardMax('basketmatch'), min: 1, open: 'Spela', openKey: false, hostEnds: false, alone: '', about: '' }),
    words: { solo: 'Spela mot datorn', host: 'Ny match', quick: 'Hoppa in', session: 'match', none: 'Ingen spelar just nu: starta en match' },
    Room: TeamRoom,
    most: boardMax('basketmatch'),
});
