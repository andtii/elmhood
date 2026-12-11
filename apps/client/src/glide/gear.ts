// The gear from Vattentornet's roof, hung on a Kuller figure: a ram-air parachute (a canopy of
// striped cells on its lines) and a pair of wings strapped on the back, and the pack each makes
// while it is only worn. For the local player and the others alike (net/RemotePlayers.tsx):
// one GearRig per figure, sharing the geometry and materials, built the first time they're needed.
//
// In the figure's own frame: forward is -z, up is +y, the feet at the origin.
import { BufferGeometry, Color, DoubleSide, Euler, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { MeshBuilder, type V3 } from '@elmhood/town-kit';
import type { Gear } from './flight.ts';

/** The canopy's middle above the feet (m), and where its lines meet at the shoulders. */
export const CANOPY_UP = 6.4, SHOULDER = 1.42;
/** Where the figure turns when flying prone on the wings: about the hips. */
const HIPS = 0.9;

const CELLS = 9, SPAN = 0.56, ARC = 5.4, FRONT = -1.45, BACK = 1.15;
const STRIPES = ['#f2c14e', '#e8553e', '#f6efe4', '#3a7bd5'].map((c) => new Color(c));
const UNDER = new Color('#c99b39'), STRAP = new Color('#2e3a5c');
const WING = new Color('#d8402f'), WING_TIP = new Color('#f6efe4'), WING_UNDER = new Color('#e9e4da'), PACK = new Color('#3a7bd5');

type Parts = { canopy: BufferGeometry; lines: BufferGeometry; wings: BufferGeometry; pack: BufferGeometry; mat: MeshStandardMaterial; line: LineBasicMaterial };
let parts: Parts | null = null;

/** A point of the canopy: `s` -1..1 across its span, `c` 0..1 front to back, `h` up off its middle surface. */
function canopyAt(s: number, c: number, h: number): V3 {
    const th = s * SPAN, r = ARC + h;
    return [r * Math.sin(th), CANOPY_UP - SHOULDER - ARC + r * Math.cos(th), FRONT + (BACK - FRONT) * c];
}
/** The cells' thickness along the chord: open at the front, thickest a quarter back. */
const CHORD = [[0, 0.16], [0.08, 0.3], [0.28, 0.38], [0.6, 0.25], [1, 0.02]] as const;

function buildCanopy(): BufferGeometry {
    const m = new MeshBuilder();
    for (let i = 0; i < CELLS; i++) {
        const s0 = -1 + (2 * i) / CELLS, s1 = -1 + (2 * (i + 1)) / CELLS, col = STRIPES[i % STRIPES.length];
        for (let j = 0; j + 1 < CHORD.length; j++) {
            const [c0, t0] = CHORD[j], [c1, t1] = CHORD[j + 1];
            // the top skin (the cell's colour) and the bottom skin (darker)
            m.quad(canopyAt(s0, c0, t0 * 0.75), canopyAt(s1, c0, t0 * 0.75), canopyAt(s1, c1, t1 * 0.75), canopyAt(s0, c1, t1 * 0.75), col, [0, 1, 0]);
            m.quad(canopyAt(s0, c0, -t0 * 0.25), canopyAt(s0, c1, -t1 * 0.25), canopyAt(s1, c1, -t1 * 0.25), canopyAt(s1, c0, -t0 * 0.25), UNDER, [0, -1, 0]);
        }
    }
    // the ribs between cells and the two ends
    for (let i = 0; i <= CELLS; i++) {
        const s = -1 + (2 * i) / CELLS;
        for (let j = 0; j + 1 < CHORD.length; j++) {
            const [c0, t0] = CHORD[j], [c1, t1] = CHORD[j + 1];
            m.quad(canopyAt(s, c0, -t0 * 0.25), canopyAt(s, c1, -t1 * 0.25), canopyAt(s, c1, t1 * 0.75), canopyAt(s, c0, t0 * 0.75), UNDER, [1, 0, 0]);
        }
    }
    return m.geometry();
}

/** The lines: from under each rib, two rows, down to the risers at the shoulders. */
function buildLines(): BufferGeometry {
    const pos: number[] = [];
    for (let i = 0; i <= CELLS; i++) {
        const s = -1 + (2 * i) / CELLS, side = s < 0 ? -1 : 1;
        for (const c of [0.12, 0.5, 0.85]) {
            const p = canopyAt(s, c, -0.05);
            pos.push(p[0], p[1], p[2], side * 0.17, 0.04, 0.02);
        }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    return g;
}

/** The wings, flat on the back, in the upright figure's frame: across x, their front up (+y) as
 *  the head goes forward when prone, the top skin facing out of the back (+z). */
function buildWings(): BufferGeometry {
    const m = new MeshBuilder();
    const W = 1.75, z = 0.24, th = 0.05;
    // a swept, tapered wing each side: root chord y 0.32..-0.42, tip chord y -0.12..-0.44
    for (const sx of [-1, 1]) {
        const rootF: V3 = [0.12 * sx, 0.32, z], rootB: V3 = [0.12 * sx, -0.42, z];
        const tipF: V3 = [W * sx, -0.12, z], tipB: V3 = [W * sx, -0.44, z];
        const midF: V3 = [W * 0.82 * sx, -0.06, z], midB: V3 = [W * 0.82 * sx, -0.43, z];
        const up = (p: V3, d: number): V3 => [p[0], p[1], p[2] + d];
        const face = (a: V3, b: V3, c: V3, d: V3, col: Color) => {
            m.quad(up(a, th), up(b, th), up(c, th), up(d, th), col, [0, 0, 1]);
            m.quad(a, b, c, d, WING_UNDER, [0, 0, -1]);
        };
        face(rootB, midB, midF, rootF, WING);
        face(midB, tipB, tipF, midF, WING_TIP);
        // the front edge and the winglet turned up at the tip
        m.quad(rootF, midF, up(midF, th), up(rootF, th), WING, [0, 1, 0]);
        m.quad(tipF, tipB, [tipB[0], tipB[1] - 0.04, z + 0.3], [tipF[0], tipF[1] - 0.12, z + 0.3], WING, [sx, 0, 0]);
        m.quad([tipF[0], tipF[1] - 0.12, z + 0.3], [tipB[0], tipB[1] - 0.04, z + 0.3], tipB, tipF, WING_UNDER, [-sx, 0, 0]);
    }
    // the harness plate between them
    box(m, -0.16, 0.16, -0.45, 0.36, z - 0.04, z + 0.08, STRAP);
    return m.geometry();
}

/** The parachute's pack on the back. */
function buildPack(): BufferGeometry {
    const m = new MeshBuilder();
    box(m, -0.17, 0.17, 0.72, 1.2, 0.17, 0.36, PACK);
    box(m, -0.19, 0.19, 1.1, 1.24, 0.16, 0.38, STRAP);
    for (const x of [-0.13, 0.13]) box(m, x - 0.03, x + 0.03, 0.85, 1.32, -0.02, 0.2, STRAP);
    return m.geometry();
}

function box(m: MeshBuilder, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: Color) {
    m.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], c, [0, 1, 0]);
    m.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], c, [0, -1, 0]);
    m.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c, [0, 0, 1]);
    m.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], c, [0, 0, -1]);
    m.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], c, [1, 0, 0]);
    m.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], c, [-1, 0, 0]);
}

function shared(): Parts {
    if (!parts) parts = {
        canopy: buildCanopy(), lines: buildLines(), wings: buildWings(), pack: buildPack(),
        mat: new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: DoubleSide }),
        line: new LineBasicMaterial({ color: '#2b2b30', transparent: true, opacity: 0.7 }),
    };
    return parts;
}

const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3));
// pitch in the figure's own frame first, then the roll about the way it goes, then the heading
const v = new Vector3(), pivot = new Vector3(), e = new Euler(0, 0, 0, 'YZX'), turn = new Euler(0, 0, 0, 'YZX');

/** Gear on one figure: what it has on (`gear`), whether it is out (flying), and how it hangs. */
export class GearRig {
    readonly group = new Group();
    private readonly canopy = new Group();
    private readonly wings: Mesh;
    private readonly pack: Mesh;
    private readonly lines: LineSegments;

    constructor() {
        const p = shared();
        this.group.name = 'gear';
        const canopy = new Mesh(p.canopy, p.mat);
        canopy.castShadow = true;
        this.lines = new LineSegments(p.lines, p.line);
        // the canopy hangs from the shoulders: its group's origin is there, so it unfolds out of the pack
        this.canopy.position.y = SHOULDER;
        this.canopy.add(canopy, this.lines);
        this.wings = new Mesh(p.wings, p.mat);
        this.wings.castShadow = true;
        this.wings.position.y = 1.0;
        this.pack = new Mesh(p.pack, p.mat);
        this.group.add(this.canopy, this.wings, this.pack);
        this.show('', 0);
    }

    /** `gear` worn ('' for none); `open` 0..1: how far it is out (0: packed on the back). */
    show(gear: '' | Gear, open: number) {
        const o = ease(open);
        this.canopy.visible = gear === 'chute' && open > 0;
        this.pack.visible = gear === 'chute';
        this.wings.visible = gear === 'wings';
        if (this.canopy.visible) {
            // out of the bag as a sausage, then wide: the lines first, the span last
            this.canopy.scale.set(0.08 + 0.92 * ease(open * 1.4 - 0.4), 0.15 + 0.85 * ease(open * 2), 0.25 + 0.75 * o);
        }
        // folded back while only worn
        if (this.wings.visible) this.wings.scale.set(0.3 + 0.7 * o, 1, 1);
    }

    /** Hangs `figure` (its group: already where the feet are, turned to `yaw`) at `pitch` (rad, nose
     *  up from upright: -π/2 is prone) and `roll` (rad, into the turn: left side down), about the hips for the wings or
     *  the canopy for the parachute. The gear rides in the same group. */
    pose(figure: Group, yaw: number, pitch: number, roll: number, gear: '' | Gear) {
        if (this.group.parent !== figure) figure.add(this.group);
        if (pitch === 0 && roll === 0) { figure.rotation.set(0, yaw, 0); return; }
        figure.rotation.order = 'YZX';
        e.set(pitch, yaw, roll, 'YZX');
        figure.rotation.copy(e);
        pivot.set(0, gear === 'chute' ? CANOPY_UP : HIPS, 0);
        v.copy(pivot).applyEuler(e);
        pivot.applyEuler(turn.set(0, yaw, 0, 'YZX'));
        figure.position.add(pivot.sub(v));
    }

    /** Back upright, without gear. */
    clear(figure: Group) {
        this.show('', 0);
        figure.rotation.x = 0; figure.rotation.z = 0;
    }

    dispose() { this.group.removeFromParent(); }
}
