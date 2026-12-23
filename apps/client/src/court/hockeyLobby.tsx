// Ice hockey's lobby (games/GameLobby.tsx draws the screen, lobby.tsx has innebandy's and
// football's): a white rink with its red and blue lines, two red goals, a puck on its way in; the
// rules in short; the words of its buttons. Our own drawing (SVG).
import { boardMax, type Board, type CharacterLook } from '@elmhood/protocol';
import { COURT, padLine } from '../input/games.ts';
import { hands } from '../input/playing.ts';
import { TOUCH } from '../device.ts';
import { Figure } from '../games/figure.tsx';
import { boardSpec } from '../games/lobbyRules.ts';
import { registerLobby } from '../games/lobbyScreen.ts';
import { TeamRoom } from './teamRoom.tsx';
import { HOCKEY } from '@elmhood/sports';

function Art(props: { looks: CharacterLook[] }) {
    return (
        <>
            <svg class="gl-art" viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <rect width="400" height="150" fill="#142e60" />
                {Array.from({ length: 10 }, (_, i) => <path d={`M${i * 40} 58 l12 -32 h19 l-12 32Z`} fill="#2361a6" />)}
                <path d="M70 62 L330 62 Q352 62 360 84 L376 128 Q380 140 364 140 L36 140 Q20 140 24 128 L40 84 Q48 62 70 62 Z" fill="#eaf2f5" stroke="#e8b730" stroke-width="4" stroke-linejoin="round" />
                <line x1="200" y1="62" x2="200" y2="140" stroke="#c8272d" stroke-width="4" />
                <line x1="152" y1="62" x2="140" y2="140" stroke="#1f4fa8" stroke-width="4" />
                <line x1="248" y1="62" x2="260" y2="140" stroke="#1f4fa8" stroke-width="4" />
                <ellipse cx="200" cy="100" rx="26" ry="11" fill="none" stroke="#1f4fa8" stroke-width="2" />
                {[[66, 1], [334, -1]].map(([x, s]) => (
                    <g transform={`translate(${x} 104) scale(${s} 1)`}>
                        <path d="M6 -2 A 14 7 0 0 1 6 12" fill="#a9d2ee" />
                        <rect x="-8" y="-16" width="14" height="18" fill="#ffffff55" stroke="#c8272d" stroke-width="3" />
                    </g>
                ))}
                <path d="M226 124 Q 280 96 322 100" fill="none" stroke="#142e60" stroke-width="2" stroke-dasharray="3 5" opacity="0.7" />
                <ellipse cx="322" cy="100" rx="6" ry="3" fill="#141414" />
            </svg>
            <div class="gl-folk gl-folk-l" style={{ left: '8%', bottom: '4%' }}>{props.looks.map((l) => <span class="gl-fig"><Figure look={l} size={TOUCH ? 50 : 64} /></span>)}</div>
        </>
    );
}

function Info(props: { board: Board | null }) {
    const b = props.board;
    if (!b || !b.court) return <p class="gl-muted">Det finns ingen ishockeyrink i stan än.</p>;
    return (
        <>
            <h3 class="gl-h" style={{ marginTop: 0 }}>{b.name}</h3>
            <div class="dgl-facts">
                <span class="dgl-fact"><b>{HOCKEY.team}</b><small>mot {HOCKEY.team}</small></span>
                <span class="dgl-fact"><b>{HOCKEY.seconds / 60}</b><small>minuter</small></span>
                <span class="dgl-fact"><b>{Math.round(b.court.len)}×{Math.round(b.court.wid)}</b><small>meter</small></span>
            </div>
            <p class="gl-muted">Fyra utespelare och en målvakt i varje lag, på skridskor: man kommer upp i fart och glider vidare när man släpper, och spelet går runt målen och mot sargen. Upp till åtta kan spela: välj lag i lobbyn, och datorn spelar resten. Det går att hoppa in i en match som pågår. Lika efter fem minuter: sudden death i två.</p>
            <p class="gl-muted">{hands() === 'pad' ? `${padLine(COURT)}. Släpp spaken för att glida, spurta och passa för att spela via sargen.` : TOUCH
                ? 'Åk med spaken och släpp för att glida. Håll Jaga och släpp för att skjuta. Håll Spurt och passa via sargen.'
                : 'Åk med WASD eller spaken. Släpp för att glida. Håll mellanslag, A eller vänster musknapp för att jaga. Släpp för skott. Passa med E, X eller höger musknapp. Håll även Shift eller axelknappen för sargpass.'}</p>
            <p class="gl-muted">Blå ring visar mottagaren. Håll skott när passningen kommer nära mål för direktskott. Ladda med pucken för slagskott.</p>
        </>
    );
}

registerLobby({
    kind: 'hockey',
    title: 'Ishockey',
    tagline: `${HOCKEY.team} mot ${HOCKEY.team} i Diö ishall`,
    theme: { bg: '#081637', panel: '#142e60', accent: '#a0eaff', accentInk: '#081637', accentEdge: '#488cda', ink: '#F6EFE4' },
    Art,
    Info,
    spec: (b) => (b
        ? { ...boardSpec(b), sub: `${HOCKEY.team} mot ${HOCKEY.team} · ${boardMax('hockey')} spelare som mest` }
        : { icon: '🏒', title: 'Ishockey', sub: '', max: boardMax('hockey'), min: 1, open: 'Spela', openKey: false, hostEnds: false, alone: '', about: '' }),
    words: { solo: 'Spela mot datorn', host: 'Ny match', quick: 'Hoppa in', session: 'match', none: 'Ingen spelar just nu: starta en match' },
    Room: TeamRoom,
    most: boardMax('hockey'),
});
