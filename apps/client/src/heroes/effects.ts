// What the heroes' tricks look like (cast.ts): green lightning from the hand, a ring along the
// ground after a stomp, a shield bubble. Unlit and additive, so they glow in the dusk. Each figure
// has one Effects, made once; its parts are only shown during a trick.
import {
    AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh,
    MeshBasicMaterial, RingGeometry, SphereGeometry, Vector3,
} from 'three';

const GREEN = new Color('#5CFF6E');
const boltMat = new MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0.95, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false });
const glowMat = new MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0.35, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false });
const ringMat = new MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0.8, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false });
const shieldMat = new MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0.22, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false });

const SEGS = 14, BOLTS = 3;
const ballGeo = new SphereGeometry(1, 12, 8), ringGeo = new RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2);

/** A steady 0..1 from a seed (the same on every client). */
function rand(seed: number) {
    let s = (Math.floor(seed) % 2147483646) + 1;
    return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

export class Effects {
    readonly group = new Group();
    private bolt: Mesh;
    private pos: Float32Array;
    private ball: Mesh;
    private ring: Mesh;
    private shield: Mesh;
    private flick = -1;

    constructor() {
        // the lightning: BOLTS jagged ribbons, each SEGS long, as crossed quads (seen from every side)
        const g = new BufferGeometry();
        this.pos = new Float32Array(BOLTS * SEGS * 2 * 4 * 3);
        g.setAttribute('position', new BufferAttribute(this.pos, 3));   // this.pos itself: zap() writes into it
        const idx: number[] = [];
        for (let q = 0; q < BOLTS * SEGS * 2; q++) { const o = q * 4; idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
        g.setIndex(idx);
        this.bolt = new Mesh(g, boltMat);
        this.bolt.frustumCulled = false;
        this.ball = new Mesh(ballGeo, glowMat);
        this.ring = new Mesh(ringGeo, ringMat);
        this.shield = new Mesh(ballGeo, shieldMat);
        for (const m of [this.bolt, this.ball, this.ring, this.shield]) { m.visible = false; m.renderOrder = 5; this.group.add(m); }
    }

    hide() { this.bolt.visible = this.ball.visible = this.ring.visible = this.shield.visible = false; this.flick = -1; }

    /** Lightning from `from` to `to` (world), flickering ten times a second; `seed` steadies it. */
    zap(from: Vector3, to: Vector3, seed: number, t: number) {
        this.ball.visible = true;
        this.ball.position.copy(from);
        this.ball.scale.setScalar(0.18 + 0.06 * Math.sin(t * 40));
        const tick = Math.floor(t * 10);
        this.bolt.visible = true;
        if (tick === this.flick) return;
        this.flick = tick;
        const r = rand(seed * 977 + tick * 131 + 7);
        const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, len = Math.hypot(dx, dy, dz) || 1;
        let o = 0;
        for (let b = 0; b < BOLTS; b++) {
            const w = b === 0 ? 0.07 : 0.035, jag = (b === 0 ? 0.35 : 0.6) * Math.min(1, len / 6);
            let px = from.x, py = from.y, pz = from.z;
            for (let i = 1; i <= SEGS; i++) {
                const u = i / SEGS, end = i === SEGS && b === 0;
                const nx = from.x + dx * u + (end ? 0 : (r() - 0.5) * 2 * jag);
                const ny = from.y + dy * u + (end ? 0 : (r() - 0.5) * 2 * jag);
                const nz = from.z + dz * u + (end ? 0 : (r() - 0.5) * 2 * jag);
                // two quads across the segment: one widened up, one sideways
                for (const [ax, ay, az] of [[0, w, 0], [w * dz / len, 0, -w * dx / len]] as const) {
                    const v = [px - ax, py - ay, pz - az, px + ax, py + ay, pz + az, nx - ax, ny - ay, nz - az, nx + ax, ny + ay, nz + az];
                    this.pos.set(v, o); o += 12;
                }
                px = nx; py = ny; pz = nz;
            }
        }
        const attr = this.bolt.geometry.attributes.position!;
        attr.needsUpdate = true;
        this.bolt.geometry.computeBoundingSphere();
    }

    /** The ring after a stomp, `t` seconds after it, round (x, y, z). */
    stomp(x: number, y: number, z: number, t: number) {
        const u = Math.min(1, t / 1.2);
        this.ring.visible = u < 1;
        this.ring.position.set(x, y + 0.08, z);
        this.ring.scale.setScalar(0.5 + u * 7);
        (this.ring.material as MeshBasicMaterial).opacity = 0.8 * (1 - u);
    }

    /** The shield bubble round a figure standing at (x, y, z). */
    guard(x: number, y: number, z: number, t: number, scale: number) {
        this.shield.visible = true;
        this.shield.position.set(x, y + 0.9 * scale, z);
        const grow = Math.min(1, t / 0.4, (4 - t) / 0.4);
        this.shield.scale.setScalar(Math.max(0.01, grow) * (1.25 + 0.04 * Math.sin(t * 9)) * scale);
    }

    dispose() { this.bolt.geometry.dispose(); }
}
