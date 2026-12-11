// The screens along both edges of Hallandsvägen's bridge over the railway: frames leaning out from the
// deck, chain-link between them and frosted panes over the tracks, with yellow signs that warn of the
// wires. Also used by tile +0_-1, where they begin. See refs.md.
import { BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { HALLANDSBRON, bridgeHeight, deckPoint } from '@elmhood/protocol';
import { MeshBuilder, bar, type V3 } from '@elmhood/town-kit';

const FRAME = new Color('#b3aa9d'), YELLOW = new Color('#f2c21a'), BLACK = new Color('#1b1b1a'), BACK = new Color('#8a8d8e');
const BAY = 2;                       // m from frame to frame
const OUT = 0.95, LOW = -0.15, HIGH = 1.95;   // how far out they lean, and from where to where over the road
const PANES: [west: number, east: number] = [-46, 7];
const SIGNS = { n: [-44, -33, -22, -11, 0], s: [-46, -35, -24, -13, -2] };

/** A place on a screen: x on the bridge's axis, t from its foot (0) to its top (1), `off` towards the road. */
type At = (x: number, t: number, off?: number) => V3;

function edge(side: 1 | -1): At {
    const a = HALLANDSBRON.across, u0 = side > 0 ? a.south + 0.07 : a.north - 0.07, l = Math.hypot(OUT, HIGH - LOW);
    return (x, t, off = 0) => {
        const [px, pz] = deckPoint(HALLANDSBRON, x, u0 + side * (OUT * t - (off * (HIGH - LOW)) / l));
        return [px, bridgeHeight(HALLANDSBRON, x) + LOW + (HIGH - LOW) * t + (off * OUT) / l, pz];
    };
}

/** The screens from x0 to x1 (metres east), within a tile. */
export function bridgeScreens(x0: number, x1: number): { object: Group; dispose(): void } {
    const [end, west] = HALLANDSBRON.screens, east = end - ((end - west) % BAY), from = Math.max(x0, west), to = Math.min(x1, east);
    const m = new MeshBuilder(), wire: number[] = [], wireUv: number[] = [], pane: number[] = [];
    const quad = (out: number[], at: At, xa: number, xb: number, ta: number, tb: number, off: number) => {
        const [p, q, r, s] = [at(xa, ta, off), at(xb, ta, off), at(xb, tb, off), at(xa, tb, off)];
        out.push(...p, ...q, ...r, ...p, ...r, ...s);
    };
    for (const side of [-1, 1] as const) {
        const at = edge(side), rail = side > 0 ? HALLANDSBRON.across.southWalk - 0.12 : HALLANDSBRON.across.northWalk + 0.12;
        for (let k = Math.ceil((from - west) / BAY - 1e-6); west + k * BAY <= to + 1e-6; k++) {
            const x = west + k * BAY;
            bar(m, at(x, 0), at(x, 1.02), 0.045, FRAME, 4);
            // tied to the railing
            const [rx, rz] = deckPoint(HALLANDSBRON, x, rail);
            bar(m, [rx, bridgeHeight(HALLANDSBRON, x) + 0.9, rz], at(x, 0.3), 0.02, FRAME);
        }
        for (let x = from; x < to - 1e-6;) {
            const next = Math.min(to, west + (Math.floor((x - west) / BAY + 1e-6) + 1) * BAY);
            bar(m, at(x, 0.985, 0.05), at(next, 0.985, 0.05), 0.04, FRAME, 4);
            quad(wire, at, x, next, 0, 0.97, 0);
            const L = Math.hypot(OUT, HIGH - LOW) * 0.97;
            const [a, b, c, d] = [[x, 0], [next, 0], [next, L], [x, L]].map(([u, v]) => [u / 0.5, v / 0.5]);
            wireUv.push(...a, ...b, ...c, ...a, ...c, ...d);
            if (x >= PANES[0] - 1e-6 && next <= PANES[1] + 1e-6) quad(pane, at, x + 0.05, next - 0.05, 0.1, 0.84, -0.04);
            x = next;
        }
        for (const x of side > 0 ? SIGNS.s : SIGNS.n) if (x - 0.3 >= from && x + 0.3 <= to) warning(m, at, x + 1, side);
    }
    const wired = chainLink(), solids = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: DoubleSide });
    const link = new MeshStandardMaterial({ color: '#82847f', map: wired, transparent: true, alphaTest: 0.04, roughness: 0.7, side: DoubleSide, depthWrite: false });
    const frosted = new MeshStandardMaterial({ color: '#ccd2d3', transparent: true, opacity: 0.4, roughness: 0.35, side: DoubleSide, depthWrite: false });
    const of = (pos: number[], uv?: number[]) => {
        const g = new BufferGeometry();
        g.setAttribute('position', new Float32BufferAttribute(pos, 3));
        if (uv) g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
        g.computeVertexNormals();
        return g;
    };
    const geos = [m.geometry(), of(wire, wireUv), of(pane)], object = new Group();
    const frames = new Mesh(geos[0], solids);
    frames.castShadow = frames.receiveShadow = true;
    const panes = new Mesh(geos[2], frosted);
    panes.renderOrder = 1;
    object.add(frames, new Mesh(geos[1], link), panes);
    return { object, dispose: () => { for (const d of [...geos, solids, link, frosted]) d.dispose(); wired?.dispose(); } };
}

/** The yellow sign: a triangle with a flash, and lines of small print. */
function warning(m: MeshBuilder, at: At, x: number, side: 1 | -1) {
    // east is on the left of who looks at the southern screen
    const w = 0.21, t0 = 0.5, t1 = 0.9, P = (u: number, v: number, off = 0.03): V3 => at(x - side * u * w, t0 + (t1 - t0) * v, off);
    const face = (pts: [number, number][], col: Color, off: number) => { for (let i = 1; i + 1 < pts.length; i++) m.tri(P(...pts[0], off), P(...pts[i], off), P(...pts[i + 1], off), col); };
    const box: [number, number][] = [[-1, 0], [1, 0], [1, 1], [-1, 1]];
    face(box, BACK, 0.02);
    face(box, YELLOW, 0.035);
    face([[-0.72, 0.52], [0.72, 0.52], [0, 0.93]], BLACK, 0.04);
    face([[-0.5, 0.57], [0.5, 0.57], [0, 0.85]], YELLOW, 0.045);
    face([[0.1, 0.78], [-0.14, 0.68], [-0.02, 0.68]], BLACK, 0.05);
    face([[-0.1, 0.6], [0.14, 0.695], [0.02, 0.695]], BLACK, 0.05);
    for (const [v, r] of [[0.42, 0.75], [0.35, 0.6], [0.24, 0.7], [0.17, 0.75], [0.1, 0.5]]) face([[-r, v], [r, v], [r, v + 0.03], [-r, v + 0.03]], BLACK, 0.04);
}

/** Chain-link: half a metre of it. */
function chainLink(): CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    if (!g) return null;
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2.2;
    for (let k = -8; k <= 16; k++) for (const d of [1, -1]) { g.beginPath(); g.moveTo(k * 16, 0); g.lineTo(k * 16 + d * 128, 128); g.stroke(); }
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.anisotropy = 8;
    return t;
}
