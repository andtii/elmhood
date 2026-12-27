import { onSteel } from './grind.ts';
import { BoxGeometry, Color, InstancedMesh, MeshBasicMaterial, Object3D } from 'three';
import type { Surface } from '../ambience/town.ts';

/** Wheel contact, in world space. A short pool shared by the two tracks and flying chips. */
export class Contact {
    private readonly marks = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 48);
    private readonly mark = new Object3D();
    private readonly colour = new Color();
    private readonly pool = Array.from({ length: 48 }, () => ({ x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, life: 0, yaw: 0, length: 0, colour: 0 }));
    private next = 0;
    private emit = 0;
    private readonly reduced = matchMedia('(prefers-reduced-motion: reduce)');

    constructor() {
        this.marks.frustumCulled = false;
        this.marks.visible = false;
    }

    step(parent: Object3D, dt: number, x: number, y: number, z: number, yaw: number, v: number, surface: Surface | 'park', anim: string, ledge: boolean) {
        const power = anim === 'sb-power', steel = !ledge && onSteel(anim);
        const grass = surface === 'grass' || surface === 'forest', dirt = surface === 'gravel', snow = surface === 'snow';
        const loose = (grass || dirt || snow) && (anim === 'sb' || anim === 'sb-push' || anim === 'sb-crouch');
        if (v > 1 && (loose || steel || power) && !this.reduced.matches) {
            if (!this.marks.parent) parent.add(this.marks);
            const sn = Math.sin(yaw), cs = Math.cos(yaw);
            this.emit += Math.min(dt, .08) * (power ? 35 : steel ? 45 : 23);
            while (this.emit >= 1) {
                this.emit--;
                const back = .2 + this.emit * v / 35;
                for (const side of [-1, 1]) {
                    const p = this.pool[this.next++ % this.pool.length];
                    const speed = side * (.25 + Math.random() * 1.4);
                    const offset = side * (power ? .24 : .06);
                    p.x = x + sn * back + cs * offset; p.z = z + cs * back - sn * offset; p.y = y + .012;
                    p.dx = cs * speed; p.dz = -sn * speed; p.dy = .35 + Math.random() * 1.75;
                    p.yaw = yaw;
                    p.life = power ? .6 : .12 + Math.random() * .14;
                    p.length = power ? v / 35 + .01 : 0;
                    p.colour = power ? 0x494848 : steel ? (side > 0 ? 0xffc247 : 0xfff1a3) : grass ? (side > 0 ? 0x92ad43 : 0x607d35) : snow ? (side > 0 ? 0xffffff : 0xdfe9f4) : (side > 0 ? 0xcbb695 : 0x7d5a3a);
                }
            }
        } else if (!this.marks.visible) return;
        const m = this.mark;
        let n = 0;
        for (const p of this.pool) {
            if (p.life <= 0) continue;
            const size = Math.min(1, p.life * 9);
            if (p.length) {
                m.rotation.set(0, p.yaw, 0);
                m.scale.set(.026 * size, .005, p.length);
            } else {
                p.dy -= 11 * dt;
                p.x += p.dx * dt; p.y += p.dy * dt; p.z += p.dz * dt;
                m.rotation.set(p.dy, p.yaw, p.dx);
                m.scale.set(.019 * size, .014 * size, .072 * size);
            }
            p.life -= dt;
            m.position.set(p.x, p.y, p.z); m.updateMatrix();
            this.marks.setMatrixAt(n, m.matrix);
            this.marks.setColorAt(n++, this.colour.setHex(p.colour));
        }
        this.marks.count = n;
        this.marks.visible = !!n;
        if (n) this.marks.instanceMatrix.needsUpdate = this.marks.instanceColor!.needsUpdate = true;
    }

    dispose() {
        this.marks.removeFromParent();
        this.marks.geometry.dispose(); this.marks.material.dispose(); this.marks.dispose();
    }
}
