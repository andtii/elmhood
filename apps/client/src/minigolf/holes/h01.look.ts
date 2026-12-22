import * as T from 'three';
import { look, type Kit } from '../look.ts';
import { into, ready } from '../sim.ts';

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
        m.add(new T.CylinderGeometry(0.122, 0.122, 3).rotateY(-Math.PI / 2).rotateZ(-Math.PI / 2), '#b1281f', at(1.02 + 0.66 * s, 4.26, 0.854), [0.04, 1, 3.13]);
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
    const railY = k.hole.movers![2]!.p0[1];
    // Inlaid boards and steel running surfaces.
    for (let i = 0; i < 13; i++) m.block(i % 2 ? '#c59059' : '#dda96d', at(-1.435 + i * 0.115, railY, -0.008), [0.111, 0.023, 0.49]);
    for (const s of [-1, 1]) m.block(iron, at(-0.74, railY + s * 0.07, 0.005), [1.46, 0.006, 0.024]);

    // Short planks between the crossing and the loading ramp, flush with the rising felt.
    for (let i = 0; i < 8; i++) {
        const x = 0.06 + i * 0.113;
        for (const side of [-1, 1]) {
            const y = railY + 0.079 * side;
            const rise = k.floor(x + 0.056, y) - k.floor(x - 0.056, y);
            const slope = k.floor(x, y + 0.079) - k.floor(x, y - 0.079);
            const pitch = Math.atan(slope / 0.158), roll = Math.atan(rise / 0.112);
            m.block(i % 2 ? '#c59059' : '#dda96d', at(x, y, k.floor(x, y) - 0.006), [0.109, 0.022, 0.156], [pitch, 0, roll]);
            m.block(iron, at(x, y, k.floor(x, y) + 0.007), [0.117, 0.006, 0.022], [pitch, 0, roll]);
        }
    }

    // A little platform sign outside the sloping right edge. Its posts stand on the table.
    const boardX = 1.15, boardY = 1.82, turn = -0.4;
    for (const side of [-1, 1]) {
        const x = boardX + side * 0.17 * Math.cos(turn), y = boardY + side * 0.17 * Math.sin(turn);
        m.block(oak, at(x, y, 0.141), [0.049, 0.474, 0.049], [0, turn, 0]);
        m.block(ink, at(x, y, -0.031), [0.094, 0.13, 0.094]);
    }
    m.block(ink, at(boardX, boardY, 0.348), [0.562, 0.246, 0.051], [0, turn, 0]);
    k.sign(boardX + 0.03 * Math.sin(turn), boardY - 0.03 * Math.cos(turn), 0.242, 0.527, 0.212, 'Tåg', { bg: gold, fg: ink, turn });

    // Matching arrows: follow the lane or turn right up the little ramp.
    for (const aim of [0, k.hole.ways!.daring[0]!.aim]) for (const d of [1.48, 1.73, 1.98]) {
        for (const side of [-1, 1]) {
            const x = k.hole.tee[0] + d * Math.sin(aim) + 0.059 * side * Math.cos(aim);
            const y = k.hole.tee[1] + d * Math.cos(aim) - 0.059 * side * Math.sin(aim);
            m.block(aim ? gold : cream, at(x, y, 0.004), [0.155, 0.005, 0.043], [0, -aim - side * 0.6, 0]);
        }
    }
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
    // Give the lamps two blinks before even the first movement of an arm.
    const lead = 1.12;
    k.each(n => { warning.how = into(bar, n.t + lead) <= bar.on! + lead + 0.18 ? 'blink' : 'off'; });
    k.when('mover', e => { if (e.i < 2) k.sound.bell(); });
}

// The engine at the platform and the train on the crossing have separate
// collision times. Both parts stay in sight as they follow the rails.
const keepTrainVisible = (g: T.Group) => { g.visible = true; };

// The locomotive runs a coupling length ahead of the basket, even on bends.
function railway(k: Kit) {
    const ride = ready(k.hole).rides[0]!, r = ride.r, points = r.ways[0]!;
    const steel = { gauge: 0.14, top: -0.085, colour: '#65778b', colour2: oak };
    const out = k.track(points, steel);
    const home = k.track([
        points[points.length - 1]!, [1.85, 6.8, 0.28], [2.22, 6.45, 0.24],
        [2.25, 5.76, 0.21], [2.22, 3.64, 0.19], [2.08, 3.12, 0.19],
        // The returning rail clears the outer cushion before it meets the ramp.
        [1.56, 2.9, 0.244], [1.03, 2.9, 0.335], [0.912, 2.9, 0.318], [0.765, 2.9, 0.204], points[0]!,
    ], steel);
    const lights = viaduct(k, out, home);
    const backAt = r.leaves!.period - r.clock!.on;
    const length = ride.ways[0]!.len;
    const backLength = 5.65; // approximate metres on the empty return, for the coupling only
    const line = (s: number) => s <= 1 ? out(s) : home((s - 1) * length / backLength);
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
    }, keepTrainVisible);
    const truck = k.mover(2, m => {
        m.block(ink, [0, -0.044, 0], [0.349, 0.029, 0.102]);
    }, keepTrainVisible);
    const basket = k.part((m, glow) => {
        m.block(gold, [0, -0.01, 0], [0.352, 0.02, 0.286]);
        for (const side of [-1, 1]) {
            m.block('#f07917', [side * 0.154, 0.058, 0], [0.048, 0.123, 0.286]);
            m.block(cream, [side * 0.154, 0.124, 0], [0.054, 0.016, 0.298]);
            glow.block('#ffedac', [side * 0.129, 0.084, 0], [0.006, 0.021, 0.236]);
        }
        m.block(red, [0, 0.044, 0.135], [0.335, 0.096, 0.018]);
        m.block(cream, [0, 0.094, 0.135], [0.345, 0.013, 0.025]);
    });
    for (const vehicle of [engine, truck]) {
        const wheels = k.part(m => {
            for (const x of [-0.15, 0.15]) for (const side of [-1, 1]) {
                m.add(new T.CylinderGeometry(0.029, 0.029, 0.042, 12), ink, [x, -0.056, side * 0.08], undefined, [Math.PI / 2, 0, 0]);
                m.oval(red, [x, -0.056, side * 0.104], [0.026, 0.026, 0.009]);
                m.oval(gold, [x, -0.056, side * 0.112], [0.015, 0.015, 0.006]);
            }
        });
        vehicle.add(wheels);
    }
    truck.add(basket);
    function pose(g: T.Group, q: ReturnType<typeof line>) {
        g.position.set(...q.at);
        g.rotation.set(0, Math.atan2(-q.way[2], q.way[0]), Math.asin(q.way[1]), 'YXZ');
    }
    let previous = -1, puff = -1;
    const chimney = new T.Vector3();
    k.each(n => {
        const t = into(r.leaves!, n.t), s = k.carried(r.id, t);
        const returning = s === 1;
        const u = returning ? Math.min(1, Math.max(0, 1 - (backAt - t) / 1.8)) : 0;
        const here = returning ? home(u) : out(s);
        pose(truck, here);
        const ahead = points[0]![0] - k.hole.movers![3]!.p0[0];
        pose(engine, returning && (1 - u) * backLength < ahead
            ? out((ahead - (1 - u) * backLength) / length)
            : line((returning ? 1 + u * backLength / length : s) + ahead / length));
        const loading = Math.max(0, (u - 0.9) * 10, 1 - s * 30);
        const tip = Math.max(0, Math.min(1, (s - 0.957) * 24, 1 - u * 6));
        basket.rotation.x = -0.55 * loading + 1.08 * tip;
        basket.position.y = -0.004 + 0.012 * loading;
        lights(u > 0 ? 0 : s);
        const aboard = n.since >= 0 && n.on(r.id) >= 0 && n.on('express:end') < 0;
        // Keep the passenger lit in the shadow of the tunnel and on the bank.
        if (aboard) k.fx.flash(here.at, '#ffe4b2', 0.045, 1);
        if (aboard && previous > t) {
            k.sound.hiss(0.7, 0.18, 2200, 1);
            for (const f of [440, 554, 660]) {
                k.sound.tone(f, 0.23, 0.063, 'triangle', 0, 1.07);
                k.sound.tone(f, 0.65, 0.074, 'triangle', 0.28, 1.12);
            }
            k.fx.sparks(here.at, { n: 9, colours: ['#ffb030', '#ffe4a0'], speed: 0.78, life: 0.29 });
        }
        if (aboard && previous < 0.5 && t >= 0.5 && t < 1) k.sound.crossing();
        previous = t;
        const beat = Math.floor(t * (u === 1 ? 2 : 7));
        if (beat !== puff && !n.calm) {
            chimney.set(0.109, 0.284, 0).applyQuaternion(engine.quaternion).add(engine.position);
            k.fx.puff(chimney.toArray(), { n: 3, colours: ['#738098', '#869797'], size: 0.141, speed: 0.7, life: 0.63, way: [0, 1, 0] });
            if (aboard && s > 0 && s < 1) k.sound.hiss(0.105, 0.06, 1100, 1.3);
        }
        puff = beat;
    });
    k.when(r.id, e => {
        k.sound.bell();
        k.fx.ring(k.at(e.x, e.y, e.z + 0.02), '#ffe466', 0.3);
    });
    k.when('express:end', e => {
        const at = k.at(e.x, e.y, e.z);
        k.fx.sparks(at, { colours: ['#ffe970', '#ff9123'], n: 17, speed: 1.3 });
        k.fx.flash(at, '#ffcd52', 0.6);
        for (const delay of [0, 0.08, 0.135]) {
            k.sound.hiss(0.08, 0.16, 3200, 3, delay);
            k.sound.tone(760 - 1500 * delay, 0.15, 0.135, 'triangle', delay);
        }
    });
}

export default look({
    colours: { felt: '#269775', wall: '#174668', top: '#ffcb56', flag: '#ef3734', sign: '#123555', accent: '#e32e24' },
    rides: { express: { as: 'none' } },
    cuts: [
        { on: 'express', eye: [1.13, -0.78, 1.2], follow: true, for: 6 },
        { on: 'express:end', eye: [0.8, -0.78, 1.12], follow: true, for: 0.8 },
    ],
    slow: [{ on: 'express:end', for: 0.42, rate: 0.45 }],
    build(k) {
        platform(k);
        crossing(k);
        railway(k);
    },
});

type Track = ReturnType<Kit['track']>;

// A trestle on the return, high brick piers and a bow of gold under the main span.
// The main span runs right over the felt, with no foot in the lane.
function viaduct(k: Kit, out: Track, home: Track) {
    const m = k.still;
    function bed(track: Track, a: number, b: number, count: number) {
        for (let i = 0; i < count; i++) {
            const u = track(a + (b - a) * i / count).at, v = track(a + (b - a) * (i + 1) / count).at;
            const dx = v[0] - u[0], dy = v[1] - u[1], dz = v[2] - u[2];
            const d = Math.hypot(dx, dy, dz);
            m.block('#934329', [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2 - 0.146, (u[2] + v[2]) / 2],
                [d + 0.034, 0.092, 0.248], [0, Math.atan2(-dz, dx), Math.asin(dy / d)]);
        }
    }
    bed(out, 0.248, 1, 62);
    bed(home, 0, 0.964, 53);
    function pier(track: Track, s: number) {
        const [x, h, z] = track(s).at;
        m.block('#b34c31', [x, h / 2 - 0.11, z], [0.178, h - 0.02, 0.178]);
        m.block(ink, [x, -0.035, z], [0.216, 0.13, 0.216]);
        m.block('#ffcd8e', [x, h - 0.173, z], [0.212, 0.042, 0.212]);
    }
    const piers = [0.298, 0.412, 0.524, 0.887, 0.98];
    for (const p of piers) pier(out, p);
    for (let i = 0; i <= 8; i++) pier(home, 0.078 + 0.1 * i);
    for (let i = 1; i < piers.length; i++) {
        const a = piers[i - 1]!, b = piers[i]!, n = i === 3 ? 26 : 10;
        let last: [number, number, number] | null = null;
        for (let j = 0; j <= n; j++) {
            const v = j / n, q = out(a + (b - a) * v).at;
            const base = q[1] - 0.175;
            q[1] = 0.074 + (base - 0.074) * (1 - (2 * v - 1) ** 2);
            if (last) m.stick(j % 2 ? '#ee9448' : '#f8cb84', last, q, 0.063);
            if (j % 2 === 1) m.stick(oak, q, [q[0], base + 0.05, q[2]], 0.032);
            last = q;
        }
    }

    // Open tunnel: a row of ribs with glass between, open on the camera side.
    for (let i = 0; i < 4; i++) {
        const [x, h, z] = out(0.365 + 0.032 * i).at;
        m.block(iron, [x - 0.197, h + 0.039, z], [0.058, 0.374, 0.046]);
        m.block(iron, [x - 0.081, h - 0.146, z], [0.29, 0.063, 0.049]);
        m.add(new T.TorusGeometry(0.2, 0.022, 5, 14, Math.PI), i % 2 ? gold : cream, [x, h + 0.222, z]);
        if (i < 3) {
            const [nx, nh, nz] = out(0.397 + 0.032 * i).at;
            m.stick(iron, [x - 0.197, h + 0.2, z], [nx - 0.197, nh + 0.2, nz], 0.024);
            k.glass.block('#7ecdda', [(x + nx) / 2 - 0.196, (h + nh) / 2 + 0.03, (z + nz) / 2],
                [0.009, 0.336, Math.hypot(nh - h, nz - z)], [Math.atan2(nh - h, z - nz), 0, 0]);
        }
    }
    const lamps = Array.from({ length: 14 }, (_, i) => {
        const s = 0.49 + i * 0.037, { at, way } = out(s);
        // The basket swings outside the rails on a bend. Carry each lamp
        // clear of its rim on a bracket attached below the sleepers.
        const [x, h, z] = at;
        at[0] += 0.225 * way[2]; at[2] -= 0.225 * way[0];
        m.stick(iron, [x, h - 0.15, z], [at[0], h - 0.16, at[2]], 0.021);
        m.stick(iron, [at[0], at[1] - 0.16, at[2]], at, 0.015);
        m.oval(gold, at, [0.034, 0.04, 0.034]);
        return { s, row: k.bulbs([at], { size: 0.173, colours: ['#ffda56'] }) };
    });
    return (s: number) => {
        for (const lamp of lamps) lamp.row.how = s + 0.055 >= lamp.s && s < lamp.s + 0.45 ? 'on' : 'off';
    };
}
