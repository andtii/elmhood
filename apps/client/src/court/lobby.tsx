// Innebandy's and football's own lobbies (games/GameLobby.tsx draws the screen): a court with its white boards and
// red goals, a ball on its way in; the rules in short; the words of its buttons. Our own drawing (SVG).
import { boardMax, type Board, type CharacterLook } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { Figure } from '../games/figure.tsx';
import { boardSpec } from '../games/lobbyRules.ts';
import { registerLobby } from '../games/lobbyScreen.ts';
import { FOTBOLL, INNEBANDY } from './team.ts';

function Art(props: { looks: CharacterLook[] }) {
    return (
        <>
            <svg class="gl-art" viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <rect width="400" height="150" fill="#1d2b48" />
                <polygon points="30,140 370,140 330,62 70,62" fill="#3f6fae" stroke="#f2f2ee" stroke-width="4" stroke-linejoin="round" />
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
                <rect x="0" y="0" width="400" height="20" fill="#13203a" />
                <text x="200" y="15" text-anchor="middle" font-family="Fredoka, Nunito, sans-serif" font-size="13" fill="#ffe27a">3 mot 3 · 5 minuter</text>
            </svg>
            <div class="gl-folk" style={{ left: '8%', bottom: '4%' }}>{props.looks.map((l) => <span class="gl-fig"><Figure look={l} size={TOUCH ? 50 : 64} /></span>)}</div>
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
            <p class="gl-muted">Tre utespelare och en målvakt i varje lag. Spela ensam mot datorn, eller två mot varandra: datorn spelar resten. Lika efter fem minuter: sudden death i två.</p>
            <p class="gl-muted">{TOUCH ? 'Styr med spaken. Skjut (håll för hårdare), Passa, Spurt. Utan bollen: Byt spelare och Tackla.' : 'WASD springer, Shift spurtar. Mellanslag skjuter (håll för hårdare), E passar. Utan bollen: mellanslag byter spelare, E tacklar.'}</p>
        </>
    );
}

registerLobby({
    kind: 'innebandy',
    title: 'Innebandy',
    tagline: '3 mot 3, fem minuter',
    theme: { bg: '#13203a', panel: '#1d2b48', accent: '#ffe27a', accentInk: '#13203a', accentEdge: '#c9a93f', ink: '#F6EFE4' },
    Art,
    Info,
    spec: (b) => (b ? { ...boardSpec(b), sub: `3 mot 3 · ${boardMax('innebandy')} spelare som mest` } : { icon: '🏑', title: 'Innebandy', sub: '', max: boardMax('innebandy'), min: 1, open: 'Spela', openKey: false, hostEnds: false, alone: '', about: '' }),
    words: { solo: 'Spela mot datorn', host: 'Ny match', quick: 'Hoppa in', session: 'match', none: 'Ingen spelar just nu: starta en match' },
    most: boardMax('innebandy'),
});

/** Football's lobby: the same screen, a green pitch with white goals. */
function FootArt(props: { looks: CharacterLook[] }) {
    return (
        <>
            <svg class="gl-art" viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <rect width="400" height="150" fill="#16351f" />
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
                <rect x="0" y="0" width="400" height="20" fill="#0f2616" />
                <text x="200" y="15" text-anchor="middle" font-family="Fredoka, Nunito, sans-serif" font-size="13" fill="#ffe27a">4 mot 4 · 5 minuter</text>
            </svg>
            <div class="gl-folk" style={{ left: '8%', bottom: '4%' }}>{props.looks.map((l) => <span class="gl-fig"><Figure look={l} size={TOUCH ? 50 : 64} /></span>)}</div>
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
                <span class="dgl-fact"><b>4</b><small>mot 4</small></span>
                <span class="dgl-fact"><b>{FOTBOLL.seconds / 60}</b><small>minuter</small></span>
                <span class="dgl-fact"><b>{Math.round(b.court.len)}×{Math.round(b.court.wid)}</b><small>meter</small></span>
            </div>
            <p class="gl-muted">Fyra utespelare och en målvakt i varje lag, låg sarg runt planen. Spela ensam mot datorn, eller två mot varandra: datorn spelar resten. Lika efter fem minuter: sudden death i två.</p>
            <p class="gl-muted">{TOUCH ? 'Styr med spaken. Skjut (håll för hårdare och högre), Passa, Spurt. Utan bollen: Byt spelare och Tackla.' : 'WASD springer, Shift spurtar. Mellanslag skjuter (håll för hårdare och högre), E passar. Utan bollen: mellanslag byter spelare, E tacklar.'}</p>
        </>
    );
}

registerLobby({
    kind: 'fotboll',
    title: 'Fotboll',
    tagline: '4 mot 4, fem minuter',
    theme: { bg: '#0f2616', panel: '#16351f', accent: '#ffe27a', accentInk: '#0f2616', accentEdge: '#c9a93f', ink: '#F6EFE4' },
    Art: FootArt,
    Info: FootInfo,
    spec: (b) => (b ? { ...boardSpec(b), sub: `4 mot 4 · ${boardMax('fotboll')} spelare som mest` } : { icon: '⚽', title: 'Fotboll', sub: '', max: boardMax('fotboll'), min: 1, open: 'Spela', openKey: false, hostEnds: false, alone: '', about: '' }),
    words: { solo: 'Spela mot datorn', host: 'Ny match', quick: 'Hoppa in', session: 'match', none: 'Ingen spelar just nu: starta en match' },
    most: boardMax('fotboll'),
});
