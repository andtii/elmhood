// Bowling's own lobby (games/GameLobby.tsx draws the screen): a lane with its pins and the ball on
// its way, the rules in a few lines, the words of its buttons. Our own drawing (SVG).
import { boardMax, type Board, type CharacterLook } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { Figure } from '../games/figure.tsx';
import { boardSpec } from '../games/lobbyRules.ts';
import { registerLobby } from '../games/lobbyScreen.ts';

function Art(props: { looks: CharacterLook[] }) {
    const pins = [[200, 72], [192, 68], [208, 68], [184, 64], [200, 64], [216, 64], [176, 60], [192, 60], [208, 60], [224, 60]];
    return (
        <>
            <svg class="gl-art" viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <rect width="400" height="150" fill="#0c1430" />
                <rect y="0" width="400" height="40" fill="#16224d" />
                <rect x="150" y="14" width="100" height="22" rx="3" fill="#1c2a5a" stroke="#ffd23f" stroke-width="1.5" />
                <text x="200" y="30" text-anchor="middle" font-size="12" font-weight="700" fill="#ffd23f">STRIKE!</text>
                <polygon points="60,150 340,150 232,56 168,56" fill="#d8b27a" />
                <polygon points="40,150 60,150 168,56 162,56" fill="#141416" />
                <polygon points="340,150 360,150 238,56 232,56" fill="#141416" />
                {[0, 1, 2, 3, 4].map((i) => <polygon points={`${170 + i * 15},112 ${174 + i * 15},104 ${178 + i * 15},112`} fill="#3a2a1a" />)}
                {pins.map(([x, y]) => <g><ellipse cx={x} cy={y! - 3} rx="3" ry="6" fill="#f6f3ec" /><rect x={x! - 2.5} y={y! - 7} width="5" height="1.2" fill="#d0202a" /></g>)}
                <circle cx="215" cy="122" r="13" fill="#2f8cff" />
                <circle cx="210" cy="117" r="3.5" fill="#ffffff55" />
                <path d="M215 108 Q 222 88 204 72" stroke="#fff" stroke-width="1.5" stroke-dasharray="4 4" fill="none" opacity="0.85" />
            </svg>
            <div class="gl-folk" style={{ left: '6%', bottom: '4%' }}>{props.looks.map((l) => <span class="gl-fig"><Figure look={l} size={TOUCH ? 50 : 64} /></span>)}</div>
        </>
    );
}

function Info(props: { board: Board | null }) {
    const b = props.board;
    if (!b) return <p class="gl-muted">Det finns ingen bowlinghall i stan än.</p>;
    return (
        <>
            <h3 class="gl-h" style={{ marginTop: 0 }}>{b.name}</h3>
            <div class="dgl-facts">
                <span class="dgl-fact"><b>10</b><small>rutor</small></span>
                <span class="dgl-fact"><b>300</b><small>max poäng</small></span>
                <span class="dgl-fact"><b>{boardMax('bowling')}</b><small>spelare, eller 2 mot 2</small></span>
            </div>
            <p class="gl-muted">Hämta ett klot vid hyllan, gå till banan och tryck X när det är din tur. Flytta klotet, peka dit det ska rulla, välj skruv och håll in kraften och släpp. Två klot per ruta: alla tio käglor med första är en strike, med andra en spare. Bonus på dem!</p>
            <p class="gl-muted">Ensam: spela själv eller mot datorn. Fyra kan spela var för sig eller två mot två. Barnräcken håller klotet ur rännan.</p>
        </>
    );
}

registerLobby({
    kind: 'bowling',
    title: 'Bowling',
    tagline: 'Tio käglor, tio rutor: sikta på strike',
    theme: { bg: '#0c1430', panel: '#16224d', accent: '#ffd23f', accentInk: '#16224d', accentEdge: '#c9a21f', ink: '#F6EFE4' },
    Art,
    Info,
    spec: (b) => (b ? boardSpec(b) : { icon: '🎳', title: 'Bowling', sub: '', max: boardMax('bowling'), min: 1, open: 'Spela', openKey: false, hostEnds: false, alone: '', about: '' }),
    words: { solo: 'Bowla ensam nu', host: 'Ny serie', quick: 'Gå med', session: 'serie', none: 'Ingen bowlar just nu: starta en serie' },
    most: boardMax('bowling'),
});
