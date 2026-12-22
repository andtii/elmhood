import { CylinderGeometry, TorusGeometry } from 'three';
import { Model } from '../world/model.ts';
import { pedals, spokedWheel } from '../world/cycle.ts';
import { joined } from '../world/painted.ts';
import { PRINTS } from './finishes.ts';
import { DECK } from './model.ts';

export const BARS = {
    kick: { y: .86, z: -.34, width: .21, stand: .04, axle: .31, radius: .06 },
    bmx: { y: 1, z: -.45, width: .265, stand: .02, axle: .47, radius: .25 },
};

export function frame(kind: keyof typeof BARS, design: number) {
    const { paint, ink, light } = PRINTS[design], steel = '#bdc6cc', rubber = '#232532';
    const m = new Model(), fork = new Model(), bmx = kind === 'bmx';
    const { axle, radius, y, z, width } = BARS[kind];
    const hub = (p: Model, at: number, colour: string, r: number, w: number) =>
        p.add(new CylinderGeometry(r, r, w, 12), colour, [0, radius, at], undefined, [0, 0, Math.PI / 2]);
    for (const sign of [-1, 1]) {
        const grip = sign * width;
        fork.stick(ink, [grip - .064, y, z], [grip + .064, y, z], .024);
        fork.stick(light, [grip + sign * .055, y, z], [grip + sign * .065, y, z], .025);
        const x = sign * (bmx ? .048 : .023);
        fork.stick(paint, [x, radius, -axle], [x, bmx ? .59 : .145, bmx ? -.37 : z], bmx ? .017 : .011);
        m.stick(ink, [x, radius, axle], [x, bmx ? .3 : .074, bmx ? .02 : .215], .014);
    }
    hub(m, axle, steel, .018, bmx ? .28 : .13);
    hub(fork, -axle, steel, .018, bmx ? .28 : .13);
    if (bmx) {
        for (const s of [-1, 1]) {
            m.stick(paint, [s * .048, radius, axle], [0, .61, .19], .013);
            fork.stick(steel, [s * .04, .78, z], [s * .155, y, z], .015);
            m.stick(ink, [.074, .30 + s * .06, .02], [.074, radius + s * .023, axle], .005);
        }
        m.stick(paint, [0, .30, .02], [0, .69, .21], .021);
        m.stick(paint, [0, .30, .02], [0, .63, -.375], .027);
        m.stick(paint, [0, .60, .17], [0, .695, -.352], .022);
        m.stick(light, [0, .51, -.232], [0, .57, -.303], .028);
        m.stick(ink, [0, .60, -.38], [0, .76, -.335], .033);
        m.add(new TorusGeometry(.059, .01, 5, 20), steel, [.074, .30, .02], undefined, [0, Math.PI / 2, 0]);
        m.oval(ink, [0, .704, .22], [.087, .035, .14], undefined, 1);
        m.oval(light, [0, .70, .29], [.081, .027, .08]);
        fork.block(ink, [0, .773, -.394], [.085, .045, .16]);
        fork.stick(steel, [-.045, .78, z], [.045, .78, z], .015);
        fork.stick(steel, [-.119, .93, z], [.119, .93, z], .011);
        for (const s of [-1, 1]) fork.stick(steel, [s * .15, y, z], [s * .25, y, z], .015);
    } else {
        const top = DECK.kick;
        m.block(paint, [0, top - .015, 0], [.127, .03, .48]);
        m.block(rubber, [0, top, 0], [.115, .004, .46]);
        for (const at of [.11, .13, .15]) m.block(light, [0, top + .003, at], [.114, .002, .008]);
        m.stick(paint, [0, top, -.20], [0, .21, z], .025);
        m.stick(ink, [0, .139, z], [0, .26, z], .031);
        m.add(new TorusGeometry(.076, .012, 5, 14, Math.PI), ink, [0, radius, axle], undefined, [0, Math.PI / 2, 0]);
        fork.stick(steel, [0, .12, z], [0, y, z], .019);
        fork.stick(paint, [0, .27, z], [0, .57, z], .021);
        fork.stick(light, [0, .27, z], [0, .31, z], .023);
        fork.stick(steel, [-width, y, z], [width, y, z], .016);
    }
    const deck = joined(m.parts), steering = joined(fork.parts);
    const wheel = new Model();
    hub(wheel, 0, paint, .06, .025);
    hub(wheel, 0, light, .041, .028);
    hub(wheel, 0, ink, .021, .03);
    wheel.block(ink, [0, .09, 0], [.03, .014, .009]);
    const pair = bmx ? spokedWheel(radius, .033, rubber, light, 8) : joined(wheel.parts).translate(0, -radius, 0);
    const crank = bmx ? pedals(.12, ink) : null;
    const parked = joined([deck.clone(), steering.clone(), pair.clone().translate(0, radius, axle), pair.clone().translate(0, radius, -axle),
        ...(crank ? [crank.clone().translate(0, DECK.bmx, .02)] : [])]);
    steering.translate(0, 0, -z);
    return { deck, pair, axle, radius, parked, steering, crank };
}
