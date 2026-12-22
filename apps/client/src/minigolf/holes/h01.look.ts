import * as T from 'three';
import { look, type Kit } from '../look.ts';
import { clockOn, into, ready } from '../sim.ts';

const ink = '#16344a', red = '#ee3424', gold = '#ffb215', cream = '#fff2ce', oak = '#ae5834', iron = '#355065';

function platform(k: Kit) {
    const { still: m, glow, at } = k;
    m.block('#794136', at(1.02, 4, 0.045), [1.81, 0.29, 1.52]);
    for (let i = 0; i < 12; i++)
        m.block(i % 2 ? '#f0b879' : '#f6c486', at(1.02, 3.32 + i * 0.124, 0.2), [1.83, 0.03, 0.12]);
    m.block(cream, at(1.02, 3.24, 0.18), [1.84, 0.078, 0.046]);
    for (let i = 0; i < 9; i++) m.block(gold, at(0.21 + i * 0.2, 3.31, 0.218), [0.151, 0.006, 0.037]);

    // Painted timber station, with a clock under the eaves.
    m.block('#bb2e21', at(1.02, 4.26, 0.51), [1.38, 0.6, 0.73]);
    for (let i = 0; i < 23; i++) m.block('#d83a26', at(0.36 + i * 0.06, 3.89, 0.51), [0.014, 0.58, 0.02]);
    for (const x of [0.35, 1.69]) for (const y of [3.91, 4.61]) m.block(cream, at(x, y, 0.51), [0.07, 0.6, 0.078]);
    for (const x of [0.615, 1.425]) {
        m.block(cream, at(x, 3.87, 0.53), [0.294, 0.31, 0.043]);
        for (const i of [-1, 1]) for (const j of [-1, 1])
            glow.block('#ffcd75', at(x + i * 0.064, 3.845, 0.53 + j * 0.068), [0.112, 0.121, 0.018]);
        m.block(cream, at(x, 3.836, 0.37), [0.32, 0.03, 0.083]);
    }
    m.block(cream, at(1.02, 3.875, 0.43), [0.286, 0.43, 0.046]);
    m.block(ink, at(1.02, 3.848, 0.42), [0.239, 0.41, 0.039]);
    glow.block('#ffd478', at(1.02, 3.827, 0.525), [0.18, 0.145, 0.008]);
    m.oval(gold, at(1.1, 3.812, 0.388), [0.016, 0.016, 0.016]);
    for (const s of [-1, 1]) {
        m.block(ink, at(1.02, 4.26 + s * 0.24, 0.905), [1.57, 0.077, 0.57], [-s * 0.48, 0, 0]);
        m.block(cream, at(1.02, 4.26 + s * 0.49, 0.76), [1.59, 0.055, 0.053]);
        m.add(new T.CylinderGeometry(0.169, 0.169, 3), '#b1281f', at(1.02 + 0.66 * s, 4.26, 0.812), [1.52, 0.04, 2.6], [0, 0, Math.PI / 2]);
    }
    m.block(ink, at(1.02, 4.26, 0.836), [1.35, 0.1, 0.53]);
    m.block('#864030', at(1.49, 4.42, 1), [0.13, 0.38, 0.135]);
    m.block(cream, at(1.49, 4.42, 1.19), [0.16, 0.044, 0.16]);
    m.block(ink, at(1.02, 3.77, 0.792), [0.8, 0.19, 0.06]);
    k.sign(1.02, 3.735, 0.702, 0.78, 0.18, 'Älmhult');
    m.stick(ink, at(0.37, 3.69, 0.21), at(0.37, 3.69, 0.97), 0.027);
    for (const [y, r, c] of [[3.7, 0.147, ink], [3.65, 0.122, cream]] as const)
        m.add(new T.CylinderGeometry(r, r, 0.054, 24), c, at(0.37, y, 0.88), undefined, [Math.PI / 2, 0, 0]);
    m.stick(ink, at(0.37, 3.616, 0.88), at(0.37, 3.616, 0.98), 0.011);
    m.stick(red, at(0.37, 3.61, 0.88), at(0.316, 3.61, 0.91), 0.011);

    // Seat and lantern.
    for (const x of [1.28, 1.61]) m.block(iron, at(x, 3.6, 0.31), [0.032, 0.19, 0.13]);
    m.block(oak, at(1.445, 3.6, 0.401), [0.47, 0.036, 0.19]);
    m.block(oak, at(1.445, 3.694, 0.471), [0.47, 0.16, 0.032]);
    m.stick(ink, at(1.82, 3.43, 0.21), at(1.82, 3.43, 0.92), 0.025);
    glow.block('#ffe49e', at(1.82, 3.43, 0.97), [0.137, 0.185, 0.137]);
    m.add(new T.ConeGeometry(0.15, 0.12, 4), ink, at(1.82, 3.43, 1.12));
    k.bulbs([at(1.82, 3.43, 0.98)], { size: 0.36 });

    // The stationmaster signals with a green paddle.
    for (const x of [0.49, 0.58]) m.block(ink, at(x, 3.42, 0.29), [0.065, 0.16, 0.07]);
    m.block('#2460ab', at(0.535, 3.42, 0.438), [0.183, 0.181, 0.12]);
    for (const h of [0.42, 0.47]) m.oval(gold, at(0.535, 3.355, h), [0.014, 0.014, 0.01]);
    m.oval('#ffb575', at(0.535, 3.42, 0.605), [0.115, 0.112, 0.109], undefined, 1);
    for (const x of [0.49, 0.564]) m.oval(ink, at(x, 3.321, 0.614), [0.011, 0.017, 0.012]);
    m.oval('#914227', at(0.529, 3.317, 0.566), [0.048, 0.014, 0.015]);
    m.add(new T.CylinderGeometry(0.13, 0.105, 0.075, 16), ink, at(0.535, 3.42, 0.711));
    m.block(gold, at(0.535, 3.321, 0.679), [0.185, 0.016, 0.112]);
    m.stick('#2460ab', at(0.604, 3.42, 0.49), at(0.672, 3.39, 0.36), 0.04);
    const arm = k.part((a) => {
        a.stick('#2460ab', [0, 0, 0], [-0.154, 0, 0], 0.036);
        a.stick(cream, [-0.15, 0, 0], [-0.29, 0, 0], 0.014);
        a.oval(cream, [-0.29, 0, 0], [0.08, 0.08, 0.025]);
        a.oval('#00bb63', [-0.29, 0, 0.011], [0.063, 0.063, 0.025]);
    }, at(0.45, 3.385, 0.474));
    k.each(n => { arm.rotation.z = 0.68 - 1.76 * Math.max(n.ease('clear', 0.18), n.ease('express', 0.16)); });
}

function crossing(k: Kit) {
    const { still: m, at } = k;
    const y = k.hole.movers![2]!.p0[1];
    // Inlaid boards and steel running surfaces.
    for (let i = 0; i < 13; i++) m.block(i % 2 ? '#c59059' : '#dda96d', at(-1.435 + i * 0.115, y, -0.008), [0.111, 0.023, 0.49]);
    for (const s of [-1, 1]) m.block(iron, at(-0.74, y + s * 0.07, 0.005), [1.46, 0.006, 0.024]);

    for (const i of [0, 1]) {
        const gate = k.hole.movers![i]!, x = gate.p0[0] - gate.len - gate.r, y = gate.p0[1];
        m.block(ink, at(x - 0.047, y, 0.108), [0.114, 0.391, 0.12]);
        m.block(gold, at(x - 0.047, y, 0.246), [0.123, 0.094, 0.13]);
        k.mover(i, (a) => {
            const w = 2 * (gate.len + gate.r) / 17;
            for (let j = 0; j < 17; j++) a.block(j % 2 ? cream : red, [(j + 0.5) * w, 0, 0], [w, 0.057, gate.r * 2]);
        }, (g, down) => {
            g.position.set(x, 0.055, -y);
            g.rotation.z = (1 - down) * 1.52;
        });
    }
    const bar = k.hole.movers![0]!;
    const lights = [-1.665, -1.525].map(x => {
        m.oval(ink, at(x, 2.4, 0.488), [0.091, 0.09, 0.06]);
        m.oval('#a9151c', at(x, 2.35, 0.488), [0.06, 0.061, 0.028]);
        return at(x, 2.316, 0.488);
    });
    m.stick(iron, at(-1.595, 2.4, -0.1), at(-1.595, 2.4, 0.77), 0.026);
    for (const side of [-1, 1]) m.block(cream, at(-1.595, 2.36, 0.686), [0.41, 0.058, 0.03], [0, 0, side * 0.49]);
    const warning = k.bulbs(lights, { colours: ['#ff2613'], period: 0.44, size: 0.25 });
    k.each(n => { warning.how = into(bar, n.t + 0.42) <= bar.on! + 0.5 ? 'blink' : 'off'; });
    k.when('mover', e => { if (e.i < 2) k.sound.bell(); });
}

// The locomotive runs a coupling length ahead of the basket, even on bends.
function railway(k: Kit) {
    const ride = ready(k.hole).rides[0]!, r = ride.r, points = r.ways[0]!;
    const steel = { gauge: 0.14, top: -0.085, colour: '#65778b', colour2: oak };
    const out = k.track(points, steel);
    const home = k.track([
        points[points.length - 1]!, [1.85, 6.8, 0.28], [2.22, 6.45, 0.24],
        [2.25, 5.76, 0.21], [2.22, 3.64, 0.19], [2.08, 3.12, 0.19],
        [1.68, 2.9, 0.17], points[0]!,
    ], steel);
    const backAt = r.leaves!.period - r.clock!.on;
    const length = ride.ways[0]!.len;
    const line = (s: number) => s <= 1 ? out(s) : home((s - 1) * length / 5.65);
    const engine = k.mover(3, (m, glow) => {
        m.block(red, [0, -0.023, 0], [0.366, 0.094, 0.192]);
        m.add(new T.CylinderGeometry(0.081, 0.081, 0.26, 16), '#166598', [0.054, 0.102, 0], undefined, [0, 0, Math.PI / 2]);
        m.block(red, [-0.111, 0.12, 0], [0.135, 0.201, 0.195]);
        for (const side of [-1, 1]) {
            glow.block('#ffde82', [-0.113, 0.157, 0.099 * side], [0.089, 0.082, 0.007]);
            m.block(gold, [0, 0.016, 0.104 * side], [0.365, 0.015, 0.011]);
        }
        m.block(ink, [-0.112, 0.232, 0], [0.19, 0.034, 0.235]);
        m.add(new T.CylinderGeometry(0.047, 0.027, 0.106, 12), ink, [0.109, 0.208, 0]);
        m.add(new T.CylinderGeometry(0.052, 0.052, 0.02, 12), gold, [0.109, 0.263, 0]);
        glow.oval('#fff299', [0.192, 0.107, 0], [0.024, 0.05, 0.05]);
        m.block(ink, [-0.198, -0.032, 0], [0.117, 0.05, 0.14]);
    }, () => {});
    // At rest the same engine is the fourth mover; both use this one model.
    const truck = k.mover(2, m => {
        m.block(ink, [0, -0.035, 0.024], [0.349, 0.045, 0.135]);
    }, () => {});
    const basket = k.part(m => {
        m.block(gold, [0, -0.01, 0], [0.352, 0.02, 0.286]);
        for (const side of [-1, 1]) {
            m.block('#f07917', [side * 0.165, 0.058, 0], [0.026, 0.123, 0.286]);
            m.block(cream, [side * 0.165, 0.124, 0], [0.034, 0.016, 0.298]);
        }
        m.block(red, [0, 0.044, 0.135], [0.335, 0.096, 0.018]);
        m.block(cream, [0, 0.094, 0.135], [0.345, 0.013, 0.025]);
    });
    for (const vehicle of [engine, truck]) {
        const wheels = k.part(m => {
            for (const x of [-0.128, 0.128]) for (const side of [-1, 1]) {
                m.add(new T.CylinderGeometry(0.046, 0.046, 0.046, 12), ink, [x, -0.039, side * 0.08], undefined, [Math.PI / 2, 0, 0]);
                m.oval(red, [x, -0.039, side * 0.104], [0.032, 0.032, 0.009]);
                m.oval(gold, [x, -0.039, side * 0.112], [0.015, 0.015, 0.006]);
            }
        });
        vehicle.add(wheels);
    }
    truck.add(basket);
    function pose(g: T.Group, q: ReturnType<typeof line>) {
        g.position.set(...q.at);
        g.rotation.set(0, Math.atan2(-q.way[2], q.way[0]), Math.asin(q.way[1]), 'YXZ');
    }
    k.each(n => {
        const t = into(r.leaves!, n.t), s = k.carried(r.id, t);
        const returning = s === 1;
        const u = returning ? Math.min(1, Math.max(0, 1 - (backAt - t) / 1.8)) : 0;
        const here = returning ? home(u) : out(s);
        pose(truck, here);
        const ahead = 0.39;
        pose(engine, returning && (1 - u) * 5.65 < ahead
            ? out((ahead - (1 - u) * 5.65) / length)
            : line((returning ? 1 + u * 5.65 / length : s) + ahead / length));
        basket.rotation.x = -0.62 * Math.max(0, (u - 0.9) * 10, 1 - s * 30) + 1.03 * Math.max(0, Math.min(1, (s - 0.954) * 22, 1 - u * 6));
    });
    k.when(r.id, () => k.sound.bell());
}

export default look({
    colours: { felt: '#269775', wall: '#174668', top: '#ffcb56', flag: '#ef3734', sign: '#123555', accent: '#e32e24' },
    rides: { express: { as: 'none' } },
    cuts: [
        { on: 'express', eye: [0.6, -1.1, 1.06], follow: true, for: 6 },
        { on: 'express:end', eye: [-0.77, -0.93, 0.84], follow: true, for: 0.8 },
    ],
    slow: [{ on: 'express:end', for: 0.42, rate: 0.45 }],
    build(k) {
        platform(k);
        crossing(k);
        railway(k);
    },
});
