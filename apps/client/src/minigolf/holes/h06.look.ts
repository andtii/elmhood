import * as T from 'three';
import { look, type Kit } from '../look.ts';
import { arc } from './shapes.ts';

const red = '#d82241', cream = '#fff1cb', gold = '#ffbd36', cocoa = '#522337', tea = '#943724';
const tau = Math.PI * 2;

function cups(k: Kit) {
    const paints = [red, '#19c9ad', '#ff9234'];
    k.hole.movers!.forEach(({ id, r }, i) => {
        const paint = paints[i]!;
        const cup = k.mover(i, m => {
            m.add(new T.CylinderGeometry(r, 0.13, 0.035, 28), cream, [0, 0.022, 0]);
            m.add(new T.CylinderGeometry(0.167, 0.1, 0.18, 28), paint, [0, 0.128, 0]);
            m.add(new T.CylinderGeometry(0.154, 0.139, 0.037, 28), cream, [0, 0.154, 0]);
            m.add(new T.CylinderGeometry(0.16, 0.16, 0.008, 28), tea, [0, 0.22, 0]);
            for (const [radius, y] of [[r, 0.038], [0.166, 0.22], [0.11, 0.064]] as const)
                m.add(new T.TorusGeometry(radius, 0.009, 6, 28), gold, [0, y, 0], undefined, [Math.PI / 2, 0, 0]);
            m.add(new T.TorusGeometry(0.064, 0.017, 8, 24), cream, [0.177, 0.15, 0]);
            for (let j = 0; j < 10; j++) {
                const a = j * tau / 10;
                m.oval(gold, [0.135 * Math.cos(a), 0.114, 0.135 * Math.sin(a)], [0.015, 0.016, 0.015]);
            }
        }, (g, _, n) => {
            const t = n.on(id!);
            if (t >= 0 && !n.calm) g.rotation.y += tau * 3 * (1 - Math.exp(-3 * t));
        });
        const light = k.part((_, glow) => {
            glow.add(new T.TorusGeometry(0.171, 0.013, 6, 28), '#fff882', [0, 0.223, 0], undefined, [Math.PI / 2, 0, 0]);
        });
        cup.add(light);
        k.each(n => { light.visible = n.on(id!) >= 0 || n.on('music') >= 0; });
        k.when(id!, e => {
            k.fx.sparks(k.at(e.x, e.y, 0.19), { colours: [gold, paint], n: 14 });
            k.sound.tone([588, 740, 880][i]!, 0.27, 0.06, 'triangle');
        });
        if (i === 2) return;
        // Two mice peeking over the lip.
        const mouse = k.part(m => {
            const fur = i ? '#c57542' : '#f5cb91';
            m.oval(fur, [0, 0.06, 0], [0.086, 0.115, 0.077], undefined, 1);
            for (const side of [-1, 1]) {
                m.oval(fur, [side * 0.064, 0.145, 0], [0.049, 0.05, 0.028]);
                m.oval('#ff9093', [side * 0.064, 0.145, 0.016], [0.034, 0.035, 0.018]);
                m.oval(cocoa, [side * 0.033, 0.092, 0.065], [0.011, 0.017, 0.011]);
                m.oval(cream, [side * 0.058, 0.02, 0.062], [0.027, 0.024, 0.026]);
            }
            m.oval(cream, [0, 0.06, 0.069], [0.046, 0.031, 0.03]);
            m.oval(cocoa, [0, 0.07, 0.099], [0.014, 0.011, 0.011]);
        }, [0, 0.22, 0.05]);
        cup.add(mouse);
        k.each(n => { mouse.rotation.x = n.calm ? 0 : 0.28 + 0.34 * Math.sin(tau * n.t / 1.8 + i * Math.PI); });
    });
}

function gateway(k: Kit) {
    const { still: m, at } = k;
    const left = [0.109, 3.907] as const, right = [0.434, 3.644] as const;
    for (const [x, y] of [left, right]) {
        m.stick(red, at(x, y), at(x, y, 0.82), 0.026);
        for (const h of [0.18, 0.72, 0.82]) m.oval(gold, at(x, y, h), [0.042, 0.04, 0.042]);
    }
    const crown = at(0.27, 3.775, 0.95);
    for (const [x, y] of [left, right]) m.stick(gold, at(x, y, 0.82), crown, 0.034);
    m.oval(cocoa, crown, [0.177, 0.177, 0.127], undefined, 2);
    m.add(new T.TorusGeometry(0.146, 0.021, 8, 32), gold, at(0.27, 3.7, 0.95));
    // At 5.5 m/s the nearest cup sweeps across the shot at 1.2–1.45 s of each gap.
    const gap = k.hole.movers![0]!.period / k.hole.movers!.length;
    for (const go of [false, true]) {
        const colour = go ? '#23ff72' : '#ff2636';
        const lens = k.part((_, glow) => glow.oval(colour, [0, 0, 0], [0.13, 0.13, 0.117], undefined, 2), at(0.27, 3.69, 0.95));
        const halo = k.bulbs([at(0.27, 3.54, 0.95)], { colours: [colour], size: 0.56 });
        k.each(n => {
            lens.visible = ((n.t + 0.13) % gap < 1.2) === go;
            halo.bright = lens.visible ? 1 : 0;
        });
    }
    for (const y of [3.25, 3.53, 3.81]) for (const s of [-1, 1])
        m.block(cream, at(1.02 + s * 0.074, y, 0.006), [0.19, 0.006, 0.045], [0, -s * 0.55, 0]);
    k.when('wide', e => {
        k.fx.ring(at(e.x, e.y, 0.012), cream, 0.27);
        k.sound.tone(830, 0.19, 0.046, 'sine');
    });
}

function carousel(k: Kit) {
    const { at, still: m } = k;
    const hub = at(-0.6, 2.7, 1.65);
    k.post(0, p => {
        p.add(new T.CylinderGeometry(0.21, 0.23, 0.15, 24), red, [0, 0.08, 0]);
        p.add(new T.CylinderGeometry(0.037, 0.056, 1.58, 16), gold, [0, 0.85, 0]);
        p.oval(cream, [0, 0.29, 0], [0.24, 0.21, 0.24], undefined, 2);
        p.add(new T.TorusGeometry(0.105, 0.025, 8, 24), red, [-0.208, 0.305, 0]);
        p.stick(cream, [0.13, 0.28, 0], [0.31, 0.45, 0], 0.052);
        p.oval(red, [0, 0.475, 0], [0.15, 0.05, 0.15]);
        p.oval(gold, [0, 0.54, 0], [0.047, 0.05, 0.047]);
    });
    m.oval(gold, hub, [0.08, 0.09, 0.08], undefined, 1);
    const roof = k.part((p, glow) => {
        for (let i = 0; i < 16; i++) {
            const a = i * tau / 16, paint = i % 2 ? red : cream;
            p.add(new T.CylinderGeometry(0.03, 0.88, 0.39, 3, 1, true, a, tau / 16), paint, [0, -0.195, 0]);
            const x = 0.88 * Math.sin(a), z = 0.88 * Math.cos(a);
            p.stick(gold, [0, 0, 0], [x, -0.39, z], 0.012);
            glow.oval('#fff990', [x, -0.4, z], [0.031, 0.031, 0.031]);
            p.oval(paint, [0.86 * Math.sin(a + tau / 32), -0.39, 0.86 * Math.cos(a + tau / 32)], [0.18, 0.085, 0.036], [0, a + tau / 32, 0]);
        }
    }, hub);
    const fade = k.fade(roof);
    const lamps = k.bulbs(k.row(arc(-0.6, 2.7, 1.4, 1.04, tau - 1.25, 30), 0.13, 0.13),
        { colours: [gold, cream, '#ff546e'], how: 'run', size: 0.16, period: 1.6 });
    const pool = k.pool(-0.6, 2.7, 1.32, gold);
    let last = -1;
    k.each(n => {
        const open = n.ease('music', 0.42, 0.55);
        const width = 0.092 + open * 0.908;
        roof.scale.set(width, 1.8 - open * 0.8, width);
        roof.rotation.y = n.calm ? 0 : open * Math.PI;
        fade(Math.hypot(n.ball.x + 0.6, n.ball.y - 2.7) < width + 0.18 ? 0.16 : 1);
        lamps.bright = 0.33 + open * 1.1;
        lamps.how = open > 0.1 && !n.calm ? 'blink' : 'run';
        pool.material.opacity = 0.43 * open;
        const lap = Math.floor(n.t / k.hole.movers![0]!.period);
        if (!n.calm && lap !== last) k.fx.puff(at(-0.28, 2.7, 0.46), { n: 9, way: [0.7, 1, 0], size: 0.095, speed: 0.4, life: 0.85 });
        last = lap;
    });
    k.when('music', e => {
        k.fx.flash(at(-0.6, 2.7, 1), gold, 3.5, 0.65);
        k.fx.sparks(at(e.x, e.y, 0.51), { n: 28, colours: [cream, gold, '#ff6680'], speed: 1.5, life: 0.65 });
        for (const [beat, f] of [[0, 330], [1, 494], [2, 554], [4, 415], [5, 370], [6, 494], [7, 659], [9, 554], [10, 494], [12, 330]] as const) {
            k.sound.tone(f, 0.22, 0.048, 'triangle', beat * 0.13);
            k.sound.tone(f / 2, 0.27, 0.033, 'sine', beat * 0.13);
        }
    });
}

export default look({
    colours: { felt: '#217e80', wall: '#bc263e', top: gold, flag: red, sign: '#861934', accent: '#a8e1c8', sky: '#713958' },
    slow: [{ on: 'music', for: 0.58, rate: 0.43 }],
    cuts: [{ on: 'music', for: 1.4, eye: [2.4, 2.3, 2.6], at: [0, 4, 0.25] }],
    build(k) {
        cups(k);
        gateway(k);
        carousel(k);
    },
});
