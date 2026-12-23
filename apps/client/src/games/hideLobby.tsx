// Kurragömma's own lobby (GameLobby.tsx draws the screen): a summer evening in town, the seeker
// counting at a lamp post with eyes covered while the others peek out from behind a hedge, a shed
// and a big oak; the rules as three steps. Our own drawing (SVG), nothing to load.
import { HIDE_MAX, type CharacterLook } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { Figure } from './figure.tsx';
import { hideSpec } from './lobbyRules.ts';
import { registerLobby } from './lobbyScreen.ts';

function Art(props: { looks: CharacterLook[] }) {
    const [seeker, ...hiders] = props.looks;
    return (
        <>
            <svg class="gl-art" viewBox="0 0 1200 320" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
                <defs>
                    <linearGradient id="khl-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b1f4a" /><stop offset="0.65" stop-color="#7a4f8f" /><stop offset="1" stop-color="#ff9f6e" /></linearGradient>
                    <radialGradient id="khl-lamp"><stop offset="0" stop-color="#ffe7a8" stop-opacity="0.85" /><stop offset="1" stop-color="#ffe7a8" stop-opacity="0" /></radialGradient>
                </defs>
                <rect width="1200" height="320" fill="url(#khl-sky)" />
                {[[300, 110], [460, 90], [700, 100], [760, 60], [930, 95], [1150, 80], [560, 70], [380, 130]].map(([x, y]) => <circle class="khl-star" cx={x} cy={y} r="2" fill="#fff6dc" />)}
                <circle cx="1010" cy="120" r="24" fill="#fff3c4" />
                <circle cx="1020" cy="114" r="22" fill="#5d3f7c" opacity="0.9" />
                {/* the houses along the street: red and yellow, white trim, lit windows */}
                {[[20, '#b5483a'], [180, '#e0b34a'], [400, '#6f8fb5'], [1050, '#b5483a']].map(([x, c]) => (
                    <g transform={`translate(${x} 150)`}>
                        <rect x="0" y="30" width="130" height="90" fill={c as string} />
                        <path d="M-8 32 L65 -14 L138 32 Z" fill="#3b2c3e" />
                        <rect x="18" y="52" width="24" height="26" fill="#ffd77a" stroke="#fff" stroke-width="3" />
                        <rect x="88" y="52" width="24" height="26" fill="#ffd77a" stroke="#fff" stroke-width="3" />
                        <rect x="52" y="78" width="24" height="42" fill="#5a3a2e" stroke="#fff" stroke-width="3" />
                    </g>
                ))}
                <path d="M0 268 H1200 V320 H0 Z" fill="#3e6b3a" />
                <path d="M0 268 H1200 V276 H0 Z" fill="#2e5230" />
                {/* the big oak, a hider peeking out behind it */}
                <g transform="translate(840 270)">
                    <g class="khl-peek"><circle cx="34" cy="-60" r="12" fill="#f3c9a5" /><circle cx="30" cy="-62" r="1.8" fill="#2a2320" /></g>
                    <rect x="-16" y="-110" width="32" height="110" fill="#5a3a24" />
                    <circle cx="0" cy="-140" r="70" fill="#2f5e34" /><circle cx="-50" cy="-110" r="40" fill="#2f5e34" /><circle cx="52" cy="-112" r="42" fill="#355f38" />
                </g>
                {/* the hedge, another hider's head over it */}
                <g transform="translate(900 270)">
                    <g class="khl-peek khl-peek2"><circle cx="70" cy="-44" r="11" fill="#c98c5e" /><circle cx="66" cy="-46" r="1.8" fill="#2a2320" /></g>
                    <rect x="0" y="-40" width="160" height="40" rx="18" fill="#28502c" />
                </g>
                {/* the lamp post the seeker counts at */}
                <circle cx="640" cy="150" r="60" fill="url(#khl-lamp)" />
                <rect x="636" y="150" width="8" height="120" fill="#2e2b38" />
                <path d="M624 150 L656 150 L650 136 L630 136 Z" fill="#2e2b38" />
                <circle cx="640" cy="153" r="6" fill="#ffe7a8" />
                <text class="khl-count" x="655" y="212" font-family="Fredoka, Nunito, sans-serif" font-size="22" font-weight="600" fill="#fff6dc" transform="rotate(-8 655 212)">…28, 29, 30!</text>
            </svg>
            {seeker && <div class="gl-folk" style={{ left: '47%', bottom: '4%' }}><span class="gl-fig"><Figure look={seeker} size={TOUCH ? 48 : 60} /></span></div>}
            <div class="gl-folk gl-folk-r" style={{ right: '4%', bottom: '4%' }}>{hiders.slice(0, 3).map((l) => <span class="gl-fig"><Figure look={l} size={TOUCH ? 42 : 54} /></span>)}</div>
        </>
    );
}

function Info() {
    return (
        <>
            <h3 class="gl-h" style={{ marginTop: 0 }}>Så leker ni</h3>
            <ol class="khl-steps">
                <li><i>1</i><span><b>Samla gänget.</b> Den som startar är värd och lyser i stan, så att andra hittar dit. Minst två, högst {HIDE_MAX}.</span></li>
                <li><i>2</i><span><b>En räknar till 30</b> med blundande skärm, utsedd på måfå. Alla andra springer och gömmer sig i stan.</span></li>
                <li><i>3</i><span><b>Leta i 3 minuter.</b> Gå fram till någon för att hitta den. Hittar räknaren alla vinner hen, annars de gömda.</span></li>
            </ol>
            <p class="gl-muted">Under leken syns du inte på kartan, chatten är stängd och det går inte att flyga eller hoppa.</p>
        </>
    );
}

registerLobby({
    kind: 'kurragomma',
    title: 'Kurragömma',
    tagline: 'En räknar, de andra gömmer sig i stan',
    theme: { bg: '#241a3d', panel: '#35295a', accent: '#ff8a5b', accentInk: '#2b1530', accentEdge: '#c25a33', ink: '#fdf3ff' },
    Art,
    Info,
    spec: () => hideSpec(),
    words: { solo: '', host: 'Ny lek', quick: 'Gå med i en lek', session: 'lek', none: 'Ingen leker just nu: starta en lek' },
    most: HIDE_MAX,
});
