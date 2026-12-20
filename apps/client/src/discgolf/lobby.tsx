// Disc golf's own lobby (games/GameLobby.tsx draws the screen): the forest course at dusk with its
// basket and a disc on its way, the course on a little map with the wind as it blows there now, and
// the words of its buttons. Our own drawing (SVG), nothing to load.
import { WIND_SHELTER, boardMax, type Board, type CharacterLook } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { environment } from '../sky/environment.ts';
import { Figure } from '../games/figure.tsx';
import { boardSpec } from '../games/lobbyRules.ts';
import { courseMap, registerLobby, windFrom, windWord } from '../games/lobbyScreen.ts';

/** The art across the top: pines against a dusk sky, a fairway down to the basket, a tee pad, a
 *  disc in a glowing arc, and the players' figures on the tee. */
function Art(props: { looks: CharacterLook[] }) {
    return (
        <>
            <svg class="gl-art" viewBox="0 0 1200 320" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
                <defs>
                    <linearGradient id="dgl-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#20456b" /><stop offset="0.6" stop-color="#e98f5a" /><stop offset="1" stop-color="#f7c873" /></linearGradient>
                    <linearGradient id="dgl-fair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fbf5e" /><stop offset="1" stop-color="#4f9a45" /></linearGradient>
                    <radialGradient id="dgl-glow"><stop offset="0" stop-color="#ffe36b" stop-opacity="0.9" /><stop offset="1" stop-color="#ffe36b" stop-opacity="0" /></radialGradient>
                </defs>
                <rect width="1200" height="320" fill="url(#dgl-sky)" />
                <circle cx="840" cy="150" r="46" fill="#ffd98a" opacity="0.9" />
                {/* far pines */}
                <path d="M0 210 L40 150 L70 205 L110 140 L150 205 L190 160 L230 210 L280 135 L320 208 L360 155 L410 210 L460 145 L500 205 L560 160 L600 212 L660 150 L700 210 L760 165 L800 214 L870 150 L920 210 L980 140 L1030 205 L1090 155 L1140 210 L1200 160 V320 H0 Z" fill="#1f4a35" />
                {/* the fairway and the rough */}
                <path d="M0 250 Q300 215 600 232 T1200 228 V320 H0 Z" fill="#2f6b3f" />
                <path d="M120 320 Q420 236 760 240 Q880 242 980 236 L1010 248 Q860 262 720 268 Q470 280 330 320 Z" fill="url(#dgl-fair)" />
                {/* the tee pad */}
                <path d="M150 312 L300 296 L330 306 L180 322 Z" fill="#9aa3ad" />
                {/* near pines, left and right */}
                {[[30, 300, 1.4], [1130, 300, 1.5], [1060, 280, 1.1], [80, 275, 1]].map(([x, y, s]) => (
                    <g transform={`translate(${x} ${y}) scale(${s})`}>
                        <rect x="-5" y="-10" width="10" height="30" fill="#4a2f1f" />
                        <path d="M0 -120 L34 -50 L-34 -50 Z M0 -90 L44 -10 L-44 -10 Z" fill="#163a28" />
                    </g>
                ))}
                {/* the basket, with its glow at dusk */}
                <circle cx="980" cy="196" r="70" fill="url(#dgl-glow)" />
                <g transform="translate(980 170)">
                    <rect x="-3" y="0" width="6" height="70" fill="#c9ccd2" />
                    <rect x="-24" y="-3" width="48" height="8" rx="3" fill="#F2C14E" />
                    {[-17, -9, 0, 9, 17].map((x) => <path d={`M${x} 5 Q${x / 2} 22 0 30`} stroke="#d5d9df" stroke-width="2" fill="none" />)}
                    <path d="M-26 30 L26 30 L19 45 L-19 45 Z" fill="#9aa0a8" />
                </g>
                {/* the disc's arc and the disc */}
                <path id="dgl-arc" d="M300 290 Q560 60 968 182" fill="none" stroke="#fff6c8" stroke-width="3" stroke-dasharray="2 12" stroke-linecap="round" opacity="0.85" />
                <g class="dgl-disc"><ellipse rx="14" ry="5" fill="#e8463a" stroke="#fff" stroke-width="1.5" /></g>
                {/* the course's sign */}
                <g transform="translate(610 200)">
                    <rect x="-2" y="0" width="4" height="40" fill="#4a2f1f" />
                    <rect x="-46" y="-22" width="92" height="26" rx="5" fill="#F2C14E" stroke="#23304d" stroke-width="2" />
                    <text x="0" y="-4" text-anchor="middle" font-family="Fredoka, Nunito, sans-serif" font-size="14" font-weight="600" fill="#23304d">HÅL 1 · PAR 3</text>
                </g>
            </svg>
            <div class="gl-folk gl-folk-l" style={{ left: '14%', bottom: '4%' }}>{props.looks.map((l) => <span class="gl-fig"><Figure look={l} size={TOUCH ? 50 : 64} /></span>)}</div>
        </>
    );
}

/** The wind on the course now: the town's, times its shelter. */
function courseWind(b: Board | null): { v: number; from: number } {
    return { v: environment.wind * (b?.wind ?? WIND_SHELTER), from: environment.windDirection };
}

/** The course: its map (fairways, tees, baskets, the wind's arrow), the facts, each hole's par and length. */
function Info(props: { board: Board | null }) {
    const b = props.board, holes = b?.holes ?? [];
    if (!b || !holes.length) return <p class="gl-muted">Det finns ingen bana i stan än.</p>;
    // as high as the course is long north to south, so eighteen holes aren't a knot in the middle
    const xs = holes.flatMap((h) => [h.tee.x, h.basket.x]), zs = holes.flatMap((h) => [h.tee.z, h.basket.z]), span = (v: number[]) => Math.max(...v) - Math.min(...v);
    const W = 320, H = Math.round(Math.max(210, Math.min(420, W * span(zs) / Math.max(1, span(xs))))), lines = courseMap(holes, W, H, 18), wind = courseWind(b);
    // the arrow points where the wind blows to (from + 180°), north up
    const to = wind.from + 180;
    return (
        <>
            <h3 class="gl-h" style={{ marginTop: 0 }}>{b.name}</h3>
            <svg class="dgl-map" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Banan">
                {lines.map((l) => <polyline points={l.pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="#9fd680" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity="0.85" />)}
                {lines.map((l) => {
                    const [tx, ty] = l.pts[0]!, [bx, by] = l.pts[l.pts.length - 1]!;
                    return (
                        <g>
                            <rect x={tx - 4} y={ty - 4} width="8" height="8" rx="1.5" fill="#d9dde2" />
                            <circle cx={bx} cy={by} r="7" fill="#F2C14E" stroke="#23304d" stroke-width="1.5" />
                            <text x={bx} y={by + 3.5} text-anchor="middle" font-size="9" font-weight="700" fill="#23304d" font-family="Nunito, sans-serif">{l.n}</text>
                        </g>
                    );
                })}
                <g transform={`translate(${W - 26} 26)`}>
                    <circle r="18" fill="#00000055" />
                    <text y="-21" text-anchor="middle" font-size="9" fill="#fff" font-family="Nunito, sans-serif">N</text>
                    {wind.v >= 0.3
                        ? <path d="M0 -12 L6 4 L0 0 L-6 4 Z" fill="#fff" transform={`rotate(${to.toFixed(0)})`} />
                        : <circle r="3" fill="#fff" />}
                </g>
            </svg>
            <div class="dgl-facts">
                <span class="dgl-fact"><b>{holes.length}</b><small>hål</small></span>
                <span class="dgl-fact"><b>{holes.reduce((s, h) => s + h.par, 0)}</b><small>par</small></span>
                <span class="dgl-fact"><b>{holes.reduce((s, h) => s + h.length, 0)} m</b><small>lång</small></span>
                <span class="dgl-fact"><b>{wind.v.toFixed(1).replace('.', ',')} m/s</b><small>{windWord(wind.v)}{wind.v >= 0.3 ? ` från ${windFrom(wind.from)}` : ''}</small></span>
            </div>
            <div class="dgl-holes">{holes.map((h) => <span><b>{h.n}</b>{h.length} m</span>)}</div>
            <p class="gl-muted">Sex discar i bagen, vinden från Älmhults väder just nu. Ensam eller upp till {boardMax('discgolf')}; andra kan hoppa in från nästa hål.</p>
        </>
    );
}

registerLobby({
    kind: 'discgolf',
    title: 'Discgolf',
    tagline: 'Genom skogen vid Haganäs',
    theme: { bg: '#143222', panel: '#1f4a35', accent: '#F2C14E', accentInk: '#23304d', accentEdge: '#b88a1f', ink: '#F6EFE4' },
    Art,
    Info,
    spec: (b) => (b ? boardSpec(b) : { icon: '🥏', title: 'Discgolf', sub: '', max: boardMax('discgolf'), min: 1, open: 'Spela', openKey: false, hostEnds: false, alone: '', about: '' }),
    words: { solo: 'Spela ensam nu', host: 'Ny runda', quick: 'Hoppa in', session: 'runda', none: 'Ingen spelar just nu: starta en runda' },
    most: boardMax('discgolf'),
});

