// What a bowling lane looks like (section 59): the approach and the lane of pale maple with its
// arrows and dots, black gutters, the pin deck, the pit and the masking panel over it, the screen
// over the approach with the score; the ten pins (one instanced mesh) and the ball. In the lane's
// own frame (a board's `table`): x across, y up from the floor, z along the lane, the foul line at
// z = -length/2 (`FOUL`), as pool's and shuffleboard's tables (pool/model.ts).
import { BufferAttribute, CanvasTexture, Color, DynamicDrawUsage, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, SphereGeometry, SRGBColorSpace, Vector2, Vector3, type BufferGeometry } from 'three';
import { MeshBuilder, openBox } from '@elmhood/town-kit';
import { BOWL_GUTTER, BOWL_HEAD, BOWL_HW, BOWL_PIT, BOWL_R, bowlFrames, bowlMarks, PIN_R, type BowlCard } from '@elmhood/protocol';

/** The lane's top above the floor. */
export const LANE_Y = 0.02;
/** What the hall's lamps leave of a lane's own colours. */
export const LAMPLIGHT = '#f4efe6';
/** The approach behind the foul line (m). */
export const APPROACH = 4.6;
const CAP = 0.09, PIN_H = 0.381;

/** The lane's frame: the foul line's z for a lane of `length`. */
export const foulZ = (length: number) => -length / 2;

/** The balls on the rack: their weight (lb) and colour, the same on every page. */
export const BALLS: { lb: number; colour: string; name: string }[] = [
    { lb: 6, colour: '#ff6fae', name: 'Rosa' },
    { lb: 8, colour: '#ffd23f', name: 'Gul' },
    { lb: 10, colour: '#3ccf6e', name: 'Grön' },
    { lb: 12, colour: '#2f8cff', name: 'Blå' },
    { lb: 14, colour: '#9b5cff', name: 'Lila' },
    { lb: 16, colour: '#e0402f', name: 'Röd' },
];
export const ballColour = (lb: number) => (BALLS.find((b) => b.lb === lb) ?? BALLS.reduce((a, b) => (Math.abs(b.lb - lb) < Math.abs(a.lb - lb) ? b : a))).colour;

/** The lane, the gutters, the capping, the pit and the masking panel (vertex colours), the solid
 *  part (the pin deck's end: nobody walks into the pinsetter), and the lane bed on a texture. */
export function buildLane(length: number, n: number): { geo: BufferGeometry; bed: Mesh; solid: { vertices: Float32Array; indices: Uint32Array } } {
    const m = new MeshBuilder(), s = new MeshBuilder();
    const black = new Color('#141416'), cap = new Color('#d9d4c7'), pit = new Color('#050505'), mask = new Color('#1c2a5a'), maple = new Color('#d8b27a'), kick = new Color('#2a2a2e');
    const f = foulZ(length), end = length / 2, gw = BOWL_HW + BOWL_GUTTER, out = gw + CAP;
    // the gutters: rounded troughs, drawn as a low black channel either side
    for (const sx of [-1, 1]) {
        openBox(m, Math.min(sx * BOWL_HW, sx * gw), Math.max(sx * BOWL_HW, sx * gw), LANE_Y - 0.07, LANE_Y - 0.06, f, f + BOWL_PIT, black);
        // the capping between lanes, a little above the lane
        openBox(m, Math.min(sx * gw, sx * out), Math.max(sx * gw, sx * out), 0, LANE_Y + 0.03, f, f + BOWL_PIT - 0.9, cap);
        // the kickbacks either side of the pin deck
        openBox(m, Math.min(sx * gw, sx * out), Math.max(sx * gw, sx * out), 0, 0.75, f + BOWL_HEAD - 0.5, end, kick);
    }
    // the pit behind the deck, and the dark back of the pinsetter
    openBox(m, -gw, gw, -0.25, -0.24, f + BOWL_PIT, end, pit);
    openBox(m, -out, out, 0, 1.6, end - 0.04, end, pit);
    // the masking panel over the pins, the lane's number on it
    openBox(m, -out, out, 0.95, 1.7, f + BOWL_HEAD - 0.7, f + BOWL_HEAD - 0.6, mask);
    // the approach: a light maple floor to the foul line
    openBox(m, -out, out, 0, LANE_Y - 0.002, f - APPROACH, f, maple);
    // the foul line itself
    openBox(m, -gw, gw, LANE_Y - 0.001, LANE_Y + 0.0015, f - 0.012, f + 0.012, black);
    openBox(s, -out, out, 0, 1.6, f + BOWL_HEAD - 0.6, end, pit);
    const solid = s.trimesh();
    s.geometry().dispose();
    // the lane bed: maple boards, the dots at 2 m, the arrows at 4.6 m, the lane's number on the panel
    const W = 64, H = 1024, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d')!;
    for (let i = 0; i < 39; i++) { g.fillStyle = i % 3 === 0 ? '#e2c08c' : i % 3 === 1 ? '#dcb683' : '#e7c895'; g.fillRect((i * W) / 39, 0, W / 39 + 1, H); }
    // the lamps down the lane's middle, seen in its lacquer, and the dark under the masking panel (the foul line is at the picture's foot)
    const shine = g.createLinearGradient(0, 0, W, 0), deep = g.createLinearGradient(0, 0, 0, (H * 2.4) / BOWL_PIT);
    for (const [x, c] of [[0.18, '#ffffff00'], [0.5, '#ffffff55'], [0.82, '#ffffff00']] as const) shine.addColorStop(x, c);
    for (const [y, c] of [[0, '#1a1020b0'], [0.45, '#1a102058'], [1, '#1a102000']] as const) deep.addColorStop(y, c);
    g.fillStyle = shine; g.fillRect(0, 0, W, H);
    g.fillStyle = deep; g.fillRect(0, 0, W, (H * 2.4) / BOWL_PIT);
    laneMarks(g, W, H);
    const tex = new CanvasTexture(cv);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    const pg = new PlaneGeometry(2 * BOWL_HW, BOWL_PIT);
    pg.rotateX(-Math.PI / 2);
    pg.rotateY(Math.PI);
    pg.translate(0, LANE_Y, f + BOWL_PIT / 2);
    const bed = new Mesh(pg, new MeshBasicMaterial({ map: tex, color: LAMPLIGHT, toneMapped: false }));
    // the number, painted on the masking panel
    const nc = document.createElement('canvas');
    nc.width = 128; nc.height = 64;
    const ng = nc.getContext('2d')!;
    ng.fillStyle = '#1c2a5a'; ng.fillRect(0, 0, 128, 64);
    ng.fillStyle = '#ffd23f'; ng.font = 'bold 46px Fredoka, Nunito, system-ui, sans-serif'; ng.textAlign = 'center'; ng.textBaseline = 'middle';
    ng.fillText(String(n), 64, 34);
    const nt = new CanvasTexture(nc);
    nt.colorSpace = SRGBColorSpace;
    const np = new PlaneGeometry(0.5, 0.25);
    np.rotateY(Math.PI);
    np.translate(0, 1.32, f + BOWL_HEAD - 0.71);
    bed.add(new Mesh(np, new MeshBasicMaterial({ map: nt, toneMapped: false })));
    return { geo: m.geometry(), bed, solid };
}

/** The bumpers: yellow rails over both gutters, shown while a ball with them up is in play. */
export function buildBumpers(length: number): BufferGeometry {
    const m = new MeshBuilder(), y = new Color('#ffcf2a'), f = foulZ(length);
    for (const sx of [-1, 1]) {
        const a = sx * (BOWL_HW + 0.01), b = sx * (BOWL_HW + 0.09);
        openBox(m, Math.min(a, b), Math.max(a, b), LANE_Y, LANE_Y + 0.11, f + 0.3, f + BOWL_HEAD - 0.6, y);
    }
    return m.geometry();
}

/** A pin's shape: turned, white with two red necks, 38 cm tall. */
function pinGeometry(): BufferGeometry {
    const prof: [number, number][] = [[0, 0], [0.026, 0], [0.04, 0.02], [0.055, 0.07], [0.0605, 0.115], [0.056, 0.16], [0.042, 0.21], [0.025, 0.25], [0.021, 0.27], [0.024, 0.3], [0.03, 0.33], [0.03, 0.355], [0.022, 0.375], [0, PIN_H]];
    const k = PIN_R / 0.0605;
    const g = new LatheGeometry(prof.map(([r, h]) => new Vector2(r * k, h)), 14);
    const pos = g.getAttribute('position');
    const col = new Float32Array(pos.count * 3), white = new Color('#f6f3ec'), red = new Color('#d0202a');
    for (let i = 0; i < pos.count; i++) {
        const h = pos.getY(i), c = (h > 0.265 && h < 0.285) || (h > 0.295 && h < 0.31) ? red : white;
        col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new BufferAttribute(col, 3));
    return g;
}

/** The ten pins of a lane: one instanced mesh. Lying pins tip over the way they fell. */
export class Pins {
    readonly mesh: InstancedMesh;
    private mat = new Matrix4();
    private q = new Quaternion();
    private axis = new Vector3();
    private p = new Vector3();
    private one = new Vector3(1, 1, 1);
    private n = 0;
    constructor() {
        this.mesh = new InstancedMesh(pinGeometry(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }), 10);
        this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
        this.mesh.frustumCulled = false;
        this.mesh.castShadow = true;
        this.mesh.count = 0;
    }
    begin() { this.n = 0; }
    /** A pin at (x, z) in the lane's frame, tipped `tip` (0 standing, 1 lying) towards (fx, fz). */
    put(x: number, z: number, tip = 0, fx = 0, fz = 1) {
        if (this.n >= 10) return;
        const a = Math.min(1, Math.max(0, tip)) * (Math.PI / 2 - 0.12);
        // turn about the horizontal axis across the way it falls
        this.axis.set(fz, 0, -fx).normalize();
        if (this.axis.lengthSq() < 0.5) this.axis.set(1, 0, 0);
        this.q.setFromAxisAngle(this.axis, a);
        this.p.set(x, LANE_Y + (tip > 0 ? Math.sin(a) * 0.05 : 0), z);
        this.mat.compose(this.p, this.q, this.one);
        this.mesh.setMatrixAt(this.n++, this.mat);
    }
    end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
    dispose() { this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardMaterial).dispose(); }
}

/** The ball: a glossy sphere, coloured as its weight's. */
export class Ball {
    readonly mesh: Mesh;
    private mat: MeshStandardMaterial;
    private lb = -1;
    constructor() {
        this.mat = new MeshStandardMaterial({ roughness: 0.15, metalness: 0.1 });
        this.mesh = new Mesh(new SphereGeometry(BOWL_R, 24, 16), this.mat);
        this.mesh.castShadow = true;
        this.mesh.visible = false;
    }
    /** At (x, z) in the lane's frame, `low` below the lane (a gutter), rolled `roll` radians. */
    put(lb: number, x: number, z: number, low = 0, roll = 0) {
        if (lb !== this.lb) { this.lb = lb; this.mat.color.set(ballColour(lb)); }
        this.mesh.position.set(x, LANE_Y + BOWL_R - low, z);
        this.mesh.rotation.x = roll;
        this.mesh.visible = true;
    }
    hide() { this.mesh.visible = false; }
    dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); }
}

/** The screen over the approach: the bowlers, their frames and totals, whose turn; a big word on a
 *  strike or a spare. A canvas, drawn again only when the card or the word changes. */
export class Screen {
    readonly mesh: Mesh;
    private cv = document.createElement('canvas');
    private tex: CanvasTexture;
    private key = '';
    constructor(length: number) {
        this.cv.width = 1024; this.cv.height = 320;
        this.tex = new CanvasTexture(this.cv);
        this.tex.colorSpace = SRGBColorSpace;
        const pg = new PlaneGeometry(1.5, 0.47);
        pg.rotateY(Math.PI);
        pg.translate(0, 2.45, foulZ(length) + 1.2);
        this.mesh = new Mesh(pg, new MeshBasicMaterial({ map: this.tex, toneMapped: false }));
        this.draw(null, '', 0, () => '');
    }
    /** `big`: a word over the board for a moment ('' none); `name(id)` what a bowler is called here. */
    draw(c: BowlCard | null, big: string, lane: number, name: (id: number, n: string) => string) {
        const key = c ? `${c.game}:${c.v}:${big}` : `-:${big}:${lane}`;
        if (key === this.key) return;
        this.key = key;
        const g = this.cv.getContext('2d')!, W = 1024, H = 320;
        const bg = g.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#101a3c'); bg.addColorStop(1, '#070b1c');
        g.fillStyle = bg; g.fillRect(0, 0, W, H);
        g.textBaseline = 'middle';
        if (!c || !c.seats.length) {
            g.fillStyle = '#ffd23f'; g.font = 'bold 64px Fredoka, Nunito, system-ui, sans-serif'; g.textAlign = 'center';
            g.fillText('OakValley bowling', W / 2, H / 2 - 30);
            g.fillStyle = '#c7d3ff'; g.font = '600 34px Nunito, system-ui, sans-serif';
            g.fillText(lane ? `Bana ${lane} · ledig` : 'Ledig', W / 2, H / 2 + 40);
        } else {
            const rows = c.seats.slice(0, 4), rh = Math.min(70, (H - 40) / rows.length), x0 = 190, fw = (W - x0 - 110) / 10;
            g.font = '600 20px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#8fa0d8';
            for (let f = 0; f < 10; f++) g.fillText(String(f + 1), x0 + fw * f + fw / 2, 18);
            rows.forEach((s, i) => {
                const y = 34 + i * rh, marks = bowlMarks(s.rolls), frames = bowlFrames(s.rolls), turn = c.turn === s.id && !c.over;
                g.fillStyle = turn ? '#ffd23f33' : '#ffffff0d'; g.fillRect(6, y, W - 12, rh - 6);
                g.fillStyle = turn ? '#ffd23f' : '#e6ebff'; g.textAlign = 'left'; g.font = `bold ${Math.round(rh * 0.38)}px Fredoka, Nunito, system-ui, sans-serif`;
                g.fillText(name(s.id, s.name).slice(0, 10), 16, y + rh / 2 - 3);
                for (let f = 0; f < 10; f++) {
                    const fx = x0 + fw * f;
                    g.strokeStyle = '#3a4a80'; g.lineWidth = 2; g.strokeRect(fx, y + 2, fw, rh - 10);
                    const boxes = f < 9 ? [marks[f * 2]!, marks[f * 2 + 1]!] : [marks[18]!, marks[19]!, marks[20]!];
                    g.font = `bold ${Math.round(rh * 0.26)}px Nunito, system-ui, sans-serif`; g.textAlign = 'center';
                    boxes.forEach((b, k) => { g.fillStyle = b === 'X' ? '#ff6f61' : b === '/' ? '#3ccf6e' : '#ffffff'; g.fillText(b, fx + fw - (boxes.length - k - 0.5) * (fw / 3.2), y + rh * 0.24); });
                    const t = frames[f]!;
                    if (t >= 0) { g.fillStyle = '#ffffff'; g.font = `bold ${Math.round(rh * 0.3)}px Nunito, system-ui, sans-serif`; g.fillText(String(t), fx + fw / 2, y + rh * 0.62); }
                }
                const tot = frames.reduce((a, v) => (v >= 0 ? v : a), 0);
                g.fillStyle = '#ffd23f'; g.font = `bold ${Math.round(rh * 0.42)}px Fredoka, Nunito, system-ui, sans-serif`; g.textAlign = 'center';
                g.fillText(String(tot), W - 55, y + rh / 2 - 3);
            });
        }
        if (big) {
            g.fillStyle = '#000000b0'; g.fillRect(0, 0, W, H);
            const grad = g.createLinearGradient(0, 80, 0, 240);
            grad.addColorStop(0, '#fff27a'); grad.addColorStop(1, '#ff7a2f');
            g.fillStyle = grad; g.font = 'bold 150px Fredoka, Nunito, system-ui, sans-serif'; g.textAlign = 'center';
            g.fillText(big, W / 2, H / 2 + 6);
        }
        this.tex.needsUpdate = true;
    }
    dispose() { this.mesh.geometry.dispose(); (this.mesh.material as MeshBasicMaterial).dispose(); this.tex.dispose(); }
}

export function laneMarks(g: CanvasRenderingContext2D, W: number, H: number) {
    const yAt = (e: number) => H - (e / BOWL_PIT) * H;   // e metres past the foul line
    g.fillStyle = '#3a2a1a';
    for (let i = 1; i <= 5; i++) {
        const x = W / 2 + ((i - 3) * W) / 6.5;
        g.beginPath(); g.arc(x, yAt(2.1), W / 64 * 1.6, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 7; i++) {
        const x = W / 2 + ((i - 3) * W) / 8, y = yAt(4.6 + Math.abs(i - 3) * 0.3);
        g.beginPath(); g.moveTo(x, y - H * .009); g.lineTo(x + W * .039, y + H * .003); g.lineTo(x - W * .039, y + H * .003); g.closePath(); g.fill();
    }
}
