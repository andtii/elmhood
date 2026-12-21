import * as T from 'three';
import { joined, painted, placed, rod } from '../../world/painted.ts';
import { rng } from '../games/kit.ts';

const ink = '#18243b', steel = '#60738a', cream = '#fff3cf', gold = '#ffae13', red = '#ee4031';
export const gauge = 3.6;
export const trackX = (lane: number) => (lane - 1) * gauge;

class Model {
    parts: T.BufferGeometry[] = [];
    box(c: string, x: number, y: number, z: number, w: number, h: number, d: number, roll = 0) {
        this.parts.push(painted(placed(new T.BoxGeometry(w,h,d), [x,y,z], [1,1,1], [0,0,roll]), c));
    }
    round(c: string, x: number, y: number, z: number, top: number, bottom: number, h: number, axis = 'y', n = 12) {
        const part = new T.CylinderGeometry(top,bottom,h,n);
        if (axis === 'z') part.rotateX(Math.PI / 2);
        if (axis === 'x') part.rotateZ(Math.PI / 2);
        this.parts.push(painted(part.translate(x,y,z), c));
    }
    beam(c: string, a: [number,number,number], b: [number,number,number], r: number) {
        this.parts.push(painted(rod(new T.Vector3(...a), new T.Vector3(...b), r), c));
    }
    finish() { return joined(this.parts, true); }
}

// A postal railcar built around a tiny aircraft engine and a pair of brass exhausts.
function car() {
    const m = new Model();
    m.box(ink,0,.33,0,1.58,.27,2);
    m.box('#cc471a',0,.52,0,1.86,.18,2.13);
    m.box(gold,0,.68,0,1.82,.22,2.08);
    m.box(ink,0,.86,-.25,1.26,.24,1.34);
    m.round(gold,0,1.04,-.25,.62,.62,1.45,'z',16);
    m.round(ink,0,1.04,.5,.5,.5,.1,'z',16);
    for (let j=-3;j<=3;j++) m.box(steel,0,1.04+j*.105,.56,.81-Math.abs(j)*.08,.04,.05);
    m.box(cream,0,1.65,-.25,.18,.04,1.36);
    m.box(ink,0,.4,1.12,2,.14,.18);
    for (const s of [-1,1]) {
        m.box(gold,s*.788,.89,.06,.36,.25,1.77);
        m.box(cream,s*.79,.94,.87,.32,.11,.21);
        m.round(ink,s*.65,1.23,.42,.23,.23,.85,'z');
        m.round('#deb06a',s*.65,1.23,.86,.216,.24,.14,'z');
        m.round(ink,s*.65,1.23,.94,.156,.156,.03,'z');
        m.round('#ff5538',s*.65,1.23,.96,.095,.095,.02,'z');
        m.round(ink,s*.69,.69,1.06,.153,.153,.13,'z');
        m.round('#ff3226',s*.69,.69,1.14,.12,.12,.06,'z');
        for (const z of [-.68,.68]) {
            m.round(ink,s*.78,.29,z,.31,.31,.24,'x',18);
            m.round(steel,s*.91,.29,z,.24,.24,.05,'x');
            m.round(gold,s*.95,.29,z,.12,.12,.06,'x');
        }
        m.beam(steel,[s*.48,1.37,-.63],[s*.73,1.97,-.5],.045);
        m.box(red,s*.79,1.99,-.5,.4,.13,.14);
    }
    m.box(ink,0,1.99,-.5,1.45,.077,.085);
    m.beam(ink,[-.83,.98,-.6],[-.83,2.32,-.6],.021);
    m.box(red,-.83,2.16,-.33,.038,.29,.58);
    m.box(cream,-.83,2.16,-.32,.044,.055,.55);
    return m.finish();
}

function engine() {
    const m = new Model();
    m.box(ink,0,.48,-4,2.74,.65,8);
    m.box('#b32236',0,1.67,-4,2.82,1.94,7.92);
    m.box(red,0,2.72,-1.47,2.76,1.51,2.9);
    m.box(ink,0,3.54,-1.47,2.95,.18,3.08);
    m.box(steel,0,2.69,-5.38,2.72,.23,4.87);
    m.box(cream,0,1.97,-4,2.85,.29,8);
    m.box(ink,0,1.33,0,1.26,.72,.13);
    for (let i=0;i<4;i++) m.box(steel,0,1.1+i*.15,.08,1.16,.045,.04);
    for (const s of [-1,1]) {
        m.box('#193648',s*.63,2.79,0,1.14,.92,.1);
        m.box('#65929a',s*.63,3.06,.056,1.07,.24,.03);
        m.box('#193648',s*1.39,2.79,-1.3,.04,.9,1.9);
        m.round(ink,s*.99,1.4,.05,.33,.33,.24,'z');
        m.round('#fff9b4',s*.99,1.4,.2,.26,.26,.1,'z');
        for (let i=0;i<5;i++) {
            m.box(ink,s*1.42,1.35,-3.45-i*.83,.05,.78,.62);
            m.box(gold,s*(.18+i*.26),.55,.038,.17,.48,.06,-s*.55);
        }
    }
    return m.finish();
}

function hurdle() {
    const m = new Model();
    m.box(cream,0,.63,0,3,.49,.25);
    for (let i=-3;i<=3;i++) m.box(red,i*.4,.63,.13,.21,.51,.035,-.44);
    for (const s of [-1,1]) {
        m.box(ink,s*1.26,.35,0,.15,.7,.42);
        m.round(gold,s*1.26,.99,0,.11,.15,.23);
    }
    return m.finish();
}

function lamp() {
    const m = new Model();
    m.round('#fffbc1',0,0,0,.24,.24,.61);
    for (const s of [-1,1]) {
        m.round('#ffb413',0,s*.35,0,.31,.31,.13);
        m.box('#ffb413',s*.23,0,0,.044,.65,.09);
    }
    m.parts.push(painted(new T.TorusGeometry(.68,.069,8,24),'#67ffe5'));
    return m.finish();
}

function heart() {
    const m = new Model();
    for (const s of [-1,1]) {
        m.box('#ff3251',s*.175,0,0,.49,.99,.31,-s*Math.PI/4);
        m.round('#ff3251',s*.35,.35,0,.245,.245,.31,'z');
    }
    m.box(cream,0,.06,.17,.48,.125,.02);
    m.box(cream,0,.06,.17,.125,.48,.02);
    return m.finish();
}

function track() {
    const m = new Model();
    m.box('#625462',0,-.55,0,11.8,.74,12);
    for (const x of [-gauge,0,gauge]) {
        m.box('#443c4a',x,-.178,0,2.86,.05,12);
        for (let i=0;i<12;i++) m.box(i%2 ? '#915e46':'#785042',x,-.14,i-5.5,2.68,.12,.43);
        for (const s of [-1,1]) {
            m.box(steel,x+s*.78,-.056,0,.145,.11,12);
            m.box('#f5d1a0',x+s*.78,0,0,.16,.022,12);
        }
    }
    for (const s of [-1,1]) {
        m.box('#334459',s*5.82,.03,0,.15,.43,12);
        m.box('#e08c47',s*5.82,.9,0,.12,.11,12);
        for (let i=-5;i<6;i+=2) m.box(ink,s*5.82,.47,i,.11,1,.14);
    }
    return m.finish();
}

function verge(seed: number) {
    const r = rng(seed + 12), m = new Model();
    for (const s of [-1,1]) {
        m.box('#75844b',s*21,-1,0,30,1.44,12);
        for (let i=0;i<22;i++) {
            const x = s*(6.45 + r()*21), z = r()*12-6, h = 2+r()*10;
            m.round('#573c38',x,h*.19,z,.11,.23,h*.53,'y',5);
            const pine = i%5 !== 0;
            m.round(pine ? '#15474a':'#d55226',x,h*.47,z,0,h*.22,h*.61,'y',7);
            m.round(pine ? '#286052':'#ff9930',x,h*.71,z,0,h*.162,h*.62,'y',7);
        }
    }
    return m.finish();
}

function bridge() {
    const m = new Model();
    for (const s of [-1,1]) {
        m.box('#913839',s*6,3,0,.4,7,.42);
        m.box(red,s*6,6.45,0,.44,.28,12);
        for (const k of [-1,1]) m.beam('#ae4840',[s*6,.2,0],[s*6,6.4,k*6],.18);
        m.box(cream,s*6,2,0,.43,.48,.44);
    }
    m.box('#a33c37',0,6.43,0,12,.34,.34);
    return m.finish();
}

export function models() {
    return { car: car(), train: engine(), bar: hurdle(), lamp: lamp(), heart: heart(), track: track(),
        woods: [verge(1),verge(2),verge(3)], bridge: bridge() };
}
