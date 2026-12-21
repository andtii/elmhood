import * as T from 'three';
import { Model, pine } from '../model.ts';
import { rng } from '../games/kit.ts';
import { stallAng } from '../games/depotCard.ts';

export const yaw = (i: number) => -stallAng(i) - Math.PI / 2;
const steel = '#233449', brass = '#efac52', iron = '#101d30', snow = '#d5ebff', wood = '#884431';
const wireHeight = (i: number) => 3.68 - .53 * Math.sin(Math.PI * i / 10);
const cross = Math.PI / 2;
function rails(m: Model, start: number, end: number) {
    for (let z = start; z < end; z += .37) m.block('#654438', [0, -.09, z], [1.71, .1, .19]);
    for (const x of [-.57, .57]) {
        m.block(steel, [x, -.04, (start + end) / 2], [.12, .11, end - start]);
        m.block('#a2afbb', [x, .02, (start + end) / 2], [.083, .025, end - start]);
    }
}
export function landscape() {
    const m = new Model(), rand = rng(395);
    m.block(snow, [0, -.65, 0], [100, 1, 100]);
    rails(m, 3.4, 17);
    for (let i = 0; i < 145; i++) {
        const a = i * 2.4, r = 15 + rand() * 15;
        pine(m, Math.cos(a) * r, -.2, Math.sin(a) * r, 2 + rand() * 6, 2);
    }
    for (const s of [-1, 1]) {
        for (let i = 0; i < 16; i++) {
            const x = s * (6 + rand() * 7), z = rand() * 9;
            pine(m, x, -.2, z, 1.4 + rand() * 4, 2);
            m.oval('#f5fcff', [x, -.15, z], [1, .38, 1]);
        }
        // Split rail fences, telegraph poles and sagging wire.
        for (let i = 0; i < 16; i++) {
            const z = i * .67;
            m.block(wood, [s * 4.8, .29, z], [.13, 1, .15]);
            m.block(snow, [s * 4.8, .83, z], [.17, .12, .2]);
        }
        for (const y of [.24, .63]) m.block('#aa6543', [s * 4.8, y, 5], [.1, .14, 10]);
        for (const z of [.3, 7.3]) {
            m.block(wood, [s * 5.4, 1.8, z], [.18, 4, .18]);
            m.block(steel, [s * 5.4, 3.55, z], [1.42, .16, .14]);
        }
        for (const x of [4.85, 5.95]) {
            for (let i = 0; i < 10; i++) m.stick(iron, [x*s, wireHeight(i), .3+i*.7], [x*s, wireHeight(i+1), 1+i*.7], .022);
        }
    }
    m.add(new T.CylinderGeometry(3.55, 3.55, .08, 96), iron, [0, -.105, 0]);
    for (const r of [2.95, 3.43]) m.add(new T.TorusGeometry(r, .065, 6, 96), '#788493', [0, -.025, 0], undefined, [cross, 0, 0]);
    for (let i = 0; i < 72; i++) {
        const a = i * Math.PI / 36;
        m.block(i % 3 ? steel : brass, [3.2*Math.sin(a), -.014, 3.2*Math.cos(a)], [.14, .06, .25], [0,a,0]);
    }
    return m.mesh();
}
export function bridge() {
    const m = new Model();
    m.block('#354e63', [0, -.11, 0], [2.32, .16, 6.36]);
    rails(m, -3.2, 3.2);
    for (const x of [-1.12, 1.12]) {
        for (let z = -2.9; z <= 3; z += .58) m.block(steel, [x, .25, z], [.07, .55, .07]);
        m.block(brass, [x, .54, 0], [.08, .08, 5.9]);
        m.block('#da5733', [x, .06, 0], [.15, .16, 6.1]);
    }
    for (const x of [-.28,.28]) m.block('#fff4ab', [x,.08,-2.81], [.16,.05,.79], [0,-x * 2.7,0]);
    return m.mesh();
}

// Local origin at the pit. Each bay is a wedge, with keystones and a clerestory.
export function stall() {
    const m = new Model();
    rails(m, -12, -3.42);
    for (const s of [-1, 1]) {
        m.block('#a04430', [s*1.94, 1.68,-11], [1.08,3.7,3.8]);
        m.block('#742f28', [s*2.28, 1.7,-9.07], [.34,3.8,.34]);
        m.block('#473742', [s*1.98,.25,-9.05], [1,.75,.32]);
        for (let i=0;i<11;i++) m.block(i%2 ? '#c36242' : '#b45239', [s*(i%2 ? 1.76:1.88),i*.25+.62,-9.08], [.52,.17,.1]);
        m.block(steel, [s*1.43,1.08,-9], [.17,2.4,.22]);
        m.block(brass, [s*1.44,1.08,-8.86], [.044,2.4,.06]);
        m.block('#ffe399', [s*1.92,1.95,-8.9], [.22,.48,.28]);
        m.block(iron, [s*1.92,2.23,-8.9], [.38,.1,.38]);
        m.block(wood, [s*2.63,2,-11.2],[.44,4,4.2],[0,-s*.2,0]);
        for (let i=0;i<6;i++) m.oval(snow,[s*(1.86-i*.14),-.15,-8.62+i*.6],[.36,.18+i*.045,.45]);
    }
    m.block(iron,[0,1.67,-12.94],[6,3.7,.3]);
    m.block('#a14533',[0,3.16,-11],[4.92,1.46,3.8]);
    for (let i=-7;i<=7;i++) {
        const a=i*.202;
        m.block(i===0 ? '#ffe4ae':'#df9060',[1.48*Math.sin(a),2.02+1.15*Math.cos(a),-8.94],[.27,.24,.31],[0,0,-a]);
    }
    m.block(steel,[0,3.88,-10.97],[5.16,.22,4.39]);
    m.block(snow,[0,4.05,-10.97],[5.22,.19,4.45]);
    m.block('#483c42',[0,4.42,-11.6],[4.6,.64,1.72]);
    for(let i=-5;i<=5;i++) m.block('#ffdb85',[i*.39,4.43,-10.73],[.31,.41,.06]);
    m.block(snow,[0,4.85,-11.6],[4.88,.22,2.1]);
    m.add(new T.CylinderGeometry(.28,.39,1.8,12),wood,[1.66,4.9,-12.54]);
    m.add(new T.CylinderGeometry(.36,.36,.19,12),steel,[1.66,5.78,-12.54]);
    return m.mesh();
}

export function locomotive(col: string) {
    const m = new Model();
    m.block(iron,[0,.56,0],[1.56,.36,4.06]);
    for (const end of [-1,1]) {
        m.block('#cc3221',[0,.52,end*2],[1.75,.28,.18]);
        for (const x of [-.55,.55]) m.block(steel,[x,.52,end*2.15],[.32,.22,.21]);
    }
    function boiler(r:number, z:number, d:number, colour:string) {
        m.add(new T.CylinderGeometry(r,r,d,24),colour,[0,1.27,z],undefined,[cross,0,0]);
    }
    boiler(.62,-.51,2.62,col);
    for(const z of [-1.81,-1.06,-.31,.48]) boiler(.65,z,.069,brass);
    boiler(.55,-1.86,.13,steel);
    boiler(.38,-1.94,.04,iron);
    boiler(.14,-1.99,.09,'#fff4bf');
    m.add(new T.CylinderGeometry(.31,.18,.64,16),iron,[0,2.04,-1.44]);
    m.add(new T.CylinderGeometry(.34,.34,.1,16),brass,[0,2.36,-1.44]);
    m.oval(brass,[0,1.87,-.37],[.26,.33,.26],undefined,1);
    m.block(col,[0,1.34,1.26],[1.58,1.42,1.39]);
    for(const s of [-1,1]) {
        m.block('#ffdf97',[s*.36,1.69,1.96],[.51,.49,.06]);
        m.block('#ffdf97',[s*.79,1.69,1.27],[.06,.5,.75]);
        m.block(brass,[s*.77,.79,-.29],[.09,.1,3.37]);
        m.stick(brass,[s*.69,1.29,-1.71],[s*.69,1.29,.62],.04);
        for(const z of [-1.32,-.43,.46,1.35]) {
            m.add(new T.CylinderGeometry(.41,.41,.18,16),steel,[s*.62,.44,z],undefined,[0,0,cross]);
            m.add(new T.CylinderGeometry(.29,.29,.05,12),'#d54430',[s*.73,.44,z],undefined,[0,0,cross]);
        }
    }
    m.block(iron,[0,2.12,1.28],[1.86,.18,1.66]);
    m.block(col,[0,2.23,1.28],[1.72,.1,1.53]);
    return m.mesh();
}
