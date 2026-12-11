// What comes out of cars' exhausts on a cold day: puffs that rise, spread and thin out behind them.
// One draw of points, filled every frame; nothing when it is warm.
import { BufferGeometry, CanvasTexture, Color, DynamicDrawUsage, Float32BufferAttribute, Points, PointsMaterial, type BufferAttribute } from 'three';
import { figureLight } from '../sky/materials.ts';

/** Seen when the air is colder than this (°C), within this distance (m). */
export const COLD = 4, SEEN = 45;
/** A car's puffs, and how long one lasts (ms). */
const PUFFS = 6, LASTS = 1500;
const MOST = 40 * PUFFS;

export class Exhaust {
    readonly points: Points;
    private pos: BufferAttribute;
    private col: BufferAttribute;
    private mat: PointsMaterial;
    private n = 0;
    constructor() {
        const g = new BufferGeometry();
        this.pos = new Float32BufferAttribute(new Float32Array(MOST * 3), 3).setUsage(DynamicDrawUsage);
        this.col = new Float32BufferAttribute(new Float32Array(MOST * 4).fill(1), 4).setUsage(DynamicDrawUsage);
        g.setAttribute('position', this.pos);
        g.setAttribute('color', this.col);
        const c = document.createElement('canvas');
        c.width = c.height = 32;
        const x = c.getContext('2d');
        if (x) {
            const r = x.createRadialGradient(16, 16, 0, 16, 16, 16);
            r.addColorStop(0, 'rgba(255,255,255,0.8)'); r.addColorStop(0.5, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
            x.fillStyle = r; x.fillRect(0, 0, 32, 32);
        }
        this.mat = new PointsMaterial({ map: new CanvasTexture(c), size: 0.55, transparent: true, depthWrite: false, vertexColors: true });
        this.points = new Points(g, this.mat);
        this.points.name = 'exhaust';
        this.points.frustumCulled = false;
        this.points.visible = false;
    }
    /** A car whose exhaust is at (x, y, z), heading `yaw` at `v` m/s, at time `t` (ms): the faster, the sooner its puffs are gone. */
    add(x: number, y: number, z: number, yaw: number, v: number, t: number, id: number) {
        if (this.n + PUFFS > MOST) return;
        const fx = -Math.sin(yaw), fz = -Math.cos(yaw), thin = 0.75 / (1 + v * 0.15);
        for (let i = 0; i < PUFFS; i++) {
            const turn = t / LASTS + id * 0.37 + i / PUFFS, age = turn - Math.floor(turn), k = Math.floor(turn) * 7 + i + id;
            // left behind, and the sooner gone the faster the car: a wisp, not a row of balls
            const back = age * (0.6 + (LASTS / 1000) * v / (1 + v * 0.4)), side = Math.sin(k * 2.4) * 0.22 * age;
            this.pos.setXYZ(this.n, x - fx * back - fz * side, y + age * (0.25 + 0.25 * Math.abs(Math.sin(k))), z - fz * back + fx * side);
            this.col.setW(this.n, thin * Math.min(1, age * 8) * (1 - age));
            this.n++;
        }
    }
    flush() {
        this.points.visible = this.n > 0;
        this.points.geometry.setDrawRange(0, this.n);
        if (this.n) { this.pos.needsUpdate = true; this.col.needsUpdate = true; this.mat.color.copy(figureLight.value as Color); }
        this.n = 0;
    }
    dispose() { this.points.geometry.dispose(); this.mat.map?.dispose(); this.mat.dispose(); }
}
