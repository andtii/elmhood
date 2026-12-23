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
                m.add(new T.TorusGeometry(radius, 0.009, 5, 22), gold, [0, y, 0], undefined, [Math.PI / 2, 0, 0]);
            m.add(new T.TorusGeometry(0.064, 0.017, 6, 18), cream, [0.177, 0.15, 0]);
            for (let j = 0; j < 10; j++) {
                const a = j * tau / 10;
                m.oval(gold, [0.135 * Math.cos(a), 0.114, 0.135 * Math.sin(a)], [0.015, 0.016, 0.015]);
            }
        }, (g, _, n) => {
            const t = n.on(id!);
            if (t >= 0 && !n.calm) g.rotation.y += tau * 3 * (1 - Math.exp(-3 * t));
        });
        const light = k.part((_, glow) => {
            glow.add(new T.TorusGeometry(0.171, 0.013, 4, 22), '#fff882', [0, 0.223, 0], undefined, [Math.PI / 2, 0, 0]);
        });
        cup.add(light);
        k.each(n => { light.visible = n.on(id!) >= 0 || n.on('music') >= 0; });
        k.when(id!, e => {
            k.fx.sparks(k.at(e.x, e.y, 0.19), { colours: [gold, paint], n: 14 });
            k.sound.tone([588, 740, 880][i]!, 0.27, 0.06, 'triangle');
        });
        if (i === 0) return;
        // Two mice peeking over the lip.
        const mouse = k.part(m => {
            const fur = i === 1 ? '#c57542' : '#f5cb91';
            m.oval(fur, [0, -0.106, 0], [0.089, 0.15, 0.08]);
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
        const arm = k.part(m => {
            m.oval(i === 1 ? '#c57542' : '#f5cb91', [0, 0.079, 0], [0.033, 0.096, 0.032]);
            m.oval(cream, [0, 0.152, 0], [0.046, 0.045, 0.04]);
        }, [0.063, -0.035, 0.015]);
        mouse.add(arm);
        k.each(n => {
            const t = n.on('music'), up = n.ease('music', 0.2, 0.32);
            const bounce = n.calm || t < 0 ? 0 : Math.sin(Math.min(1, t / 0.32) * Math.PI);
            mouse.position.y = 0.22 + 0.156 * up + 0.052 * bounce;
            mouse.rotation.x = n.calm ? 0 : (1 - up) * (0.28 + 0.34 * Math.sin(tau * n.t / 1.8 + i * Math.PI));
            mouse.rotation.y = up * (0.5 - Math.atan2(Math.sin(cup.rotation.y), Math.cos(cup.rotation.y)));
            arm.rotation.z = -2.7 + up * (2.12 + (n.calm ? 0 : 0.58 * Math.sin(24 * t + i)));
        });
    });
}

function gateway(k: Kit) {
    const { still: m, at } = k;
    const deck = k.hole.decks![0]!;
    const left = deck.ring[1]!, right = deck.walls![0]!.at(-1)!;
    for (const [x, y] of [left, right]) {
        m.stick(red, at(x, y), at(x, y, 0.82), 0.018);
        for (const h of [0.18, 0.72, 0.82]) m.oval(gold, at(x, y, h), [0.042, 0.04, 0.042]);
    }
    const crown = at(0.56, 3.775, 0.95);
    for (const [x, y] of [left, right]) m.stick(gold, at(x, y, 0.82), crown, 0.034);
    m.oval(cocoa, crown, [0.177, 0.177, 0.127], undefined, 1);
    m.add(new T.TorusGeometry(0.146, 0.021, 6, 24), gold, at(0.56, 3.7, 0.95));
    // At 5.5 m/s the nearest cup sweeps across the shot at 1.2–1.45 s of each gap.
    const gap = k.hole.movers![0]!.period / k.hole.movers!.length;
    for (const go of [false, true]) {
        const colour = go ? '#23ff72' : '#ff2636';
        const lens = k.part((_, glow) => {
            glow.add(new T.CylinderGeometry(0.13, 0.13, 0.048, 24), colour, [0, 0, 0], undefined, [Math.PI / 2, 0, 0]);
            if (go) {
                for (const side of [-1, 1]) glow.block(cocoa, [side * 0.04, 0.038, 0.03], [0.128, 0.047, 0.01], [0, 0, -side * 0.77]);
                glow.block(cocoa, [0, -0.02, 0.03], [0.05, 0.15, 0.01]);
            } else glow.block(cream, [0, 0, 0.03], [0.2, 0.06, 0.01]);
        }, at(0.56, 3.64, 0.95));
        k.each(n => { lens.visible = ((n.t + 0.13) % gap < 1.2) === go; });
    }
    for (const y of [3.25, 3.53, 3.81]) for (const s of [-1, 1])
        m.block(cream, at(1.02 + s * 0.074, y, 0.006), [0.19, 0.006, 0.045], [0, -s * 0.55, 0]);
    k.when('wide', e => {
        k.fx.ring(at(e.x, e.y, 0.012), cream, 0.27);
        k.sound.tone(830, 0.19, 0.046, 'sine');
    });
}

function teapot(p: Kit['still']) {
    p.oval(cream, [0, 0.29, 0], [0.24, 0.21, 0.24], undefined, 1);
    p.add(new T.TorusGeometry(0.105, 0.025, 6, 18), red, [-0.208, 0.305, 0]);
    p.stick(cream, [0.13, 0.28, 0], [0.31, 0.45, 0], 0.052);
}

function lid(p: Kit['still']) {
    p.oval(red, [0, 0.475, 0], [0.15, 0.05, 0.15]);
    p.oval(gold, [0, 0.54, 0], [0.047, 0.05, 0.047]);
}

function service(k: Kit) {
    const { still: m, at } = k;
    const pot = k.part(teapot, at(-1.59, 4.12, -0.23));
    const cap = k.part(lid);
    pot.add(cap);
    k.each(n => {
        const t = n.on('music');
        const hop = n.calm || t < 0 ? 0 : Math.max(0, 1 - ((t - 0.39) / 0.36) ** 2);
        cap.position.y = 0.23 * hop;
        cap.rotation.z = -0.23 * hop;
    });
    pot.scale.setScalar(1.7);
    pot.rotation.y = -0.68;
    // The kettle feeds a brass pipe along the rim. The three jets point across the floor.
    const pipe = arc(-0.6, 2.7, 1.415, 2.35, 3.94, 12);
    const jets = [pipe[0]!, pipe[6]!, pipe[12]!];
    let last = at(-1.59, 4.12, 0.14);
    for (const [x, y] of pipe) {
        const to = at(x, y, 0.135);
        m.stick(gold, last, to, 0.031);
        last = to;
    }
    const wind = k.hole.decks![0]!.zones!.find(z => z.k === 'wind')!;
    const [x0, y0, x1, y1] = wind.box!;
    for (const [x, y] of jets) {
        m.stick(red, at(x, y, 0.135), at(x + 0.085, y, 0.135), 0.04);
        k.glass.oval(cream, at(x + 0.26, y - 0.023, 0.135), [0.19, 0.026, 0.036], [0, -0.1, 0]);
    }
    let next = 0;
    k.each(n => {
        if (n.calm || (n.t < next && next - n.t < 1)) return;
        const { x, y } = n.ball;
        const blowing = x >= x0 && x <= x1 && y >= y0 && y <= y1;
        next = n.t + (blowing ? 0.055 : 0.14);
        for (const [a, b] of jets) k.fx.puff(at(a + 0.1, b, 0.135), {
            n: blowing ? 4 : 2, speed: blowing ? 4 : 2.3, spread: 0.08, way: [wind.ax, 0, -wind.ay], size: 0.07, life: 0.72,
        });
    });
    // Gingham napkins with raspberry thumbprint biscuits and white sugar cubes.
    for (const [x, y] of [[-1.11, 0.66], [1.46, 1.33], [1.39, 6.96]] as const) {
        for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++)
            m.block([cream, '#ef9290', red][Math.abs(i % 2) + Math.abs(j % 2)]!, at(x + i * 0.16, y + j * 0.16, -0.079), [0.16, 0.018, 0.16]);
        m.add(new T.CylinderGeometry(0.48, 0.39, 0.05, 32), cream, at(x, y, -0.045));
        m.add(new T.TorusGeometry(0.453, 0.009, 4, 22), gold, at(x, y, -0.018), undefined, [Math.PI / 2, 0, 0]);
        for (let i = 0; i < 3; i++) {
            const a = i * tau / 3, u = x + 0.214 * Math.cos(a), v = y + 0.214 * Math.sin(a);
            if (i === 1) {
                for (const side of [-1, 0, 1]) m.block('#fffaf1', at(u + side * 0.076, v, side ? 0.051 : 0.192), [0.141, 0.142, 0.14]);
            } else {
                m.add(new T.CylinderGeometry(0.133, 0.157, 0.098, 16), '#e59d43', at(u, v, 0.029));
                m.oval(red, at(u, v, 0.081), [0.079, 0.027, 0.079]);
                for (let j = 0; j < 10; j++) m.oval('#ffc773', at(u + 0.109 * Math.sin(j * tau / 10), v + 0.109 * Math.cos(j * tau / 10), 0.07), [0.05, 0.038, 0.05]);
            }
        }
    }
    for (const x of [-1.89, 1.94]) {
        const y = x < 0 ? 5.2 : 3.65, silver = '#bec9d4';
        m.stick(silver, at(x, y, -0.048), at(x, y + 0.9, -0.043), 0.042);
        m.oval(silver, at(x, y + 1.07, -0.045), [0.139, 0.049, 0.223]);
        m.oval(gold, at(x, y, -0.047), [0.07, 0.042, 0.105]);
    }
}

function carousel(k: Kit) {
    const { at, still: m } = k;
    const hub = at(-0.6, 2.7, 1.65);
    k.post(0, p => {
        p.add(new T.CylinderGeometry(0.21, 0.23, 0.15, 24), red, [0, 0.08, 0]);
        p.add(new T.CylinderGeometry(0.037, 0.056, 1.58, 16), gold, [0, 0.85, 0]);
        teapot(p);
        lid(p);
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
        const width = 0.092 + open * 0.76;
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
    cuts: [{ on: 'music', for: 1.25, eye: [0.45, -0.5, 4.65], at: [-0.46, 3.5, 0.6] }],
    build(k) {
        service(k);
        cups(k);
        gateway(k);
        carousel(k);
    },
});
