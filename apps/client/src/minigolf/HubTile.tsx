// Bangolf's tile in "Alla spel" (games/Hub.tsx): its own art, and a jump to the course's door. It
// has no lobby: a round is your own, so the tile takes you there (as the map's ⛳ does).
import { TOUCH } from '../device.ts';
import { jumpWait, teleport } from '../state.ts';
import { busy, playing } from '../games/state.ts';
import { closeHub } from '../games/Hub.tsx';
import { hub } from '../games/hub.ts';
import { COURSE_SPOTS } from './places.ts';
import { mini } from './store.ts';

/** The picture: a lane under the cellar's ceiling lights, a windmill, the flag, a ball on its way. */
function Art() {
    return (
        <svg viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true">
            <defs>
                <linearGradient id="mg-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2f5e" /><stop offset="1" stop-color="#5a3f73" /></linearGradient>
                <radialGradient id="mg-glow" cx="0.5" cy="0" r="0.8"><stop offset="0" stop-color="#fff6c8" stop-opacity="0.55" /><stop offset="1" stop-color="#fff6c8" stop-opacity="0" /></radialGradient>
            </defs>
            <rect width="400" height="150" fill="url(#mg-wall)" />
            <rect y="62" width="400" height="5" fill="#2f6fb0" /><rect y="67" width="400" height="3" fill="#f2c14e" /><rect y="70" width="400" height="2" fill="#e0503a" />
            {[70, 200, 330].map((x) => <g><rect x={x - 28} y="0" width="56" height="7" fill="#fffbe8" /><ellipse cx={x} cy="8" rx="80" ry="60" fill="url(#mg-glow)" /></g>)}
            <polygon points="0,150 400,150 400,96 0,96" fill="#24523f" />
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
            <polygon points="214,72 234,78 214,84" fill="#ff5aa5" />
            <ellipse cx="214" cy="107" rx="7" ry="2.5" fill="#15181c" />
            <path d="M150 140 Q 175 118 206 108" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="3 5" opacity="0.8" />
            <circle cx="150" cy="140" r="5" fill="#ff5aa5" stroke="#fff" stroke-width="1" />
        </svg>
    );
}

/** Jump to the course's door. */
function go() {
    const c = COURSE_SPOTS[0];
    if (!c) return;
    if (busy()) { hub.note = playing() ? 'Inga hopp under kurragömma' : 'Inga hopp under spelet'; return; }
    if (jumpWait() > 0) { hub.note = 'Ett hopp i sekunden: försök igen strax'; return; }
    teleport(c.x, c.z, c.yaw, 'spot');
    closeHub();
}

export function MinigolfTile(p: { index: number }) {
    if (!COURSE_SPOTS.length) return null;
    const here = mini.inside || mini.playing;
    return (
        <button class="hub-tile" data-kind="bangolf" style={{ '--gl-bg': '#2a1f45', '--gl-accent': '#ff8fc4' }} onClick={here ? closeHub : go}>
            <span class="hub-tile-art"><Art /></span>
            <span class="hub-tile-text">
                <b>Bangolf</b>
                <small>18 hål i Haganässkolans källare</small>
                <span class={mini.playing ? 'hub-live' : 'hub-quiet'}>{mini.playing ? `● Du spelar hål ${mini.hole + 1}` : 'Spela när du vill, ingen kö'}</span>
            </span>
            <span class="hub-tile-go">{here ? 'Tillbaka till banan' : 'Gå dit'}{TOUCH ? '' : ` (${p.index + 1})`} ›</span>
        </button>
    );
}

/** The tile's key in "Alla spel" (the number after the lobbies'). */
export const minigolfGo = () => (mini.inside || mini.playing ? closeHub() : go());
