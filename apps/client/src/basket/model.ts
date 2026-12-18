// Basket's court in a hall (section 59): the painted floor of a whole court (the board's `table` is
// its half with the hoop one plays at; the other half and its hoop are drawn too), two hoops on
// padded stands with glass boards, rims and nets, the ball, the places to shoot from, the arc
// before a shot, the ball's trail and the confetti of a basket. Our own drawing: no models loaded.
//
// The group stands at the half court's middle turned by its yaw: local x across, local z along it
// from the middle line (-length/2) to the baseline (+length/2). The hoop's frame of basketSim.ts
// (x across, z out from the rim) is local (-x, y, rimZ - z): see `hoopLocal`.
import {
    AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh,
    LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Points, PointsMaterial, RingGeometry,
    SphereGeometry, SRGBColorSpace, TorusGeometry, Vector3, type Material,
} from 'three';
import { BK_BALL_R, BK_BOARD_HI, BK_BOARD_HW, BK_BOARD_LO, BK_BOARD_Z, BK_RIM_R, BK_RIM_Y, BK_SPOT_COUNT, bkSpot, type BoardTable } from '@elmhood/protocol';

/** From the baseline in to the rim's middle (m), as the rules have it. */
export const RIM_IN = 1.575;
/** The rim's middle along the half court (local z). */
export const rimZ = (t: BoardTable) => t.length / 2 - RIM_IN;
/** A point of the hoop's frame in the group's (local) frame. */
export const hoopLocal = (t: BoardTable, x: number, y: number, z: number, out = new Vector3()) => out.set(-x, y, rimZ(t) - z);

/** The teams' colours (Lagmatch) and the players' (the others). */
export const SIDE_COLOUR = ['#ff7a1a', '#2f8cff'];
export const PLAYER_COLOUR = ['#ff7a1a', '#2f8cff', '#36c96b', '#f2c14e'];

const WOOD = '#d9a66a', WOOD2 = '#cf9a5c', LINE = '#ffffff', KEY = '#c2471f', CIRCLE = '#1f4e8c';

/** The floor's picture: a whole court, `len` (both halves) by `wid`, with a margin round it. */
function courtPicture(len: number, wid: number, margin: number): CanvasTexture {
    const px = 64, W = Math.round((len + 2 * margin) * px), H = Math.round((wid + 2 * margin) * px);
    const cv = document.createElement('canvas');
    cv.width = Math.min(2048, W); cv.height = Math.round((cv.width / W) * H);
    const k = cv.width / (len + 2 * margin);
    const g = cv.getContext('2d')!;
    // the boards: lengthwise planks
    g.fillStyle = WOOD; g.fillRect(0, 0, cv.width, cv.height);
    for (let y = 0, i = 0; y < cv.height; y += 0.12 * k, i++) {
        g.fillStyle = i % 2 ? WOOD2 : WOOD; g.fillRect(0, y, cv.width, 0.12 * k);
        g.fillStyle = '#00000014';
        for (let x = ((i * 37) % 11) * 0.3 * k; x < cv.width; x += 2.4 * k) g.fillRect(x, y, 1.5, 0.12 * k);
    }
    // world metres on the court (u along from its middle, v across) to the picture
    const X = (u: number) => (u + len / 2 + margin) * k, Y = (v: number) => (v + wid / 2 + margin) * k;
    g.lineWidth = 0.05 * k; g.strokeStyle = LINE;
    for (const side of [-1, 1]) {
        const base = (side * len) / 2, rim = base - side * RIM_IN;
        // the key: 4.9 wide, to the free throw line 5.8 from the baseline, painted
        g.fillStyle = KEY; g.globalAlpha = 0.85;
        g.fillRect(Math.min(X(base), X(base - side * 5.8)), Y(-2.45), Math.abs(X(base) - X(base - side * 5.8)), Y(2.45) - Y(-2.45));
        g.globalAlpha = 1;
        g.strokeRect(Math.min(X(base), X(base - side * 5.8)), Y(-2.45), Math.abs(X(base) - X(base - side * 5.8)), Y(2.45) - Y(-2.45));
        // the free throw circle
        g.beginPath(); g.arc(X(base - side * 5.8), Y(0), 1.8 * k, 0, Math.PI * 2); g.stroke();
        // the three point line: straight in the corners (6.6 from the rim), the arc of 6.75
        const a = Math.asin(6.6 / 6.75), cx = X(rim), cy = Y(0);
        g.beginPath();
        if (side < 0) g.arc(cx, cy, 6.75 * k, -Math.PI / 2 + (Math.PI / 2 - a), Math.PI / 2 - (Math.PI / 2 - a));
        else g.arc(cx, cy, 6.75 * k, Math.PI / 2 + (Math.PI / 2 - a), (3 * Math.PI) / 2 - (Math.PI / 2 - a));
        g.stroke();
        const cornerU = rim - side * 6.75 * Math.cos(a);
        for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(base), Y(s * 6.6)); g.lineTo(X(cornerU), Y(s * 6.6)); g.stroke(); }
        // the no-charge arc under the hoop
        g.beginPath(); g.arc(cx, cy, 1.25 * k, side < 0 ? -Math.PI / 2 : Math.PI / 2, side < 0 ? Math.PI / 2 : (3 * Math.PI) / 2); g.stroke();
    }
    // the edges, the middle line and its circle
    g.strokeRect(X(-len / 2), Y(-wid / 2), len * k, wid * k);
    g.beginPath(); g.moveTo(X(0), Y(-wid / 2)); g.lineTo(X(0), Y(wid / 2)); g.stroke();
    g.fillStyle = CIRCLE; g.beginPath(); g.arc(X(0), Y(0), 1.8 * k, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#ffffff'; g.font = `700 ${0.55 * k}px Fredoka, Nunito, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.translate(X(0), Y(0)); g.rotate(-Math.PI / 2); g.fillText('HAGANÄS', 0, 0); g.restore();
    const tex = new CanvasTexture(cv);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
}

/** The ball's picture: orange leather, black seams. */
function ballPicture(): CanvasTexture {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 128;
    const g = cv.getContext('2d')!;
    g.fillStyle = '#e8701f'; g.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 900; i++) { g.fillStyle = Math.random() < 0.5 ? '#d4601a' : '#f07e2a'; g.fillRect(Math.random() * 256, Math.random() * 128, 1.5, 1.5); }
    g.strokeStyle = '#1b1210'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, 64); g.lineTo(256, 64); g.stroke();
    for (const x of [64, 192]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); }
    for (const x of [0, 128, 256]) { g.beginPath(); g.ellipse(x, 64, 34, 64, 0, -Math.PI / 2, Math.PI / 2); g.stroke(); g.beginPath(); g.ellipse(x, 64, 34, 64, 0, Math.PI / 2, (3 * Math.PI) / 2); g.stroke(); }
    const t = new CanvasTexture(cv);
    t.colorSpace = SRGBColorSpace;
    return t;
}

/** One hoop: its stand behind the baseline, the arm, the glass board, the rim and the net (which swings). */
class Hoop {
    group = new Group();
    net: LineSegments;
    netBase: Float32Array;
    swing = 0;
    constructor(mats: { pad: Material; steel: Material; glass: Material; frame: Material; rim: Material; net: LineBasicMaterial }, geos: BufferGeometry[]) {
        const add = (geo: BufferGeometry, mat: Material, x: number, y: number, z: number) => { geos.push(geo); const m = new Mesh(geo, mat); m.position.set(x, y, z); this.group.add(m); return m; };
        // in the hoop's own frame here (x across, y up, z out towards the court), turned later
        add(new BoxGeometry(1.1, 0.5, 1.6), mats.pad, 0, 0.25, -2.4);                       // the stand's foot, padded
        add(new BoxGeometry(0.32, 2.9, 0.32), mats.pad, 0, 1.95, -2.1);                     // its padded post
        add(new BoxGeometry(0.16, 0.16, 1.55), mats.steel, 0, 3.32, -1.25);                 // the arm
        add(new BoxGeometry(0.12, 1.2, 0.12), mats.steel, 0, 2.85, -2.1);
        const bw = 2 * BK_BOARD_HW, bh = BK_BOARD_HI - BK_BOARD_LO, by = (BK_BOARD_HI + BK_BOARD_LO) / 2, bz = -BK_BOARD_Z - 0.025;
        add(new BoxGeometry(bw, bh, 0.03), mats.glass, 0, by, bz);
        // the board's white frame and the square over the rim
        const strip = (w: number, h: number, x: number, y: number) => add(new BoxGeometry(w, h, 0.035), mats.frame, x, y, bz + 0.004);
        strip(bw, 0.05, 0, BK_BOARD_HI - 0.025); strip(bw, 0.05, 0, BK_BOARD_LO + 0.025); strip(0.05, bh, -bw / 2 + 0.025, by); strip(0.05, bh, bw / 2 - 0.025, by);
        strip(0.59, 0.05, 0, BK_RIM_Y + 0.15 + 0.45 - 0.025); strip(0.59, 0.05, 0, BK_RIM_Y + 0.15 + 0.025); strip(0.05, 0.45, -0.27, BK_RIM_Y + 0.375); strip(0.05, 0.45, 0.27, BK_RIM_Y + 0.375);
        const rim = add(new TorusGeometry(BK_RIM_R + 0.009, 0.011, 8, 40), mats.rim, 0, BK_RIM_Y, 0);
        rim.rotation.x = Math.PI / 2;
        add(new BoxGeometry(0.12, 0.03, 0.16), mats.rim, 0, BK_RIM_Y, -BK_BOARD_Z + 0.08);   // its bracket
        // the net: strings from the rim to a narrower ring below, crossing
        const N = 12, depth = 0.42, low = 0.13, rings = 4, pts: number[] = [];
        const at = (i: number, r: number) => { const a = (i / N) * Math.PI * 2; return [Math.cos(a), Math.sin(a), r]; };
        for (let k = 0; k < rings; k++) {
            const r0 = BK_RIM_R + (low - BK_RIM_R) * (k / rings), r1 = BK_RIM_R + (low - BK_RIM_R) * ((k + 1) / rings);
            const y0 = BK_RIM_Y - (depth * k) / rings, y1 = BK_RIM_Y - (depth * (k + 1)) / rings;
            for (let i = 0; i < N; i++) {
                for (const d of [0.5, -0.5]) {
                    const [c0, s0] = at(i, 0), [c1, s1] = at(i + d, 0);
                    pts.push(c0! * r0, y0, s0! * r0, c1! * r1, y1, s1! * r1);
                }
            }
        }
        const ng = new BufferGeometry();
        this.netBase = new Float32Array(pts);
        ng.setAttribute('position', new BufferAttribute(this.netBase.slice(), 3));
        geos.push(ng);
        this.net = new LineSegments(ng, mats.net);
        this.group.add(this.net);
    }
    /** The net after a basket: it stretches down and swings back. */
    update(dt: number) {
        if (this.swing <= 0) return;
        this.swing = Math.max(0, this.swing - dt);
        const p = this.net.geometry.getAttribute('position') as BufferAttribute, a = p.array as Float32Array, b = this.netBase;
        const t = 1 - this.swing / 0.9, s = Math.sin(t * Math.PI * 3) * Math.exp(-t * 3) * 0.22;
        for (let i = 0; i < a.length; i += 3) {
            const d = (BK_RIM_Y - b[i + 1]!) / 0.42;
            a[i] = b[i]! * (1 - 0.35 * s * d); a[i + 1] = b[i + 1]! - 0.18 * s * d; a[i + 2] = b[i + 2]! * (1 - 0.35 * s * d);
        }
        p.needsUpdate = true;
    }
}

/** Everything of one court. */
export class Court {
    group = new Group();
    ball: Mesh;
    held: Mesh;
    hoops: Hoop[] = [];
    /** the arc's dots before a shot */
    dots: InstancedMesh;
    /** the places to shoot from: a ring each */
    spots: Mesh[] = [];
    trail: Points;
    confetti: Points;
    private geos: BufferGeometry[] = [];
    private mats: Material[] = [];
    private tex: CanvasTexture[] = [];
    private parts: { p: Vector3; v: Vector3; life: number }[] = [];
    private trailAt: Vector3[] = [];

    constructor(readonly t: BoardTable) {
        const L = t.length, W = t.width;
        const floorTex = courtPicture(2 * L, W, 1);
        this.tex.push(floorTex);
        const floorMat = new MeshBasicMaterial({ map: floorTex });
        const floorGeo = new PlaneGeometry(2 * L + 2, W + 2);
        const floor = new Mesh(floorGeo, floorMat);
        // the picture's u runs along the whole court: the plane's x is the group's z
        floor.rotation.x = -Math.PI / 2; floor.rotation.z = Math.PI / 2;
        floor.position.set(0, 0.012, -L / 2);
        floor.renderOrder = -1;
        this.group.add(floor);
        this.geos.push(floorGeo); this.mats.push(floorMat);
        const mats = {
            pad: new MeshBasicMaterial({ color: '#1d3f7a' }), steel: new MeshBasicMaterial({ color: '#9aa3a8' }),
            glass: new MeshBasicMaterial({ color: '#dff3ff', transparent: true, opacity: 0.28, side: DoubleSide, depthWrite: false }),
            frame: new MeshBasicMaterial({ color: '#ffffff' }), rim: new MeshBasicMaterial({ color: '#ff5a14' }),
            net: new LineBasicMaterial({ color: '#f4f4f0' }),
        };
        this.mats.push(...Object.values(mats));
        for (const side of [1, -1]) {
            const h = new Hoop(mats, this.geos);
            // the far hoop stands at the other end of the whole court, facing back
            const z = side > 0 ? rimZ(t) : rimZ(t) - 2 * L + 2 * RIM_IN;
            h.group.position.set(0, 0, z);
            h.group.rotation.y = side > 0 ? Math.PI : 0;
            this.group.add(h.group);
            this.hoops.push(h);
        }
        const ballTex = ballPicture();
        this.tex.push(ballTex);
        const ballMat = new MeshStandardMaterial({ map: ballTex, roughness: 0.75, emissive: new Color('#e8701f'), emissiveIntensity: 0.35, emissiveMap: ballTex });
        const ballGeo = new SphereGeometry(BK_BALL_R, 24, 16);
        this.ball = new Mesh(ballGeo, ballMat);
        this.held = new Mesh(ballGeo, ballMat);
        this.ball.visible = false; this.held.visible = false;
        this.group.add(this.ball, this.held);
        this.geos.push(ballGeo); this.mats.push(ballMat);
        // the arc: bright dots, drawn over the floor
        const dotGeo = new SphereGeometry(0.035, 8, 6), dotMat = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, depthTest: false });
        this.dots = new InstancedMesh(dotGeo, dotMat, 48);
        this.dots.count = 0; this.dots.renderOrder = 5; this.dots.frustumCulled = false;
        this.group.add(this.dots);
        this.geos.push(dotGeo); this.mats.push(dotMat);
        // the places: a ring on the floor each
        const ringGeo = new RingGeometry(0.28, 0.4, 32);
        this.geos.push(ringGeo);
        for (let i = 0; i < BK_SPOT_COUNT; i++) {
            const s = bkSpot(i), m = new MeshBasicMaterial({ color: s.pts === 3 ? '#ffd45c' : '#ffffff', transparent: true, opacity: 0.55, depthWrite: false });
            const r = new Mesh(ringGeo, m);
            r.rotation.x = -Math.PI / 2;
            hoopLocal(t, s.x, 0.02, s.z, r.position);
            this.group.add(r); this.spots.push(r); this.mats.push(m);
        }
        // the trail behind the ball, and confetti
        const tg = new BufferGeometry();
        tg.setAttribute('position', new BufferAttribute(new Float32Array(30 * 3), 3));
        const tm = new PointsMaterial({ color: '#ffb36b', size: 0.12, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false });
        this.trail = new Points(tg, tm); this.trail.frustumCulled = false;
        const cg = new BufferGeometry();
        cg.setAttribute('position', new BufferAttribute(new Float32Array(90 * 3), 3));
        const cols = new Float32Array(90 * 3), pal = ['#ff7a1a', '#2f8cff', '#ffd45c', '#36c96b', '#ffffff', '#ff4fa3'].map((c) => new Color(c));
        for (let i = 0; i < 90; i++) { const c = pal[i % pal.length]!; cols.set([c.r, c.g, c.b], i * 3); }
        cg.setAttribute('color', new BufferAttribute(cols, 3));
        const cm = new PointsMaterial({ size: 0.09, vertexColors: true, transparent: true, depthWrite: false });
        this.confetti = new Points(cg, cm); this.confetti.frustumCulled = false; this.confetti.visible = false;
        this.group.add(this.trail, this.confetti);
        this.geos.push(tg, cg); this.mats.push(tm, cm);
    }

    /** Shows the arc's points (hoop frame, flat x, y, z), green when the pull is "perfekt". */
    arc(pts: number[] | null, perfect: boolean) {
        if (!pts) { this.dots.count = 0; return; }
        const m = new Matrix4(), v = new Vector3();
        let n = 0;
        for (let i = 0; i + 2 < pts.length && n < 48; i += 3, n++) {
            hoopLocal(this.t, pts[i]!, pts[i + 1]!, pts[i + 2]!, v);
            const k = 1 - (0.5 * n) / 48;
            m.makeScale(k, k, k).setPosition(v);
            this.dots.setMatrixAt(n, m);
        }
        this.dots.count = n;
        this.dots.instanceMatrix.needsUpdate = true;
        (this.dots.material as MeshBasicMaterial).color.set(perfect ? '#5dff8a' : '#ffffff');
    }

    /** The rings: the place picked big and bright; a place one must shoot from glows; the others faint (or gone while somebody else shoots). */
    marks(picked: number, forced: number, mine: boolean, pulse: number) {
        for (let i = 0; i < this.spots.length; i++) {
            const r = this.spots[i]!, m = r.material as MeshBasicMaterial, on = i === picked;
            r.visible = mine ? forced < 0 || i === forced : on;
            r.scale.setScalar(on ? 1.25 + 0.12 * Math.sin(pulse * 5) : 1);
            m.opacity = on ? 0.95 : 0.4;
            m.color.set(on ? '#5dff8a' : bkSpot(i).pts === 3 ? '#ffd45c' : '#ffffff');
        }
    }

    /** The ball's trail: where it has been (local), and a burst of confetti at the rim. */
    trailPush(p: Vector3 | null) {
        if (p) this.trailAt.unshift(p.clone()); else this.trailAt.length = 0;
        if (this.trailAt.length > 30) this.trailAt.length = 30;
        const a = this.trail.geometry.getAttribute('position') as BufferAttribute;
        for (let i = 0; i < 30; i++) { const q = this.trailAt[Math.min(i, this.trailAt.length - 1)]; if (q) a.setXYZ(i, q.x, q.y, q.z); else a.setXYZ(i, 0, -50, 0); }
        a.needsUpdate = true;
    }
    burst(big: boolean) {
        const c = hoopLocal(this.t, 0, BK_RIM_Y - 0.2, 0);
        this.parts = [];
        for (let i = 0; i < 90; i++) {
            const a = Math.random() * Math.PI * 2, up = 2 + Math.random() * (big ? 4 : 2.5), out = 0.8 + Math.random() * 1.8;
            this.parts.push({ p: c.clone(), v: new Vector3(Math.cos(a) * out, up, Math.sin(a) * out), life: 1.4 + Math.random() * 0.8 });
        }
        this.confetti.visible = true;
        this.hoops[0]!.swing = 0.9;
    }
    update(dt: number) {
        for (const h of this.hoops) h.update(dt);
        if (!this.confetti.visible) return;
        const a = this.confetti.geometry.getAttribute('position') as BufferAttribute;
        let alive = 0;
        this.parts.forEach((q, i) => {
            q.life -= dt;
            if (q.life > 0) {
                alive++;
                q.v.y -= 4.5 * dt; q.v.multiplyScalar(1 - 1.2 * dt);
                q.p.addScaledVector(q.v, dt);
                if (q.p.y < 0.03) { q.p.y = 0.03; q.v.set(0, 0, 0); }
            }
            a.setXYZ(i, q.p.x, q.life > 0 ? q.p.y : -50, q.p.z);
        });
        a.needsUpdate = true;
        if (!alive) this.confetti.visible = false;
    }

    dispose() {
        for (const g of this.geos) g.dispose();
        for (const m of this.mats) m.dispose();
        for (const t of this.tex) t.dispose();
    }
}
