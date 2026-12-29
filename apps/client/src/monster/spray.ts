// What the wheels throw up: clods of earth that fly and fall (`Clods`), and dust, or snow, that hangs and drifts off (`Dust`).
// Each is one draw. How they move is sums of their own, tested; Trucks.tsx says when.
import { Color, IcosahedronGeometry, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { LITE } from '../device.ts';
import { Puffs } from '../world/puffs.ts';

const G = 9.81;
type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; lasts: number; big: number; floor: number };
/** Bits in the air, the oldest given up when there are too many. */
export class Bits {
    readonly list: Bit[] = [];
    private next = 0;
    constructor(readonly most: number, private readonly falls: number, private readonly drag: number) {}
    throw(b: Omit<Bit, 'age'>) {
        const n = { ...b, age: 0 };
        if (this.list.length < this.most) this.list.push(n); else { this.list[this.next] = n; this.next = (this.next + 1) % this.most; }
    }
    /** `wind` (m/s) takes what is light with it. */
    step(dt: number, windX = 0, windZ = 0) {
        const k = Math.exp(-this.drag * dt);
        for (let i = this.list.length - 1; i >= 0; i--) {
            const b = this.list[i]!;
            b.age += dt;
            if (b.age >= b.lasts) { this.list[i] = this.list[this.list.length - 1]!; this.list.pop(); this.next = 0; continue; }
            b.vy = b.vy * k - G * this.falls * dt; b.vx = windX + (b.vx - windX) * k; b.vz = windZ + (b.vz - windZ) * k;
            b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
            // (it lies where it falls)
            if (b.y < b.floor) { b.y = b.floor; b.vy = 0; b.vx *= 0.2; b.vz *= 0.2; }
        }
    }
}

const EARTH = new Color('#8a6a4a'), WHITE = new Color('#ffffff');
export class Spray {
    readonly clods = new Bits(LITE ? 60 : 130, 1, 0.15);
    readonly dust = new Bits(LITE ? 70 : 150, -0.025, 1.6);
    readonly mesh: InstancedMesh;
    readonly puffs: Puffs;
    private readonly tint = EARTH.clone();
    private readonly mat = new MeshStandardMaterial({ color: '#6b4a2c', roughness: 1, flatShading: true });
    private readonly m = new Matrix4(); private readonly q = new Quaternion(); private readonly p = new Vector3(); private readonly s = new Vector3(); private readonly up = new Vector3(0.6, 0.64, 0.48);
    constructor() {
        this.mesh = new InstancedMesh(new IcosahedronGeometry(1, 0), this.mat, this.clods.most);
        this.mesh.name = 'jordkokor'; this.mesh.frustumCulled = false; this.mesh.visible = false;
        this.puffs = new Puffs('jorddamm', this.dust.most, false, this.tint);
    }
    /** A wheel at (x, y, z), the ground's height there, digs: back along (bx, bz) at `v` m/s; `hard` 0..1. `dry` 0..1: how much of it is dust. */
    dig(x: number, y: number, z: number, bx: number, bz: number, v: number, hard: number, dry: number) {
        const r = Math.random, side = () => (r() - 0.5) * 2;
        if (r() < hard) this.clods.throw({ x: x + side() * 0.3, y: y + 0.12, z: z + side() * 0.3, vx: bx * v * (0.2 + 0.4 * r()) + side() * 0.9, vy: 1.5 + r() * (1.5 + v * 0.28), vz: bz * v * (0.2 + 0.4 * r()) + side() * 0.9, lasts: 0.9 + r() * 1.1, big: 0.03 + 0.07 * r() * r(), floor: y });
        if (r() < hard * dry) this.dust.throw({ x: x + side() * 0.35, y: y + 0.25, z: z + side() * 0.35, vx: bx * v * 0.18 + side() * 0.7, vy: 0.5 + r() * 0.8, vz: bz * v * 0.18 + side() * 0.7, lasts: 1.3 + r() * 1.5, big: 0.9 + 0.9 * r(), floor: y + 0.15 });
    }
    /** Down hard at `v` m/s: a ring of it round the wheel. */
    burst(x: number, y: number, z: number, v: number, dry: number) {
        const n = Math.min(12, 3 + v * 1.5);
        for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + Math.random(); this.dig(x, y, z, Math.cos(a), Math.sin(a), 3 + v * 1.4, 1, dry); }
    }
    draw(dt: number, windX: number, windZ: number, snowy: boolean) {
        this.clods.step(dt); this.dust.step(dt, windX, windZ);
        this.tint.copy(snowy ? WHITE : EARTH); this.mat.color.set(snowy ? '#dfe7f0' : '#6b4a2c');
        const c = this.clods.list;
        c.forEach((b, i) => {
            const big = b.big * Math.min(1, (b.lasts - b.age) * 4);
            this.mesh.setMatrixAt(i, this.m.compose(this.p.set(b.x, b.y, b.z), this.q.setFromAxisAngle(this.up, b.y > b.floor ? b.age * 9 + i : i), this.s.set(big, big * 0.7, big * 1.2)));
        });
        this.mesh.count = c.length; this.mesh.visible = c.length > 0;
        if (c.length) this.mesh.instanceMatrix.needsUpdate = true;
        for (const b of this.dust.list) { const t = b.age / b.lasts; this.puffs.put(b.x, b.y, b.z, b.big * (1 + 2.6 * t), 0.5 * Math.min(1, b.age * 7) * (1 - t) ** 1.4); }
        this.puffs.flush();
    }
    dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); this.mesh.dispose(); this.puffs.dispose(); }
}
