// The title screen's Älmhult, painted in the Kuller style: forest hills, Möckeln, the water tower
// with its "Regndans", the station and wooden houses in falurött and smörgul, a train on the
// embankment, a bus on the street, a deer and a rabbit on the lawn, jackdaws and a plane overhead. One SVG; it moves with
// CSS alone (title.css). Its colours are custom properties (`--c-red` …, sky.ts `palette`) that the
// title screen sets for the hour and the weather it is in Älmhult, so nothing here re-renders.
//
// The picture is 1600 × 900 and fills the screen from the bottom (xMidYMax slice): a phone sees
// the middle, roughly x 600..1000, so the water tower, the station, the deer and the rabbit stand there.
import { component } from 'sigx';

/** A small steady random sequence: the same town every time. */
function rng(seed: number) {
    let s = seed >>> 0;
    return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const HORIZON = 668;     // where the houses stand
const r1 = (v: number) => Math.round(v * 10) / 10;

/** A forest ridge: rolling ground with pine tips on it, filled down to `base`. */
function ridge(seed: number, y0: number, wave: number, step: number, hMin: number, hMax: number, base = 700): string {
    const r = rng(seed);
    const y = (x: number) => y0 + wave * Math.sin(x / 190 + seed) + wave * 0.45 * Math.sin(x / 67 + seed * 2);
    let d = `M -120 ${base} L -120 ${r1(y(-120))}`;
    for (let x = -120; x < 1720;) {
        const w = step * (0.7 + r() * 0.6), h = hMin + r() * (hMax - hMin);
        d += ` L ${r1(x + w / 2)} ${r1(y(x + w / 2) - h)} L ${r1(x + w)} ${r1(y(x + w))}`;
        x += w * (0.55 + r() * 0.3);
    }
    return d + ` L 1720 ${base} Z`;
}

type HouseSpec = { x: number; w: number; h: number; roof: number; wall: string; roofCol: string; seed: number; chimney?: boolean };

/** A gabled wooden house: walls, roof (with snow on it), windows that light at night, a door. */
function house(p: HouseSpec) {
    const r = rng(p.seed), top = HORIZON - p.h, tip = top - p.roof, ex = 7;
    const cols = Math.max(1, Math.floor((p.w - 10) / 22)), rows = Math.max(1, Math.floor((p.h - 14) / 26));
    const gap = (p.w - cols * 10) / (cols + 1);
    const wins = [];
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
        if (i === rows - 1 && j === Math.floor(cols / 2) && cols > 1) continue;   // the door's place
        const lit = r() < 0.6;
        wins.push(<rect x={r1(p.x + gap + j * (10 + gap))} y={top + 10 + i * 26} width={10} height={13} rx={1.5} class={lit ? 'f-win' : 'f-glass'} />);
    }
    const dx = cols > 1 ? p.x + gap + Math.floor(cols / 2) * (10 + gap) - 1 : p.x + p.w / 2 - 6;
    const sx = p.x + p.w * 0.72, sTop = tip + p.roof * 0.35;
    return (
        <g>
            {p.chimney && <>
                <rect x={sx} y={sTop - 16} width={9} height={24} class="f-roof" />
                <g class="ti-smoke" style={{ animationDelay: `${-(p.seed % 7)}s` }}>
                    <circle cx={sx + 5} cy={sTop - 22} r={5} class="f-cloud" />
                    <circle cx={sx + 10} cy={sTop - 32} r={7} class="f-cloud" />
                </g>
            </>}
            <rect x={p.x} y={top} width={p.w} height={p.h + 2} rx={2} class={`f-${p.wall}`} />
            <path d={`M ${p.x - ex} ${top + 1} L ${p.x + p.w / 2} ${tip} L ${p.x + p.w + ex} ${top + 1} Z`} class={`f-${p.roofCol} rounded`} />
            <path d={`M ${r1(p.x + p.w / 2 - (p.w / 2 + ex) * 0.6)} ${r1(tip + p.roof * 0.6)} L ${p.x + p.w / 2} ${tip} L ${r1(p.x + p.w / 2 + (p.w / 2 + ex) * 0.6)} ${r1(tip + p.roof * 0.6)} Q ${p.x + p.w / 2} ${r1(tip + p.roof * 0.42)} ${r1(p.x + p.w / 2 - (p.w / 2 + ex) * 0.6)} ${r1(tip + p.roof * 0.6)} Z`} class="f-snow snowy rounded" />
            {wins}
            <rect x={r1(dx)} y={HORIZON - 18} width={12} height={20} rx={2} class="f-ink" />
        </g>
    );
}

// Älmhult along the embankment, west to east as seen from the south (left = east)
const HOUSES: HouseSpec[] = [
    { x: 40, w: 70, h: 52, roof: 30, wall: 'red', roofCol: 'roof', seed: 3, chimney: true },
    { x: 130, w: 58, h: 44, roof: 26, wall: 'white', roofCol: 'roofred', seed: 4 },
    { x: 205, w: 84, h: 66, roof: 34, wall: 'yellow', roofCol: 'roof', seed: 5, chimney: true },
    { x: 310, w: 62, h: 46, roof: 28, wall: 'red', roofCol: 'roof', seed: 6 },
    { x: 395, w: 76, h: 58, roof: 30, wall: 'blue', roofCol: 'roof', seed: 7, chimney: true },
    { x: 490, w: 60, h: 48, roof: 26, wall: 'white', roofCol: 'roofred', seed: 8 },
    { x: 732, w: 66, h: 52, roof: 30, wall: 'red', roofCol: 'roof', seed: 9, chimney: true },
    { x: 1120, w: 70, h: 54, roof: 30, wall: 'white', roofCol: 'roofred', seed: 10, chimney: true },
    { x: 1208, w: 60, h: 44, roof: 26, wall: 'red', roofCol: 'roof', seed: 11 },
    { x: 1300, w: 80, h: 62, roof: 32, wall: 'yellow', roofCol: 'roofred', seed: 12, chimney: true },
    { x: 1400, w: 64, h: 50, roof: 28, wall: 'moss', roofCol: 'roof', seed: 13 },
    { x: 1490, w: 76, h: 56, roof: 30, wall: 'red', roofCol: 'roof', seed: 14, chimney: true },
];

/**
 * Älmhults vattentorn (Östra Esplanaden, 1965, about 50 m), as it looks in a photo of May 2026: a
 * stout white round shaft, a band of windows, then the drum, hardly wider, with a white lip under it,
 * another band of windows and a white rim above, masts on the roof. The drum's ribbed cladding is
 * painted with Arne Persson's "Regndans": blue dancers on ochre, their wide, curving arms reaching
 * out like stars, each over one big rust-red circle that the arms cut into wedges, and a few mint
 * strokes. Drawn shorter than life to
 * fit the picture. At night a red light shows on the top.
 */
const TOWER = { cx: 640, dw: 86, top: HORIZON - 288, drumH: 40 };

/**
 * "Regndans" laid round the drum. Each dancer is drawn flat in units of the drum's height (u across,
 * v down, 0..1) and then wrapped onto the cylinder, so the ones at the sides narrow as they turn away.
 */
const regndans = () => {
    const { cx, dw, top, drumH } = TOWER, R = dw / 2, drumTop = top + 16;
    const N = 6, perH = drumH / R;                           // six dancers round; radians per drum height
    const at = (k: number, u: number, v: number): [number, number] => {
        const th = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, k * (2 * Math.PI / N) + 0.1 + u * perH));
        return [r1(cx + R * Math.sin(th)), r1(drumTop + v * drumH)];
    };
    const ring = (pts: [number, number][]) => `M ${pts.map((p) => p.join(' ')).join(' L ')} Z`;
    const circle = (k: number, u: number, v: number, r: number) => ring(Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2;
        return at(k, u + Math.cos(a) * r, v + Math.sin(a) * r);
    }));
    // a wide curving stroke from (u0, v0) through the pull of (uc, vc) to (u1, v1), w across
    const arm = (k: number, u0: number, v0: number, uc: number, vc: number, u1: number, v1: number, w: number) => {
        const left: [number, number][] = [], right: [number, number][] = [];
        for (let i = 0; i <= 10; i++) {
            const t = i / 10, s = 1 - t;
            const u = s * s * u0 + 2 * s * t * uc + t * t * u1, v = s * s * v0 + 2 * s * t * vc + t * t * v1;
            let du = 2 * s * (uc - u0) + 2 * t * (u1 - uc), dv = 2 * s * (vc - v0) + 2 * t * (v1 - vc);
            const n = Math.hypot(du, dv) || 1; du /= n; dv /= n;
            left.push(at(k, u - dv * w / 2, v + du * w / 2));
            right.unshift(at(k, u + dv * w / 2, v - du * w / 2));
        }
        return ring([...left, ...right]);
    };
    const rust: string[] = [], blue: string[] = [], mint: string[] = [];
    for (let k = -2; k <= 2; k++) {
        const c = k % 2 === 0 ? 0.56 : 0.5;                  // where the dancer's middle is: they bob
        rust.push(circle(k, 0, c, 0.46));                    // one big circle behind the middle, cut by the arms
        blue.push(
            arm(k, 0, c, 0.06, 0.32, 0, -0.1, 0.2),          // up, through the top circle
            arm(k, 0, c, -0.32, c - 0.08, -0.4, -0.1, 0.19),   // up and out to the left, then up
            arm(k, 0, c, 0.36, c - 0.04, 0.44, -0.1, 0.19),    // up and out to the right, then up
            arm(k, 0, c, -0.12, c + 0.3, -0.46, 1.1, 0.2),   // down to the left
            arm(k, 0, c, 0.14, c + 0.32, 0.42, 1.1, 0.19),     // down to the right
        );
        mint.push(arm(k, 0.42, c + 0.36, 0.47, c + 0.26, 0.5, c + 0.16, 0.045));
    }
    const ribs = Array.from({ length: 29 }, (_, i) => {
        const x = r1(cx + R * Math.sin(((i - 14) / 14) * Math.PI / 2 * 0.97));
        return `M ${x} ${drumTop} V ${drumTop + drumH}`;
    }).join(' ');
    return { drumTop, rust: rust.join(' '), blue: blue.join(' '), mint: mint.join(' '), ribs };
};
const DANS = regndans();

const waterTower = () => {
    const { cx, dw, top, drumH } = TOWER, drumTop = DANS.drumTop;
    const sw = 76, base = 82, lipY = drumTop + drumH - 1, bandTop = lipY + 5, shaftTop = bandTop + 11;
    const mull = (y: number, h: number, w: number) => Array.from({ length: 8 }, (_, i) => (
        <rect x={r1(cx - w / 2 + 2 + i * ((w - 4) / 8))} y={y + 1.5} width={r1((w - 4) / 8 - 2)} height={h - 3} rx={0.8} class={i === 2 || i === 5 ? 'f-win' : 'f-glass'} />
    ));
    const ribs = Array.from({ length: 13 }, (_, i) => {
        const f = Math.sin(((i - 6) / 6) * Math.PI / 2 * 0.95) / 2;
        return `M ${r1(cx + f * sw)} ${shaftTop + 2} L ${r1(cx + f * base)} ${HORIZON}`;
    }).join(' ');
    return (
        <g>
            {/* masts and the obstruction light */}
            <path d={`M ${cx - 6} ${top + 1} V ${top - 32} M ${cx + 16} ${top + 1} V ${top - 16} M ${cx - 24} ${top + 1} V ${top - 10} M ${cx - 12} ${top - 22} H ${cx}`} class="s-ink" />
            <rect x={cx + 1} y={top - 8} width={8} height={8} rx={2} class="f-ink" />
            <circle cx={cx - 6} cy={top - 34} r={3} class="ti-beacon" />
            {/* the white rim, the windows above the drum */}
            <rect x={cx - dw / 2 + 4} y={top} width={dw - 8} height={6} rx={2} class="f-white" />
            <rect x={cx - dw / 2 + 5} y={top + 6} width={dw - 10} height={drumTop - top - 6} class="f-white" />
            {mull(top + 6, drumTop - top - 6, dw - 10)}
            {/* the drum: "Regndans" on ribbed ochre */}
            <clipPath id="ti-drum"><rect x={cx - dw / 2} y={drumTop} width={dw} height={drumH} rx={3} /></clipPath>
            <g clip-path="url(#ti-drum)">
                <rect x={cx - dw / 2} y={drumTop} width={dw} height={drumH} class="f-ochre" />
                <path d={DANS.rust} class="f-rust" />
                <path d={DANS.mint} class="f-mint" />
                <path d={DANS.blue} class="f-rain" />
                <path d={DANS.ribs} class="ti-ribs" />
                <rect x={cx + dw / 2 - 20} y={drumTop} width={20} height={drumH} class="ti-shade" />
                <rect x={cx - dw / 2} y={drumTop} width={8} height={drumH} class="ti-shade" />
            </g>
            {/* the white lip under it, the windows below, and the shaft */}
            <rect x={cx - dw / 2 - 2} y={lipY} width={dw + 4} height={5} rx={2.5} class="f-white" />
            <rect x={cx - sw / 2 + 2} y={bandTop} width={sw - 4} height={shaftTop - bandTop} class="f-white" />
            {mull(bandTop, shaftTop - bandTop, sw - 4)}
            <path d={`M ${cx - base / 2} ${HORIZON + 2} L ${cx - sw / 2} ${shaftTop} H ${cx + sw / 2} L ${cx + base / 2} ${HORIZON + 2} Z`} class="f-white" />
            <path d={ribs} class="ti-ribs" />
            <path d={`M ${cx + sw / 2 - 16} ${shaftTop} H ${cx + sw / 2} L ${cx + base / 2} ${HORIZON + 2} H ${cx + base / 2 - 17} Z`} class="ti-shade" />
            <rect x={cx - 7} y={HORIZON - 22} width={14} height={24} rx={2} class="f-ink" />
            {[0, 1, 2].map((i) => <rect x={cx + 14 + i * 5} y={HORIZON - 30} width={3} height={8} rx={0.6} class="f-glass" />)}
        </g>
    );
};

/** The station: a long yellow building with a canopy, its clock and the town's name. */
const station = (x: number) => (
    <g>
        <rect x={x} y={HORIZON - 64} width={250} height={66} rx={3} class="f-yellow" />
        <path d={`M ${x - 10} ${HORIZON - 63} L ${x + 22} ${HORIZON - 100} L ${x + 228} ${HORIZON - 100} L ${x + 260} ${HORIZON - 63} Z`} class="f-roofred rounded" />
        <path d={`M ${x + 22} ${HORIZON - 100} L ${x + 228} ${HORIZON - 100} L ${x + 240} ${HORIZON - 86} Q ${x + 125} ${HORIZON - 80} ${x + 10} ${HORIZON - 86} Z`} class="f-snow snowy" />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => i === 3 ? null : <path d={`M ${x + 18 + i * 32} ${HORIZON - 22} v -22 a 8 8 0 0 1 16 0 v 22 Z`} class={i % 3 === 1 ? 'f-glass' : 'f-win'} />)}
        <rect x={x + 112} y={HORIZON - 34} width={26} height={36} rx={3} class="f-ink" />
        <rect x={x + 72} y={HORIZON - 62} width={106} height={20} rx={5} class="f-ink" />
        <text x={x + 125} y={HORIZON - 47.5} class="ti-sign">ÄLMHULT</text>
        <circle cx={x + 125} cy={HORIZON - 86} r={10} class="f-white" />
        <path d={`M ${x + 125} ${HORIZON - 92} V ${HORIZON - 86} L ${x + 130} ${HORIZON - 83}`} class="s-ink" />
        {/* the platform canopy */}
        <rect x={x - 70} y={HORIZON - 40} width={60} height={6} rx={3} class="f-red" />
        <rect x={x - 44} y={HORIZON - 34} width={5} height={36} class="f-ink" />
        <rect x={x + 262} y={HORIZON - 40} width={70} height={6} rx={3} class="f-red" />
        <rect x={x + 294} y={HORIZON - 34} width={5} height={36} class="f-ink" />
    </g>
);

/** A train of three cars, its nose to the left: it runs in from the right of the picture. */
const train = () => (
    <g class="ti-train">
        <g class="ti-bob">
            {[0, 1, 2].map((i) => {
                const x = i * 158;
                return (
                    <g>
                        <path d={i === 0 ? `M ${x + 26} 632 H ${x + 150} V 676 H ${x} V 662 Q ${x} 632 ${x + 26} 632 Z` : `M ${x + 6} 632 H ${x + 150} V 676 H ${x} V 638 Q ${x} 632 ${x + 6} 632 Z`} class="f-white" />
                        <rect x={x} y={662} width={150} height={7} class="f-red" />
                        {[0, 1, 2, 3, 4].map((k) => <rect x={x + (i === 0 ? 34 : 14) + k * 24} y={641} width={16} height={13} rx={3} class="f-win" />)}
                        {i === 0 && <path d={`M ${x + 6} 656 Q ${x + 8} 640 ${x + 26} 640 V 656 Z`} class="f-glass" />}
                        <circle cx={x + 24} cy={678} r={5} class="f-ink" />
                        <circle cx={x + 126} cy={678} r={5} class="f-ink" />
                    </g>
                );
            })}
            <circle cx={5} cy={667} r={3} class="f-yellow ti-lamp" />
        </g>
    </g>
);

/** Town bus line 1 on the near lane, driving left to right. */
const bus = () => (
    <g class="ti-bus">
        <rect x={0} y={748} width={150} height={50} rx={10} class="f-moss" />
        <rect x={0} y={786} width={150} height={6} class="f-ink" />
        {[0, 1, 2, 3].map((k) => <rect x={16 + k * 26} y={757} width={20} height={18} rx={3} class="f-win" />)}
        <path d={'M 124 757 H 140 Q 147 757 147 766 V 784 H 124 Z'} class="f-glass" />
        <rect x={108} y={760} width={12} height={30} rx={2} class="f-glass" />
        <rect x={20} y={744} width={40} height={6} rx={3} class="f-ink" />
        <text x={36} y={749} class="ti-busno">1</text>
        {[32, 118].map((cx) => <g class="ti-wheel" style={{ transformOrigin: `${cx}px 798px` }}><circle cx={cx} cy={798} r={11} class="f-ink" /><circle cx={cx} cy={798} r={4} class="f-walk" /><rect x={cx - 1} y={789} width={2} height={6} class="f-walk" /></g>)}
        <circle cx={147} cy={782} r={3.5} class="f-yellow ti-lamp" />
    </g>
);

/** A roe deer grazing on the lawn. */
const deer = (x: number, y: number) => (
    <g class="ti-deer" transform={`translate(${x} ${y})`}>
        {[-12, -5, 10, 15].map((dx) => <rect x={dx} y={-14} width={3.4} height={18} rx={1.5} class="f-trunk" />)}
        <ellipse cx={2} cy={-18} rx={21} ry={10} class="f-trunk" />
        <ellipse cx={-17} cy={-20} rx={5} ry={6} class="f-white" />
        <g class="ti-deer-head">
            <path d="M 14 -22 Q 24 -36 28 -40 L 34 -36 Q 26 -26 20 -16 Z" class="f-trunk" />
            <ellipse cx={33} cy={-41} rx={8} ry={5.5} class="f-trunk" />
            <path d="M 28 -45 l -5 -9 l 7 5 Z" class="f-trunk ti-ear" />
            <circle cx={35} cy={-42} r={1.3} class="f-ink" />
            <circle cx={40.5} cy={-40} r={1.6} class="f-ink" />
        </g>
    </g>
);

/** A rabbit that hops on the spot now and then. */
const rabbit = (x: number, y: number) => (
    <g transform={`translate(${x} ${y})`}>
        <g class="ti-rabbit">
            <ellipse cx={0} cy={-7} rx={9} ry={7} class="f-walk" />
            <circle cx={8} cy={-12} r={4.6} class="f-walk" />
            <ellipse cx={7} cy={-21} rx={1.8} ry={6} class="f-walk" transform="rotate(-12 7 -21)" />
            <ellipse cx={10} cy={-20} rx={1.8} ry={6} class="f-walk" transform="rotate(10 10 -20)" />
            <circle cx={-9} cy={-8} r={3} class="f-white" />
            <circle cx={10} cy={-13} r={0.9} class="f-ink" />
        </g>
    </g>
);

const pine = (x: number, y: number, s: number) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
        <rect x={-4} y={-14} width={8} height={16} class="f-trunk" />
        <path d="M -30 -12 L 0 -56 L 30 -12 Z M -24 -40 L 0 -84 L 24 -40 Z M -17 -68 L 0 -108 L 17 -68 Z" class="f-forest rounded" />
        <path d="M -11 -96 L 0 -108 L 11 -96 Q 0 -100 -11 -96 Z M -15 -72 L 0 -84 L 15 -72 Q 0 -77 -15 -72 Z M -21 -44 L 0 -56 L 21 -44 Q 0 -49 -21 -44 Z" class="f-snow snowy" />
    </g>
);

const birch = (x: number, y: number, s: number) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
        <rect x={-4} y={-92} width={8} height={94} rx={3} class="f-white" />
        {[-80, -62, -40, -18].map((dy, i) => <rect x={i % 2 ? -4 : 0} y={dy} width={4} height={2.4} class="f-ink" />)}
        <g class="ti-crown leafy">
            <circle cx={0} cy={-104} r={26} class="f-moss" />
            <circle cx={-20} cy={-86} r={18} class="f-moss" />
            <circle cx={20} cy={-88} r={19} class="f-moss" />
        </g>
        <path d="M 0 -60 L -22 -96 M 0 -70 L 20 -100 M 0 -88 L -6 -118 M 0 -80 L 12 -112" class="s-trunk bare" />
    </g>
);

/** A street lamp; its light shows when it is dark. */
const lamp = (x: number) => (
    <g>
        <ellipse cx={x + 14} cy={850} rx={44} ry={9} class="ti-pool" />
        <rect x={x - 2.5} y={760} width={5} height={90} rx={2} class="f-ink" />
        <path d={`M ${x} 762 q 2 -10 14 -10`} class="s-ink thick" />
        <rect x={x + 8} y={750} width={20} height={6} rx={3} class="f-ink" />
        <circle cx={x + 18} cy={760} r={26} class="ti-halo" />
        <ellipse cx={x + 18} cy={757} rx={7} ry={3} class="f-win" />
    </g>
);

const cloud = (x: number, y: number, s: number, delay: number, dur: number) => (
    <g class="ti-cloud" style={{ animationDelay: `${delay}s`, animationDuration: `${dur}s` }}>
        <g transform={`translate(${x} ${y}) scale(${s})`}>
            <path d="M -60 0 Q -64 -26 -36 -26 Q -30 -52 0 -48 Q 24 -66 44 -40 Q 74 -42 70 -14 Q 84 0 62 4 H -52 Q -70 4 -60 0 Z" class="f-cloud" />
        </g>
    </g>
);

const STARS = (() => {
    const r = rng(42);
    return Array.from({ length: 70 }, () => ({ x: r() * 1600, y: r() * 470, s: 0.6 + r() * 1.5, d: r() * 5 }));
})();

const FAR = ridge(1, 590, 14, 26, 18, 34);
const NEAR = ridge(2, 618, 10, 20, 14, 30);

export type SceneRefs = { sun: SVGGElement | null; moon: SVGGElement | null; moonShade: SVGCircleElement | null };

export const Scene = component<{ refs: SceneRefs }>((ctx) => {
    const refs = ctx.props.refs;
    return () => (
        <svg class="ti-scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
            <defs>
                <radialGradient id="ti-glow"><stop offset="0" stop-color="#FFE3A8" stop-opacity="0.9" /><stop offset="1" stop-color="#FFB85C" stop-opacity="0" /></radialGradient>
                <radialGradient id="ti-sunglow"><stop offset="0" stop-color="#FFF4D6" stop-opacity="0.75" /><stop offset="1" stop-color="#FFE0A0" stop-opacity="0" /></radialGradient>
                <linearGradient id="ti-trail" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.85" /><stop offset="1" stop-color="#fff" stop-opacity="0" /></linearGradient>
                <mask id="ti-moonmask"><circle cx={0} cy={0} r={18} fill="#fff" /><circle ref={(el: SVGCircleElement) => { refs.moonShade = el; }} cx={-12} cy={-3} r={18} fill="#000" /></mask>
            </defs>

            <g class="ti-layer ti-l0">
                <g class="ti-stars">
                    {STARS.map((s) => <circle cx={r1(s.x)} cy={r1(s.y)} r={r1(s.s)} class="ti-star" style={{ animationDelay: `${r1(-s.d)}s` }} />)}
                </g>
                <g ref={(el: SVGGElement) => { refs.sun = el; }} class="ti-sun">
                    <circle r={110} fill="url(#ti-sunglow)" />
                    <circle r={34} fill="#FFE9A8" />
                </g>
                <g ref={(el: SVGGElement) => { refs.moon = el; }} class="ti-moon">
                    <circle r={40} fill="url(#ti-sunglow)" opacity="0.35" />
                    <circle r={18} fill="#F6EFE4" mask="url(#ti-moonmask)" />
                </g>
                <g class="ti-plane">
                    <path d="M 0 0 H 520" stroke="url(#ti-trail)" stroke-width="3" stroke-linecap="round" />
                    <path d="M -14 0 Q -14 -3 -8 -3 H 10 L 16 -8 H 19 L 17 -2 Q 18 2 12 2 H -8 Q -14 2 -14 0 Z M -2 0 L 6 8 H 10 L 6 0 Z" fill="#F6EFE4" />
                </g>
                {cloud(200, 170, 1.2, -10, 150)}
                {cloud(700, 110, 0.9, -70, 190)}
                {cloud(1100, 220, 1.5, -40, 170)}
                {cloud(1450, 140, 1, -120, 210)}
                <g class="ti-birds">
                    {[[0, 0], [26, -12], [44, 8], [70, -4], [92, -18]].map(([x, y], i) => (
                        <path d={`M ${x - 9} ${y} q 5 -6 9 0 q 4 -6 9 0`} class="ti-bird" style={{ animationDelay: `${-i * 0.13}s` }} />
                    ))}
                </g>
            </g>

            <g class="ti-layer ti-l1">
                <path d={FAR} class="f-far" />
                <path d="M 1130 652 Q 1260 618 1450 622 Q 1640 626 1700 640 V 668 H 1100 Z" class="f-lake" />
                <g class="ti-shimmer">
                    <path d="M 1250 636 h 40 M 1330 644 h 60 M 1440 634 h 36 M 1520 648 h 50" />
                </g>
                <path d={NEAR} class="f-forest2" />
            </g>

            <g class="ti-layer ti-l2">
                {HOUSES.map(house)}
                {waterTower()}
                {station(830)}
                {/* the embankment and the track */}
                <rect x={-50} y={676} width={1700} height={18} class="f-gravel" />
                <rect x={-50} y={675} width={1700} height={3} class="f-ink" />
                {train()}
                <rect x={-50} y={692} width={1700} height={70} class="f-lawn" />
                <rect x={-50} y={692} width={1700} height={70} class="f-snow snowy-ground" />
                {pine(80, 760, 1.15)}
                {birch(250, 756, 1)}
                {pine(1270, 762, 1.3)}
                {birch(1370, 758, 1.1)}
                {pine(1530, 764, 0.95)}
                {deer(660, 748)}
                {rabbit(960, 752)}
            </g>

            <g class="ti-layer ti-l3">
                <rect x={-50} y={760} width={1700} height={80} class="f-road" />
                <rect x={-50} y={760} width={1700} height={80} class="f-snow snowy-road" />
                <path d="M -40 800 H 1640" class="ti-dash" />
                {bus()}
                <rect x={-50} y={836} width={1700} height={70} class="f-walk" />
                <rect x={-50} y={834} width={1700} height={6} class="f-gravel" />
                <rect x={-50} y={840} width={1700} height={70} class="f-snow snowy-ground" />
                {[150, 600, 1050, 1500].map(lamp)}
            </g>
        </svg>
    );
});
