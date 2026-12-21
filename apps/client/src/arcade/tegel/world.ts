import * as T from 'three';
import { joined, painted, placed } from '../../world/painted.ts';
import { rng } from '../games/kit.ts';
import { ROOF } from '../games/tegelkross.ts';

const brass = '#db8740', dark = '#20304a', ivory = '#ffe0a2', red = '#bf4535';
const tau = Math.PI * 2;
type XYZ = [number, number, number];

// Bake each rigid assembly once, including all of its brass trim and rivets.
class Parts {
    parts: T.BufferGeometry[] = [];
    add(shape: T.BufferGeometry, colour: string, at: XYZ, turn?: XYZ) {
        this.parts.push(painted(placed(shape, at, undefined, turn), colour));
    }
    block(colour: string, at: XYZ, size: XYZ, turn?: XYZ) {
        this.add(new T.BoxGeometry(...size), colour, at, turn);
    }
    cone(colour: string, at: XYZ, top: number, bottom: number, height: number, sides = 10) {
        this.add(new T.CylinderGeometry(top, bottom, height, sides), colour, at);
    }
    ring(colour: string, at: XYZ, radius: number, thickness: number) {
        this.add(new T.TorusGeometry(radius, thickness, 6, 64), colour, at, [Math.PI / 2, 0, 0]);
    }
    build(scene: T.Scene, shadow = false) {
        const mesh = new T.Mesh(joined(this.parts, true), new T.MeshStandardMaterial({ vertexColors: true, roughness: .66 }));
        mesh.castShadow = mesh.receiveShadow = shadow;
        scene.add(mesh);
        return mesh;
    }
}

export function forge(scene: T.Scene) {
    const p = new Parts();
    p.block(dark, [120,-12,158], [254,22,294]);
    for (let i = 0; i < 12; i++) {
        p.block(i % 2 ? '#263c55' : '#293f58', [10 + i * 20,-1,158], [19.65,2,286]);
    }
    const ink = '#496079';
    for (const r of [14,39,42]) p.ring(ink,[120,.1,181],r,.48);
    for (let i = 0; i < 32; i++) {
        const a = i * tau / 32, len = i % 4 ? 3 : 8;
        p.block(ink,[120 + 34 * Math.sin(a),.12,181 + 34 * Math.cos(a)],[1,.2,len],[0,a,0]);
    }
    for (const side of [-1,1]) {
        for (const sign of [-1,1]) p.block(ink,[120+side*5,.15,181+sign*13],[1.3,.3,28],[0,side*sign*.36,0]);
        const x = 120 + side * 125;
        p.block(brass,[x,1,160],[10,8,282]);
        p.block(dark,[x,5,160],[7,2,282]);
        p.block('#ffc35b',[x,6,160],[1.6,1,282]);
        p.block(ink,[120 + side * 114,.05,160],[.65,.2,279]);
        for (let j = 0; j < 8; j++) {
            const z = 23 + j * 39;
            p.block(red,[x,3,z],[13,9,10]);
            p.cone(ivory,[x,8,z],2,2.4,1.8,6);
        }
        // Outboard lift turbines.
        for (const z of [65,245]) {
            const cx = x + side * 34;
            p.block(dark,[cx-side*15,-11,z],[46,12,16]);
            p.cone(red,[cx,-15,z],28,22,19,32);
            p.cone(dark,[cx,-5,z],27,26,3,32);
            p.ring(brass,[cx,-3,z],27,2);
        }
    }
    p.block(red,[120,1,ROOF-5],[265,11,10]);
    p.block(brass,[120,7,ROOF-5],[265,2,4]);
    for (let j = 0; j < 17; j++) p.block(ivory,[8+14*j,8,ROOF-5],[6,1,3]);
    p.build(scene,true);
    const blade = new Parts();
    for (let i = 0; i < 8; i++) {
        const a = tau * i / 8;
        blade.block('#6897a0',[14*Math.sin(a),0,14*Math.cos(a)],[6,1,20],[0,a,.36]);
    }
    blade.cone(brass,[0,1,0],4,7,7);
    const fan = blade.build(scene);
    const fans = [fan,fan.clone(),fan.clone(),fan.clone()];
    fans.forEach((f,i) => {
        f.position.set(i % 2 ? 279 : -39,-1,i < 2 ? 65 : 245);
        scene.add(f);
    });
    return fans;
}

export function sky(scene: T.Scene) {
    const rand = rng(812);
    scene.fog = new T.Fog('#ffb38b', 615, 1150);
    const land = new Parts();
    for (const side of [-1,1]) for (let j = 0; j < 10; j++) {
        const x = 120 + side * (230 + rand() * 270), z = -200 + j * 55, y = -70 - rand() * 160;
        const radius = 30 + rand() * 54;
        land.cone('#4d3852',[x,y-80,z],radius,4,160,7);
        land.cone('#267579',[x,y,z],radius*.94,radius,10,7);
        for (let k = 0; k < 15; k++) {
            const dx = (rand()-.5)*radius*1.25, dz = (rand()-.5)*radius*1.25;
            const h = 12 + rand()*34;
            land.cone(k%2 ? '#154653' : '#1c6361',[x+dx,y+h/2,z+dz],0,h*.25,h,6);
        }
        if (j % 3) continue;
        land.cone(ivory,[x,y+32,z],10,16,66);
        land.cone(red,[x,y+74,z],0,18,22);
        land.cone(dark,[x,y+56,z],14,14,8);
        land.block(brass,[x+12,y+36,z],[22,14,12]);
        land.cone(red,[x+22,y+58,z],4,6,46);
        for (let k = 0; k < 4; k++) land.cone(ivory,[x+22,y+58+6*k,z],5,5,2);
    }
    land.build(scene);
    const clouds = new Parts();
    for (let i = 0; i < 95; i++) {
        const x = rand()*1500-600, y = -250-rand()*260, z = rand()*800-560;
        for (let j = 0; j < 4; j++) {
            clouds.add(new T.DodecahedronGeometry(20+rand()*39,0).scale(1.6,.67,1), '#ffdfbf', [x+j*32,y,z+rand()*19]);
        }
    }
    const balloon = new Parts();
    for (let i = 0; i < 12; i++) {
        balloon.add(new T.SphereGeometry(28,4,14,i*tau/12,tau/12).scale(1,1.22,1),i%2 ? ivory : red,[0,0,0]);
    }
    balloon.cone(brass,[0,33,0],5,7,4);
    balloon.cone(red,[0,-29,0],14,8,12);
    balloon.block(brass,[0,-49,0],[13,10,13]);
    for (const x of [-5,5]) for (const z of [-5,5]) balloon.block(dark,[x,-40,z],[1,14,1]);
    const first = balloon.build(scene), second = first.clone();
    second.scale.setScalar(.68);
    scene.add(second);
    const mist = clouds.build(scene);
    return (t: number) => {
        mist.position.x = Math.sin(t*.048)*90;
        first.position.set(-110+Math.sin(t*.18)*19,-24+Math.cos(t*.32)*12,127);
        second.position.set(368,-38+Math.sin(t*.38)*14,12+Math.sin(t*.13)*36);
    };
}

export function sled(scene: T.Scene) {
    const p = new Parts();
    p.block(dark,[0,4,0],[48,7,10]);
    p.block('#12aab3',[0,8,0],[42,3,9]);
    p.block('#befff5',[0,10,-3],[40,1.2,2]);
    for (const s of [-1,1]) {
        p.block(brass,[s*21,6,0],[6,11,11]);
        p.cone(ivory,[s*21,12,0],1.6,2,1,6);
        p.block(ivory,[s*2,10,1],[1,.8,5],[0,s*.85,0]);
    }
    return p.build(scene,true);
}
