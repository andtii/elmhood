import { BoxGeometry, CylinderGeometry, DodecahedronGeometry, Group, Mesh, MeshStandardMaterial, type BufferGeometry } from 'three';
import { joined, painted, placed } from '../../world/painted.ts';
import { rng } from '../games/kit.ts';
import { NX, NY } from '../games/sparvaxel.ts';

const black = '#182335', brass = '#ffae31', milk = '#fff4d2', red = '#ce3421', wood = '#88402b';
const half = Math.PI / 2;

class Parts {
    bits: BufferGeometry[] = [];
    box(c: string, x: number, y: number, z: number, w: number, h: number, d: number, roll = 0) {
        this.bits.push(painted(placed(new BoxGeometry(w, h, d), [x,y,z], [1,1,1], [0,0,roll]), c));
    }
    tube(c: string, x: number, y: number, z: number, r: number, h: number, axis = 'y', top = r, sides = 20) {
        const g = new CylinderGeometry(top, r, h, sides);
        if (axis === 'x') g.rotateZ(-half);
        if (axis === 'z') g.rotateX(half);
        this.bits.push(painted(g.translate(x,y,z), c));
    }
    rock(c: string, x: number, y: number, z: number, r: number, h: number) {
        this.bits.push(painted(placed(new DodecahedronGeometry(1), [x,y,z], [r,h,r]), c));
    }
    mesh() {
        const m = new Mesh(joined(this.bits, true), new MeshStandardMaterial({vertexColors:true, roughness:.74}));
        m.castShadow = m.receiveShadow = true;
        return m;
    }
}

// Local +X is the smokebox end. The coupled wheels turn about the Z axle.
export function locomotive(c: string) {
    const p = new Parts(), group = new Group();
    p.box(black,0,.33,0,1.94,.18,.72);
    p.box(c,0,.43,0,2,.08,.82);
    p.box(brass,0,.49,0,1.98,.045,.84);
    p.tube(c,.23,.79,0,.335,1.25,'x');
    for (const x of [-.26,.12,.61]) p.tube(brass,x,.79,0,.35,.049,'x');
    p.tube(black,.86,.79,0,.36,.19,'x');
    p.tube(brass,.965,.79,0,.316,.04,'x');
    p.tube(black,.99,.79,0,.274,.04,'x');
    for (let i=0;i<10;i++) p.tube('#adb5ac',1.02,.79+.23*Math.cos(i*.628),.23*Math.sin(i*.628),.017,.02,'x');
    p.tube(brass,1.03,.79,0,.132,.066,'x');
    p.tube('#fffed8',1.07,.79,0,.102,.03,'x');
    p.tube(black,.65,1.28,0,.114,.36,'y',.15);
    p.tube(brass,.65,1.42,0,.158,.055);
    p.tube(black,.65,1.54,0,.22,.18,'y',.18);
    p.tube(brass,-.05,1.18,0,.124,.2);
    p.tube(brass,-.05,1.31,0,.124,.08,'y',.08);
    p.box(c,-.66,.86,0,.69,.74,.8);
    p.box(brass,-.66,.82,0,.71,.04,.82);
    for (const s of [-1,1]) {
        p.box(black,-.66,1.16,s*.403,.5,.44,.03);
        for (const x of [-.78,-.54]) p.box('#83d9ec',x,1.17,s*.427,.18,.34,.02);
        p.box(black,-.314,1.24,s*.228,.03,.24,.21);
        p.box(c,-.66,1.32,s*.36,.69,.2,.08);
        p.tube(brass,-.66,.667,s*.412,.111,.022,'z');
        p.tube(red,-.66,.667,s*.43,.08,.02,'z');
        p.box(black,1.06,.34,s*.26,.16,.12,.12);
        p.tube(black,1.15,.34,s*.26,.113,.07,'x');
        p.box(c,1.06,.17,s*.19,.28,.09,.38,-.54);
        for (const x of [.98,1.06,1.14]) p.box(brass,x,.2-(x-1.06)*.6,s*.38,.026,.1,.036,-.54);
    }
    p.box(black,-.66,1.46,0,.91,.12,1.02);
    p.box('#33465b',-.66,1.545,0,.86,.055,.82);
    for (const z of [-.28,-.14,0,.14,.28]) p.box(black,-.66,1.58,z,.8,.024,.027);
    group.add(p.mesh());
    const wheels = [-.67,-.16,.35,.78].map(x => {
        const w = new Parts(), r = x>.4 ? .169 : .247;
        w.tube(black,0,0,0,r,.78,'z');
        for (const s of [-1,1]) {
            w.tube('#ac998a',0,0,s*.392,r,.041,'z');
            w.tube(red,0,0,s*.421,r*.82,.03,'z');
            for (let k=0;k<4;k++) w.box(black,0,0,s*.44,r*1.52,.025,.02,k*Math.PI/4);
            w.tube(brass,0,0,s*.462,.061,.04,'z');
        }
        const m = w.mesh(); m.position.set(x,r,0); group.add(m); return m;
    });
    const bar = new Parts();
    for (const s of [-1,1]) bar.box('#fff2d6',-.16,.24,s*.49,1.11,.064,.043);
    const rods = bar.mesh(); group.add(rods);
    return {group, roll(a:number) {
        for (const m of wheels) m.rotation.z = -a;
        rods.position.set(.103*Math.cos(a),-.103*Math.sin(a),0);
    }};
}

export function viaduct() {
    const p = new Parts();
    for (let x=-14;x<=14;x+=2) {
        p.box(wood,x,-2,0,.46,3.55,.88);
        p.box('#462c28',x,-.55,0,.58,.2,1.03);
        for (const s of [-1,1]) p.box(wood,x+s*.47,-1.03,0,1.58,.22,.76,s*.91);
    }
    p.box('#62362a',0,-.31,0,30,.31,1.22);
    for (let i=-50;i<=50;i++) p.box('#bc6940',i*.3,-.13,0,.21,.11,1.44);
    for (const s of [-1,1]) p.box('#4e5761',0,-.04,.36*s,30,.08,.09);
    return p.mesh();
}

function pine(p:Parts,x:number,y:number,z:number,r:number) {
    p.tube(wood,x,y+r*.45,z,r*.12,r,'y',r*.12,5);
    for (let j=0;j<3;j++) p.tube(['#09584e','#12805c','#46a764'][j]!,x,y+r*(1+j*.48),z,r*(.86-j*.14),r*1.37,'y',0,7);
}

function light(p:Parts,x:number,y:number,z:number,r:number) {
    for(let i=0;i<5;i++) p.tube(i%2 ? red : milk,x,y+(i+.5)*r,z,(1-i*.09)*r,r,'y',(.91-i*.09)*r,12);
    p.tube(black,x,y+5*r,z,.86*r,.22*r);
    p.tube('#ffcf50',x,y+5.58*r,z,.51*r,r);
    p.tube(red,x,y+6.36*r,z,.82*r,.7*r,'y',0);
    p.tube(black,x,y+6.85*r,z,.06*r,.62*r);
}

export function islands(title:boolean) {
    const p = new Parts(), rand = rng(241);
    const island = (x:number,z:number,r:number,tower:boolean) => {
        const y = -2.2;
        p.tube('#94ebd8',x,-3.96,z,r*1.24,.06,'y',r*1.24,12);
        p.tube('#ad8060',x,-3.13,z,r*1.09,1.7,'y',r*.89,12);
        p.tube('#a7c853',x,y,z,r*.93,.24,'y',r*.93,12);
        if (tower) light(p,x,y,z,r*.34);
        for(let i=0;i<8;i++) {
            const a = i*.785, s = r*(.47+rand()*.36);
            const xx=x+s*Math.cos(a), zz=z+s*Math.sin(a);
            if(i%3===0) p.rock('#a39885',xx,y,zz,r*.29,r*.3);
            else pine(p,xx,y,zz,r*(.18+rand()*.26));
        }
    };
    if(title) {
        island(1,-5,2.5,true); island(-5,-1,2.4,false); island(-4,-7,3.2,false);
        island(5,-3,1.6,false);
    } else {
        for(const s of [-1,1]) {
            for(let i=-3;i<=3;i++) island(s*(27+rand()*5),i*7,2.7+rand()*1.7,i===s*2);
            for(let i=-2;i<=2;i++) island(i*9,s*(22+rand()*3),3+rand()*1.5,false);
        }
    }
    for(let i=0;i<700;i++) {
        const r=title?18:95;
        p.box(i%3?'#5ad4cd':'#affff0',(rand()-.5)*r,-3.985,(rand()-.5)*r,r*(.003+rand()*.021),.02,r*.0013);
    }
    return p.mesh();
}

export function board() {
    const p=new Parts();
    p.box(wood,0,-2.14,0,NX+1.4,3.86,NY+1.4);
    p.box(brass,0,-.25,0,NX+1.5,.18,NY+1.5);
    p.box('#5d332a',0,-.12,0,NX+1.4,.22,NY+1.4);
    p.box('#104449',0,-.06,0,NX,.12,NY);
    for(let x=0;x<NX;x++) for(let y=0;y<NY;y++) {
        const cx=x-NX/2+.5, cy=y-NY/2+.5;
        if((x+y)%2) p.box('#154c50',cx,.002,cy,1,.004,1);
        p.box('#377070',cx,.007,cy,.076,.008,.076);
    }
    for(const s of [-1,1]) {
        for(let i=0;i<NX;i++) p.box(i%2?milk:red,i-NX/2+.5,.03,s*(NY/2+.21),1,.13,.42);
        for(let i=0;i<NY;i++) p.box(i%2?milk:red,s*(NX/2+.21),.03,i-NY/2+.5,.42,.13,1);
    }
    return p.mesh();
}

export function ticket() {
    const p = new Parts();
    p.box('#eb7906',0,0,0,1.34,.14,.9);
    p.box('#ffd430',0,.08,0,1.28,.05,.84);
    for(const x of [-.52,.52]) p.box('#8b4411',x,.12,0,.045,.02,.7);
    p.box(milk,0,.14,0,.54,.04,.14);
    p.box(milk,0,.14,0,.14,.04,.54);
    return p.mesh();
}
