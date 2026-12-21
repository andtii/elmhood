import * as T from 'three';
import { synth } from '../../ambience/synth.ts';
import { rng } from '../games/kit.ts';
import type { Burst } from '../games/tegelkross.ts';

const { tone, hiss } = synth({ tone: .002, hiss: .001 });
export function sound(e: Burst) {
    switch (e.kind) {
        case 'rail': tone(790,.08,.026); break;
        case 'launch': tone(270,.22,.11,'triangle',0,3); break;
        case 'catch': tone(310,.14,.16,'triangle',0,.56); break;
        case 'lost': tone(260,.6,.14,'triangle',0,.22); break;
        case 'fire': hiss(.6,.32,470); tone(120,.6,.1,'sawtooth',0,3); break;
        case 'perfect': case 'wide': case 'clear': case '*':
            [392,494,587,784].forEach((hz,i) => tone(hz,.42,.095,'sine',i*.065));
            break;
        default:
            hiss(.085,.15,1150);
            tone([392,440,494,587,659,784,880,988][Math.min(7,e.chain-1)]!, .23,.12,'triangle');
    }
}

type Chip = { x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; colour: string };
export class Effects {
    private chips: Chip[] = [];
    private rand = rng(919);
    private mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial(), 360);
    private pose = new T.Object3D();
    private colour = new T.Color();
    constructor(scene: T.Scene) {
        this.mesh.frustumCulled = false;
        scene.add(this.mesh);
    }
    burst(e: Burst) {
        const small = ['rail','launch','catch','crack'].includes(e.kind);
        const count = e.kind === 'clear' ? 100 : small ? 5 : 17;
        for (let i = 0; i < count; i++) {
            const v = (small ? 36 : 110) * this.rand();
            this.chips.push({
                x: e.x, y: 8, z: e.y, vx: Math.sin(i*2.4)*v, vz: Math.cos(i*2.4)*v,
                vy: 24 + this.rand() * (small ? 30 : 105), size: (small ? 2 : 5)*(.35+this.rand()),
                colour: i%4 ? e.colour : '#ffeb97',
            });
        }
        if (this.chips.length > 360) this.chips.splice(0,this.chips.length-360);
    }
    reset() { this.chips.length = 0; }
    draw(dt: number) {
        this.chips = this.chips.filter(c => c.y > 0);
        const m = this.mesh, p = this.pose;
        m.count = this.chips.length;
        this.chips.forEach((c,i) => {
            c.x += c.vx*dt; c.z += c.vz*dt; c.y += c.vy*dt; c.vy -= 380*dt;
            p.position.set(c.x,c.y,c.z);
            p.rotation.set(c.y*.3,c.x,c.z*.12);
            p.scale.set(c.size,c.size*.55,c.size*.75);
            p.updateMatrix();
            m.setMatrixAt(i,p.matrix);
            m.setColorAt(i,this.colour.set(c.colour));
        });
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
}
