// Wheel around X, and opposed pedals around the crank centre.
import { BoxGeometry, CylinderGeometry, TorusGeometry, Vector3 } from 'three';
import { joined, painted, rod } from './painted.ts';

const steel = '#9aa0a6', dark = '#26304A';
export function spokedWheel(radius: number, tyre: number, rubber = dark, rim?: string, spokes = 4) {
    const r = radius - tyre;
    const parts = [
        painted(new TorusGeometry(r, tyre, 6, 22).rotateY(Math.PI / 2), rubber),
        painted(new CylinderGeometry(.03, .03, .1, 8).rotateZ(Math.PI / 2), steel),
    ];
    if (rim) parts.push(painted(new TorusGeometry(r - tyre, .012, 4, 22).rotateY(Math.PI / 2), rim));
    for (let i = 0; i < spokes; i++) {
        const a = i / spokes * Math.PI;
        const end = new Vector3(0, Math.cos(a), Math.sin(a)).multiplyScalar(r - tyre * .4);
        parts.push(painted(rod(end, end.clone().negate(), .004), steel));
    }
    return joined(parts);
}

export function pedals(length: number, tread = dark) {
    return joined([1, -1].flatMap(s => [
        painted(rod(new Vector3(s * .06, 0, 0), new Vector3(s * .06, s * length, 0), .012), steel),
        painted(new BoxGeometry(.1, .02, .08).translate(s * .12, s * length, 0), tread),
    ]));
}
