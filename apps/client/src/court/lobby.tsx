// Innebandy's and football's own lobbies (games/GameLobby.tsx draws the screen): a court with its white boards and
// red goals, a ball on its way in; the rules in short; the words of its buttons. Our own drawing (SVG).
import { boardMax, type Board, type CharacterLook } from '@elmhood/protocol';
import { COURT, padLine } from '../input/games.ts';
import { hands } from '../input/playing.ts';
import { TOUCH } from '../device.ts';
import { Figure } from '../games/figure.tsx';
import { boardSpec } from '../games/lobbyRules.ts';
import { registerLobby } from '../games/lobbyScreen.ts';
import { TeamRoom } from './teamRoom.tsx';
import { FOTBOLL, INNEBANDY } from '@elmhood/sports';

function Art(props: { looks: CharacterLook[] }) {
    return (
        <>
            <svg class="gl-art" viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <rect width="400" height="150" fill="#11364a" />
                <rect y="20" width="400" height="46" fill="#61392b" />
                {Array.from({ length: 50 }, (_, i) => <rect x={i * 8} y="20" width="7" height="46" fill={i % 3 ? '#dd9458' : '#f5bc76'} />)}
                <rect y="54" width="400" height="6" fill="#69ffda" />
                <polygon points="30,140 370,140 330,62 70,62" fill="#238895" stroke="#f2f2ee" stroke-width="4" stroke-linejoin="round" />
                <line x1="200" y1="62" x2="200" y2="140" stroke="#f2f2ee" stroke-width="2" />
                <ellipse cx="200" cy="100" rx="26" ry="11" fill="none" stroke="#f2f2ee" stroke-width="2" />
                {[[78, 1], [322, -1]].map(([x, s]) => (
                    <g transform={`translate(${x} 100) scale(${s} 1)`}>
                        <rect x="-4" y="-22" width="22" height="24" fill="none" stroke="#d0342c" stroke-width="3" />
                        <path d="M-4 -22 L-14 -14 L-14 6 L-4 2" fill="#ffffff33" stroke="#ffffffaa" stroke-width="1" />
                    </g>
                ))}
                <path d="M210 120 Q 270 80 318 92" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="3 5" opacity="0.8" />
                <circle cx="318" cy="92" r="4" fill="#fbfbf6" />
            </svg>
            <div class="gl-folk gl-folk-l" style={{ left: '8%', bottom: '4%' }}>{props.looks.map((l) => <span class="gl-fig"><Figure look={l} size={TOUCH ? 50 : 64} /></span>)}</div>
        </>
    );
}

function Info(props: { board: Board | null }) {
    const b = props.board;
    if (!b || !b.court) return <p class="gl-muted">Det finns ingen innebandyplan i stan än.</p>;
    return (
        <>
            <h3 class="gl-h" style={{ marginTop: 0 }}>{b.name}</h3>
            <div class="dgl-facts">
                <span class="dgl-fact"><b>3</b><small>mot 3</small></span>
                <span class="dgl-fact"><b>{INNEBANDY.seconds / 60}</b><small>minuter</small></span>
                <span class="dgl-fact"><b>{Math.round(b.court.len)}×{Math.round(b.court.wid)}</b><small>meter</small></span>
            </div>
            <p class="gl-muted">Tre utespelare och en målvakt i varje lag. Upp till sex kan spela: välj lag i lobbyn, och datorn spelar resten. Det går att hoppa in i en match som pågår. Lika efter fem minuter: sudden death i två.</p>
            <p class="gl-muted">{hands() === 'pad' ? `${padLine(COURT)}.` : TOUCH ? 'Håll Jaga och släpp för att skjuta. Styr med spaken. Håll Passa för direktpass.' : 'Håll mellanslag, vänster musknapp eller A för att jaga. Släpp för att skjuta. Styr med WASD eller spaken. Håll E, höger musknapp eller X för direktpass.'}</p>
            <p class="gl-muted">Den gröna ringen visar vem som får passningen. Ladda dragskottet för att lyfta bollen över klubban.</p>
        </>
    );
}

registerLobby({
    kind: 'innebandy',
    title: 'Innebandy',
    tagline: 'Paradisskolan · 3 mot 3',
    theme: { bg: '#091e31', panel: '#11364a', accent: '#69ffda', accentInk: '#091e31', accentEdge: '#268c87', ink: '#F6EFE4' },
    Art,
    Info,
    spec: (b) => (b ? { ...boardSpec(b), sub: `3 mot 3 · ${boardMax('innebandy')} spelare som mest` } : { icon: '🏑', title: 'Innebandy', sub: '', max: boardMax('innebandy'), min: 1, open: 'Spela', openKey: false, hostEnds: false, alone: '', about: '' }),
    words: { solo: 'Spela mot datorn', host: 'Ny match', quick: 'Hoppa in', session: 'match', none: 'Ingen spelar just nu: starta en match' },
    Room: TeamRoom,
    most: boardMax('innebandy'),
});

/** Football's lobby: the same screen, a green pitch with white goals. */
function FootArt(props: { looks: CharacterLook[] }) {
    return (
        <>
            <svg class="gl-art" viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <rect width="400" height="150" fill="#fec86c" />
                <circle cx="280" cy="40" r="26" fill="#fff5bf" />
                <path d="M0 54 Q90 20 175 49 T400 34 V150 H0Z" fill="#3b775e" />
                {Array.from({ length: 28 }, (_, i) => <path transform={`translate(${i * 15},76) scale(1,${.6 + i * 7 % 11 / 15})`} d="M-19 0L0 -47L19 0Z" fill="#103f33" />)}
                <rect y="65" width="400" height="85" fill="#103f33" />
                <polygon points="30,140 370,140 330,62 70,62" fill="#3f8f45" stroke="#f2f2ee" stroke-width="3" stroke-linejoin="round" />
                {[0, 1, 2, 3, 4, 5].map((i) => <polygon points={`${70 + i * 43.3},62 ${70 + i * 43.3 + 21.6},62 ${30 + i * 56.7 + 28.3},140 ${30 + i * 56.7},140`} fill="#4a9a50" />)}
                <line x1="200" y1="62" x2="200" y2="140" stroke="#f2f2ee" stroke-width="2" />
                <ellipse cx="200" cy="100" rx="34" ry="14" fill="none" stroke="#f2f2ee" stroke-width="2" />
                {[[70, 1], [330, -1]].map(([x, s]) => (
                    <g transform={`translate(${x} 100) scale(${s} 1)`}>
                        <rect x="-2" y="-30" width="18" height="34" fill="#ffffff22" stroke="#f4f4f0" stroke-width="3" />
                    </g>
                ))}
                <path d="M220 124 Q 270 70 316 88" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="3 5" opacity="0.8" />
                <circle cx="316" cy="88" r="6" fill="#fbfbf6" stroke="#1c1c1c" stroke-width="1.5" />
            </svg>
            <div class="gl-folk gl-folk-l" style={{ left: '8%', bottom: '4%' }}>{props.looks.map((l) => <span class="gl-fig"><Figure look={l} size={TOUCH ? 50 : 64} /></span>)}</div>
        </>
    );
}

function FootInfo(props: { board: Board | null }) {
    const b = props.board;
    if (!b || !b.court) return <p class="gl-muted">Det finns ingen fotbollsplan i stan än.</p>;
    return (
        <>
            <h3 class="gl-h" style={{ marginTop: 0 }}>{b.name}</h3>
            <div class="dgl-facts">
                <span class="dgl-fact"><b>{FOTBOLL.team}</b><small>mot {FOTBOLL.team}</small></span>
                <span class="dgl-fact"><b>{FOTBOLL.seconds / 60}</b><small>minuter</small></span>
                <span class="dgl-fact"><b>{Math.round(b.court.len)}×{Math.round(b.court.wid)}</b><small>meter</small></span>
            </div>
            <p class="gl-muted">Spela själv eller välj lag med upp till fem kompisar. Datorn fyller tomma platser och står i mål. Vid lika avgör nästa mål inom två minuter.</p>
            <p class="gl-muted">{hands() === 'pad' ? `${padLine(COURT)}.` : TOUCH ? 'Styr med spaken. Håll Skjut och släpp. Håll Jaga för att ta bollen.' : 'WASD styr. Skjut med mellanslag eller vänsterklick, passa med E eller högerklick. Shift ger fart. Håll mellanslag för att jaga bollen.'} Spring mot målet: skottet siktar åt det håll du springer, bort från målvakten. Gul ring visar vem som får passningen.</p>
        </>
    );
}

registerLobby({
    kind: 'fotboll',
    title: 'Fotboll',
    tagline: 'Haganäs · 3 mot 3',
    theme: { bg: '#062f2c', panel: '#104839', accent: '#ffdf55', accentInk: '#062f2c', accentEdge: '#c9a93f', ink: '#F6EFE4' },
    Art: FootArt,
    Info: FootInfo,
    spec: (b) => (b ? { ...boardSpec(b), sub: `3 mot 3 · ${boardMax('fotboll')} spelare som mest` } : { icon: '⚽', title: 'Fotboll', sub: '', max: boardMax('fotboll'), min: 1, open: 'Spela', openKey: false, hostEnds: false, alone: '', about: '' }),
    words: { solo: 'Spela mot datorn', host: 'Ny match', quick: 'Hoppa in', session: 'match', none: 'Ingen spelar just nu: starta en match' },
    Room: TeamRoom,
    most: boardMax('fotboll'),
});
