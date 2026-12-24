// Bowling's own lobby (games/GameLobby.tsx draws the screen): a lane with its pins and the ball on
// its way, the rules in a few lines, the words of its buttons. Our own drawing (SVG).
import { boardMax, type Board, type CharacterLook } from '@elmhood/protocol';
import { BOWLING, padLine } from '../input/games.ts';
import { hands } from '../input/playing.ts';
import { TOUCH } from '../device.ts';
import { Figure } from '../games/figure.tsx';
import { boardSpec } from '../games/lobbyRules.ts';
import { registerLobby } from '../games/lobbyScreen.ts';

function Art(props: { looks: CharacterLook[] }) {
    const pins = [[200, 72], [192, 68], [208, 68], [184, 64], [200, 64], [216, 64], [176, 60], [192, 60], [208, 60], [224, 60]];
    return (
        <>
            <svg class="gl-art" viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <rect width="400" height="150" fill="#071e2b" />
                <defs><linearGradient id="bw-dusk" x2="0" y2="1"><stop stop-color="#103341"/><stop offset="1" stop-color="#f78156"/></linearGradient></defs>
                <rect width="400" height="70" fill="url(#bw-dusk)" />
                <circle cx="200" cy="36" r="31" fill="#ffcf83" />
                {Array.from({ length: 60 }, (_,i) => {
                    const x=i*7;
                    return <path fill={i%2 ? '#0e4654' : '#072530'} d={`M${x-12} 70 L${x} ${30+13*Math.sin(i*17)+22*Math.sin(x*.008)} L${x+12} 70Z`} />;
                })}
                <g class="gl-sign">
                    <rect x="150" y="14" width="100" height="22" rx="3" fill="#092c38" stroke="#ffb56b" stroke-width="1.5" />
                    <text x="200" y="30" text-anchor="middle" font-size="12" font-weight="700" fill="#ffb56b">OAKVALLEY</text>
                </g>
                <polygon points="60,150 340,150 232,56 168,56" fill="#dc9658" />
                <polygon points="40,150 60,150 168,56 162,56" fill="#141416" />
                <polygon points="340,150 360,150 238,56 232,56" fill="#141416" />
                {[0, 1, 2, 3, 4].map((i) => <polygon points={`${170 + i * 15},112 ${174 + i * 15},104 ${178 + i * 15},112`} fill="#3a2a1a" />)}
                {pins.map(([x, y]) => <g><ellipse cx={x} cy={y! - 3} rx="3" ry="6" fill="#f6f3ec" /><rect x={x! - 2.5} y={y! - 7} width="5" height="1.2" fill="#d0202a" /></g>)}
                <circle cx="215" cy="122" r="13" fill="#1989dc" />
                <circle cx="210" cy="117" r="3.5" fill="#ffffff55" />
                <path d="M215 108 Q 222 88 204 72" stroke="#fff" stroke-width="1.5" stroke-dasharray="4 4" fill="none" opacity="0.85" />
            </svg>
            <div class="gl-folk gl-folk-l" style={{ left: '6%', bottom: '4%' }}>{props.looks.map((l) => <span class="gl-fig"><Figure look={l} size={TOUCH ? 50 : 64} /></span>)}</div>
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
            <p class="gl-muted">Peka mellan kägla 1 och 3. Dra ner kraftmätaren och släpp. Prova vänsterskruv från höger sida när banan blir torr efter tolv meter. Två klot per ruta: alla tio käglor med första är en strike, med andra en spare. Bonus på dem!</p>
            <p class="gl-muted">Kan du stänga alla tio rutorna? Spela själv eller mot datorn. {hands() === 'pad' ? `${padLine(BOWLING)}.` : 'På handkontroll siktar du med vänster spak, flyttar med höger, skruvar med LB/RB och släpper RT för att slå.'} Fyra kan spela var för sig eller två mot två. Barnräcken håller klotet ur rännan.</p>
        </>
    );
}

registerLobby({
    kind: 'bowling',
    title: 'Bowling',
    tagline: 'Tio käglor, tio rutor: sikta på strike',
    theme: { bg: '#071e2b', panel: '#103341', accent: '#ffb56b', accentInk: '#103341', accentEdge: '#c9a21f', ink: '#F6EFE4' },
    Art,
    Info,
    spec: (b) => (b ? boardSpec(b) : { icon: '🎳', title: 'Bowling', sub: '', max: boardMax('bowling'), min: 1, open: 'Spela', openKey: false, hostEnds: false, alone: '', about: '' }),
    words: { solo: 'Bowla ensam nu', host: 'Ny serie', quick: 'Gå med', session: 'serie', none: 'Ingen bowlar just nu: starta en serie' },
    most: boardMax('bowling'),
});
