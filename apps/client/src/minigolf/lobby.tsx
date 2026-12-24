// Bangolf's own lobby (games/GameLobby.tsx draws the screen): the cellar under Haganässkolan with
// its ceiling lights, a windmill, the water tower in miniature and a ball on its way to the flag;
// the 18 holes with their names and pars; the words of its buttons. Our own drawing (SVG).
import { boardMax, MINI_CELLAR, MINI_SUMMER, miniPars, type Board, type CharacterLook, type GameInfo } from '@elmhood/protocol';
import { sendGame } from '../net/net.ts';
import { myGame, play } from '../games/state.ts';
import { NAMES } from './sommar/names.ts';
import { courseName, miniPick, NEW } from './store.ts';
import { TOUCH } from '../device.ts';
import { Figure } from '../games/figure.tsx';
import { boardSpec } from '../games/lobbyRules.ts';
import { registerLobby } from '../games/lobbyScreen.ts';
import { HOLES } from './holes.ts';

/** The art across the top, with the players' figures by the first tee. */
function Art(props: { looks: CharacterLook[] }) {
    return (
        <>
            <svg class="gl-art" viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <defs>
                    <linearGradient id="mg-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#17454b" /><stop offset="1" stop-color="#367575" /></linearGradient>
                    <radialGradient id="mg-glow" cx="0.5" cy="0" r="0.8"><stop offset="0" stop-color="#fff6c8" stop-opacity="0.55" /><stop offset="1" stop-color="#fff6c8" stop-opacity="0" /></radialGradient>
                </defs>
                <rect width="400" height="150" fill="url(#mg-wall)" />
                <rect y="62" width="400" height="5" fill="#154446" /><rect y="67" width="400" height="3" fill="#f2c14e" /><rect y="70" width="400" height="2" fill="#e0503a" />
                {[70, 200, 330].map((x) => <g><rect x={x - 28} y="0" width="56" height="7" fill="#fffbe8" /><ellipse cx={x} cy="8" rx="80" ry="60" fill="url(#mg-glow)" /></g>)}
                <polygon points="0,150 400,150 400,96 0,96" fill="#123436" />
                <polygon points="70,150 330,150 268,98 132,98" fill="#a87b4f" />
                <polygon points="80,150 320,150 262,101 138,101" fill="#3fa05a" />
                <g transform="translate(300 52)">
                    <polygon points="-16,46 16,46 10,0 -10,0" fill="#e8dcc8" /><polygon points="-13,0 13,0 0,-14" fill="#b54b3a" />
                    <rect x="-4" y="30" width="8" height="16" fill="#3b2a1f" />
                    <g transform="rotate(20)">{[0, 90, 180, 270].map((a) => <g transform={`rotate(${a})`}><rect x="-2" y="-40" width="4" height="40" fill="#6b4a2e" /><rect x="2" y="-38" width="9" height="28" fill="#efe3c6" /></g>)}</g>
                </g>
                <g transform="translate(70 70)">
                    <rect x="-12" y="0" width="24" height="40" fill="#e2ddd2" /><ellipse cx="0" cy="0" rx="22" ry="10" fill="#e2ddd2" /><rect x="-22" y="-14" width="44" height="14" fill="#d8d4cc" /><ellipse cx="0" cy="-14" rx="22" ry="7" fill="#c9c4bb" />
                </g>
                <line x1="214" y1="106" x2="214" y2="72" stroke="#f4f4f0" stroke-width="2" />
                <polygon points="214,72 234,78 214,84" fill="#ff7851" />
                <ellipse cx="214" cy="107" rx="7" ry="2.5" fill="#15181c" />
                <path d="M150 140 Q 175 118 206 108" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="3 5" opacity="0.8" />
                <circle cx="150" cy="140" r="5" fill="#ff7851" stroke="#fff" stroke-width="1" />
            </svg>
            <div class="gl-folk gl-folk-l" style={{ left: '8%', bottom: '4%' }}>{props.looks.map((l) => <span class="gl-fig"><Figure look={l} size={TOUCH ? 50 : 64} /></span>)}</div>
        </>
    );
}

/** The course: of the round I wait for, else the one I picked for a round of my own. */
const chosen = () => { const g = myGame(); return g?.kind === 'minigolf' && g.phase !== 'over' ? g.mode ?? MINI_CELLAR : miniPick.course; };
/** Which course (the summer course is offered with `?bangolf=ny` alone, as yet; `can`: whether one may pick). */
function Courses(props: { can: boolean; pick: (course: number) => void }) {
    const now = chosen();
    if (!NEW && now === MINI_CELLAR) return null;
    return (
        <div class="mgl-courses">
            {[MINI_CELLAR, MINI_SUMMER].map((k) => (
                <button class={now === k ? 'mgl-course on' : 'mgl-course'} aria-pressed={now === k} disabled={!props.can} onClick={() => props.pick(k)}>
                    {k === MINI_SUMMER ? '🌴 Sommarbanan' : 'Källaren'}<small>{miniPars(k).length} hål</small>
                </button>
            ))}
        </div>
    );
}
/** In the waiting room its host picks the course. */
function Room(props: { g: GameInfo }) {
    const g = props.g, host = g.host === play.myId;
    return (
        <>
            <Courses can={host && g.phase === 'lobby'} pick={(k) => { miniPick.course = k; sendGame('mode', g.id, k); }} />
            {!host && NEW && g.phase === 'lobby' && <p class="gl-muted">Den som väntade först väljer bana.</p>}
        </>
    );
}

/** The course: the facts and every hole's name and par. */
function Info(props: { board: Board | null }) {
    const b = props.board;
    if (!b) return <p class="gl-muted">Det finns ingen bangolfbana i stan än.</p>;
    const course = chosen(), pars = miniPars(course), summer = course === MINI_SUMMER;
    return (
        <>
            <h3 class="gl-h" style={{ marginTop: 0 }}>{summer ? courseName(course) : b.name}</h3>
            {!myGame() && <Courses can pick={(k) => { miniPick.course = k; }} />}
            <div class="dgl-facts">
                <span class="dgl-fact"><b>{pars.length}</b><small>hål</small></span>
                <span class="dgl-fact"><b>{pars.reduce((s, p) => s + p, 0)}</b><small>par</small></span>
                <span class="dgl-fact"><b>{boardMax('minigolf')}</b><small>spelare som mest</small></span>
            </div>
            <ol class="mgl-holes">{pars.map((par, i) => <li><b>{i + 1}</b><span>{summer ? NAMES[i] : HOLES[i]?.name}</span><small>par {par}</small></li>)}</ol>
            <p class="gl-muted">Dra för att sikta, ställ in styrkan och tryck på Slå. Med handkontroll styr du med vänsterspaken, slår med A och byter vy med Y. En boll i taget: var och en spelar hela hålet, sedan nästa. Sju slag som mest på ett hål. Ensam eller upp till {boardMax('minigolf')}; andra kan hoppa in från nästa hål.</p>
        </>
    );
}

registerLobby({
    kind: 'minigolf',
    title: 'Bangolf',
    tagline: 'Haganäs · Slå par på tre rader med sex hål',
    theme: { bg: '#092c33', panel: '#17454b', accent: '#ffd184', accentInk: '#092c33', accentEdge: '#a15a28', ink: '#F6EFE4' },
    Art,
    Info,
    spec: (b) => (b ? { ...boardSpec(b), ...(chosen() === MINI_SUMMER && { title: courseName(MINI_SUMMER), sub: `9 hål · par ${miniPars(MINI_SUMMER).reduce((s, p) => s + p, 0)} · upp till ${boardMax('minigolf')} spelare` }) } : { icon: '⛳', title: 'Bangolf', sub: '', max: boardMax('minigolf'), min: 1, open: 'Spela', openKey: false, hostEnds: false, alone: '', about: '' }),
    words: { solo: 'Spela ensam nu', host: 'Ny runda', quick: 'Hoppa in', session: 'runda', none: 'Ingen spelar just nu: starta en runda' },
    most: boardMax('minigolf'),
    Room,
});
