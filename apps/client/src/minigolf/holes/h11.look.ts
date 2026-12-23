import * as T from 'three';
import { look, type Kit } from '../look.ts';

const mint = '#09edcb', red = '#ff4b22', cream = '#fff6ce', ink = '#182143', gold = '#ffb52e', wood = '#c57441';
const pi = Math.PI;
const angle = (v: number) => 2.25 - v * 0.67;

function tracks(k: Kit) {
    const m = k.still;
    for (const id of ['single', 'twin', 'net']) {
        const frames = k.frames(id, 0.05);
        frames.forEach(({ p, a, u }, i) => {
            if (id !== 'net' && i % 4 === 1) {
                const lights = [-1, 1].map(side => p.clone().addScaledVector(a, side * 0.078).addScaledVector(u, 0.013).toArray());
                const row = k.bulbs(lights, { size: 0.1, colours: [cream] });
                k.each(({ ball, calm, on }) => {
                    const d = (p.x - ball.x) ** 2 + (p.z + ball.y) ** 2 + (p.y - ball.z - 0.035) ** 2;
                    row.bright = calm || on(id) < 0 ? 0.23 : 0.25 + 1.6 * Math.max(0, 1 - d * 4);
                });
            }
            if (id !== 'net' && i && i % 4 < 2) {
                const prev = frames[i - 1]!;
                for (const side of [-1, 1]) {
                    const edge = (f: typeof prev, h: number) => f.p.clone().addScaledVector(f.a, side * (id === 'twin' ? 0.086 : h > 0 ? 0.087 : 0.082)).addScaledVector(f.u, h);
                    const geo = new T.BufferGeometry().setFromPoints([edge(prev, id === 'twin' ? 0 : 0.01), edge(frames[i]!, id === 'twin' ? 0 : 0.01), edge(prev, -0.048), edge(frames[i]!, -0.048)]);
                    geo.setIndex(side < 0 ? [0, 1, 2, 1, 3, 2] : [0, 2, 1, 1, 2, 3]);
                    geo.computeVertexNormals();
                    m.add(geo, cream, [0, 0, 0]);
                }
            }
            if (i % 12 || u.y < 0.68 || p.y < 0.095 || p.z > -2.32 || p.z < -5.85) return;
            const foot = p.clone().addScaledVector(u, id === 'net' ? -0.041 : -0.047);
            const { x, y, z } = foot;
            m.block(wood, [x, (y - 0.1) / 2, z], [0.062, y + 0.1, 0.062]);
            m.block(gold, [x, y - 0.045, z], [0.091, 0.038, 0.091]);
            m.block(ink, [x, -0.074, z], [0.16, 0.06, 0.14]);
        });
    }
}

function start(k: Kit, readSpeed: () => number) {
    const m = k.still;
    for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++)
        m.block((i + j) % 2 ? ink : cream, k.at(-1.04 + i * 0.113, 1 + j * 0.113, 1.241), [0.113, 0.003, 0.113]);
    for (const [x, a, colour] of [[-0.65, 0.357, mint], [0.58, -0.555, red]] as const) {
        for (let i = 0; i < 3; i++) for (const side of [-1, 1]) {
            const b = a + side * 0.92;
            m.block(colour, k.at(x - Math.sin(a) * i * 0.165 + Math.sin(b) * 0.079, 1.48 + i * 0.147 - Math.cos(b) * 0.079, 1.242), [0.061, 0.004, 0.19], [0, b, 0]);
        }
    }
    for (const x of [-0.86, 0.1, 0.92]) {
        m.block(wood, k.at(x, 1.7, 0.54), [0.12, 1.32, 0.12]);
        m.block(ink, k.at(x, 1.7, -0.05), [0.24, 0.12, 0.24]);
    }
    // A speedometer in the fork. The green sector is the speed window at the mouth.
    const centre = k.at(0.12, 1.68, 1.64);
    m.block(ink, k.at(0.12, 1.68, 1.43), [0.12, 0.38, 0.1]);
    m.add(new T.CylinderGeometry(0.236, 0.236, 0.094, 32), gold, centre, undefined, [pi / 2, 0, 0]);
    m.add(new T.CircleGeometry(0.213, 32), ink, k.at(0.12, 1.63, 1.64));
    const { need, most } = k.hole.rides![1]!;
    for (let i = 0; i <= 32; i++) {
        const v = i / 5, a = angle(v);
        k.glow.block(v < need! ? cream : v > most! ? red : '#55ff58', k.at(0.12 - 0.167 * Math.sin(a), 1.624, 1.64 + 0.167 * Math.cos(a)), [0.019, v >= need! && v <= most! ? 0.076 : 0.039, 0.009], [0, 0, a]);
    }
    const needle = k.part(n => {
        n.block(gold, [0, 0.084, 0], [0.017, 0.177, 0.015]);
        n.oval(red, [0, 0, 0], [0.035, 0.035, 0.025]);
    }, k.at(0.12, 1.61, 1.64));
    let speed = 0;
    k.when('ride', e => { speed = e.v; });
    k.each(({ since, on }) => {
        if (since < 0) speed = 0;
        else if (on('single') < 0 && on('twin') < 0 && on('net') < 0)
            speed = readSpeed();
        needle.rotation.z = angle(Math.min(6.5, speed));
    });
    m.block(ink, k.at(-1.53, 1.79, 1.51), [0.16, 0.56, 0.14]);
    m.block(wood, k.at(-1.53, 1.79, 0.59), [0.09, 1.4, 0.09]);
    m.block(ink, k.at(-1.53, 1.79, -0.05), [0.21, 0.11, 0.21]);
    [red, gold, mint].forEach((colour, i) => {
        const at = k.at(-1.53, 1.71, 1.71 - i * 0.145);
        m.oval(colour, at, [0.058, 0.058, 0.034]);
        const light = k.bulbs([k.at(at[0], 1.67, at[1])], { colours: [colour], size: 0.24 });
        k.each(n => { light.bright = n.calm || n.since >= 0 ? +(i === 2) : +(Math.min(2, Math.floor(n.t % 5)) === i); });
    });
}

function garage(k: Kit) {
    const m = k.still, steel = '#aed9e2', blue = '#085baa', skin = '#cf7548';
    // The rescue net wraps the outside of the returning gutter.
    for (let i = 0; i <= 8; i++) {
        const x = 1.04 + i * 0.075;
        m.stick(cream, k.at(x, 2.58, 1.02), k.at(x, 2.58, 1.5), 0.006);
    }
    for (let i = 0; i <= 6; i++)
        m.stick(i === 6 ? red : cream, k.at(1.04, 2.58, 1.02 + i * 0.08), k.at(1.64, 2.58, 1.02 + i * 0.08), 0.008);
    for (const x of [1.04, 1.64]) m.block(ink, k.at(x, 2.58, 0.71), [0.047, 1.62, 0.047]);

    // The pit crew stands on a toolbox, just behind the finish.
    const at = (x: number, y: number, z = 0) => k.at(x, 7.61 - z, y);
    m.block(red, at(0, 0.055), [0.8, 0.31, 0.48]);
    m.block(ink, at(0, 0.207), [0.84, 0.052, 0.51]);
    m.block(steel, at(0, 0.127, 0.245), [0.23, 0.05, 0.018]);
    for (const side of [-1, 1]) {
        m.oval(ink, at(side * 0.104, 0.288, 0.04), [0.108, 0.075, 0.16]);
        m.block(blue, at(side * 0.1, 0.383), [0.15, 0.18, 0.16]);
    }
    m.oval(blue, at(0, 0.547), [0.238, 0.233, 0.165]);
    m.block(gold, at(0, 0.54, 0.158), [0.13, 0.077, 0.021]);
    const head = k.part(n => {
        n.oval(skin, [0, 0, 0], [0.236, 0.214, 0.203], undefined, 1);
        for (const side of [-1, 1]) {
            n.oval(ink, [side * 0.094, 0.014, 0.174], [0.098, 0.098, 0.046]);
            n.oval(cream, [side * 0.094, 0.014, 0.187], [0.08, 0.081, 0.046]);
            n.oval(ink, [side * 0.088, 0.015, 0.224], [0.038, 0.053, 0.023]);
            n.oval(gold, [side * 0.222, 0.015, 0], [0.06, 0.093, 0.084]);
        }
        n.oval('#f28e55', [0, -0.048, 0.21], [0.054, 0.044, 0.059]);
        n.oval(ink, [0, -0.119, 0.164], [0.038, 0.041, 0.025]);
        n.oval(red, [0, 0.153, -0.02], [0.26, 0.137, 0.239]);
        n.oval(red, [0, 0.13, 0.161], [0.242, 0.032, 0.168]);
        n.oval(gold, [0, 0.285, -0.02], [0.041, 0.026, 0.041]);
    }, at(0, 0.866));
    const arms = [-1, 1].map(side => k.part(n => {
        n.stick(blue, [0, 0, 0], [side * 0.08, 0.115, 0.145], 0.069);
        n.stick(skin, [side * 0.08, 0.115, 0.145], [-side * 0.085, 0.257, 0.28], 0.047);
        n.oval(gold, [-side * 0.085, 0.257, 0.28], [0.108, 0.103, 0.068]);
        if (side > 0) {
            n.stick(steel, [-0.09, 0.24, 0.28], [0.12, 0.43, 0.28], 0.033);
            for (const s of [-1, 1]) n.stick(steel, [0.12, 0.43, 0.28], [0.17 + s * 0.064, 0.51 - s * 0.036, 0.28], 0.03);
            n.stick(steel, [-0.223, 0.12, 0.28], [-0.09, 0.24, 0.28], 0.03);
        }
    }, at(side * 0.19, 0.62)));
    let hide = 0, slow = false;
    k.when('ride', e => { slow = e.id === 'net' && e.v < 4.65; });
    k.when('back', () => { slow = true; k.sound.tone(275, 0.6, 0.19, 'triangle', 0, 0.31); });
    k.each(n => {
        if (n.since < 0) slow = false;
        hide += ((slow ? 1 : 0) - hide) * Math.min(1, n.dt * 10);
        head.rotation.y = Math.atan2(n.ball.x, 7.61 - n.ball.y) * (1 - hide);
        head.rotation.x = 0.29 * Math.atan2(0.86 - n.ball.z, 7.61 - n.ball.y) * (1 - hide) - 0.28 + hide * 0.57;
        arms.forEach((arm, i) => { arm.rotation.z = (i ? -1 : 1) * (1 - hide) * (1.24 + (n.calm ? 0 : 0.14 * Math.sin(n.t * 6))); });
    });

    m.block(wood, k.at(-1.04, 7.74, 0.06), [1.05, 0.32, 0.31]);
    m.block(ink, k.at(-1.04, 7.74, 0.24), [1.09, 0.06, 0.35]);
    const crowd = Array.from({ length: 5 }, (_, i) => k.part(n => {
        if (i % 2) {
            n.add(new T.CylinderGeometry(0.093, 0.093, 0.084, 6), gold, [0, 0.211, 0]);
            n.stick(steel, [0, 0, 0], [0, 0.196, 0], 0.048);
        } else n.add(new T.TorusGeometry(0.068, 0.034, 5, 6), i ? steel : gold, [0, 0.094, 0]);
        for (const side of [-1, 1]) n.oval(ink, [side * 0.031, i % 2 ? 0.211 : 0.151, i % 2 ? 0.079 : 0.03], [0.012, 0.019, 0.009]);
    }, k.at(-1.44 + i * 0.2, 7.74, 0.27)));
    m.stick(ink, k.at(-1.72, 7.42, -0.1), k.at(-1.72, 7.42, 0.44), 0.038);
    const flag = k.part(n => {
        n.block(steel, [0, 0.3, 0], [0.026, 0.64, 0.026]);
        for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++)
            n.block((i + j) % 2 ? cream : ink, [0.043 + i * 0.086, 0.32 + j * 0.086, 0], [0.086, 0.086, 0.014]);
    }, k.at(-1.72, 7.42, 0.41));
    k.each(n => {
        const t = Math.max(n.on('twin:end'), n.on('single:end'), n.on('net:end'));
        const jump = t >= 0 && t < 1.7 && !n.calm;
        flag.rotation.z = jump ? Math.sin(t * 11) * 0.51 : -0.15;
        crowd.forEach((g, i) => { g.position.y = 0.27 + (jump ? Math.max(0, Math.sin(t * 12 - i)) * 0.19 : 0); });
    });
}

function race(k: Kit) {
    let next = 0, hot = false, last = -1, speed = 0;
    const previous = new T.Vector3();
    k.when('ride', e => {
        next = 0; hot = false;
        if (e.id === 'net') k.sound.tone(146, 0.42, 0.18, 'triangle', 0, 3.2);
        else k.sound.hiss(0.31, 0.16, 720, 1, 0, 3);
    });
    k.each(({ ball, since, on, calm }) => {
        speed = Math.hypot(previous.x - ball.x, previous.y - ball.y, previous.z - ball.z) / Math.max(0.001, since - last);
        previous.set(ball.x, ball.y, ball.z);
        last = since;
        if (since < 0 || !['single', 'twin', 'net'].some(id => on(id) >= 0 && on(id + ':end') < 0)) return;
        if (since >= next && speed > 0.1) {
            next = since + 0.085;
            k.sound.tone(130 + Math.min(8, speed) * 73, 0.12, 0.053, 'triangle');
        }
        if (!hot && !calm && on('twin') >= 0 && ball.y > 5.24 && ball.x < 0.23) {
            hot = true;
            k.fx.sparks(k.at(ball.x, ball.y, ball.z + 0.04), { colours: [gold, cream, red], n: 36, speed: 1.5, life: 0.58 });
            k.sound.hiss(0.32, 0.12, 2900, 3);
        }
    });
    k.when('twin:end', () => {
        for (const [i, f] of [440, 660, 880].entries()) k.sound.tone(f, 0.19, 0.11, 'triangle', i * 0.092);
    });
    return () => speed;
}

export default look({
    teeLift: [1.6, 0.65],
    colours: { felt: '#526ba3', wall: ink, top: gold, flag: red, sign: ink, accent: gold, sky: '#946f94' },
    rides: { single: { as: 'track', legs: false, colour: mint }, twin: { as: 'glassTrack', legs: false, colour: red }, net: { as: 'gutter', legs: false } },
    slow: [{ on: 'twin', after: 2.08, for: 0.34, rate: 0.46 }],
    cuts: [
        { on: 'single', for: 0.62, follow: true, eye: [0, 0.66, 1.64] },
        { on: 'single', after: 0.62, for: 1.33, eye: [-1.85, 4.86, 0.74], tilt: -7 },
        { on: 'single', after: 1.95, for: 2.5, follow: true, eye: [-0.58, 0.41, 1.92] },
        { on: 'twin', for: 0.32, follow: true, eye: [-0.65, -0.51, 2.24] },
        { on: 'twin', after: 0.32, for: 0.99, follow: true, eye: [-0.55, 1.06, 0.85], tilt: 9 },
        { on: 'twin', after: 1.31, for: 0.69, follow: true, eye: [0.29, 1.48, 0.39], tilt: -8 },
        { on: 'twin', after: 2, for: 0.57, follow: true, eye: [0.38, 1.43, -0.61], tilt: -11 },
        { on: 'twin', after: 2.57, for: 0.68, follow: true, eye: [0.29, 1.48, 0.39], tilt: -5 },
        { on: 'twin', after: 3.25, for: 0.42, follow: true, eye: [0.93, 0.24, 1.59], tilt: 7 },
        { on: 'twin', after: 3.67, for: 0.8, follow: true, eye: [0.57, -1.05, 1.74] },
        { on: 'net', for: 3, follow: true, eye: [-0.18, -0.44, 1.61] },
        { on: 'back', for: 1, follow: true, eye: [0, -1.15, 1.3] },
        { on: 'twin:end', for: 2, eye: [-0.55, 5.19, 2.6], at: [-0.55, 6.86, 0.32] },
        { on: 'single:end', for: 2, eye: [0, 5.12, 2.54], at: [0, 6.95, 0.38] },
        { on: 'net:end', for: 2, eye: [0.4, 4.83, 2.79], at: [0.4, 6.93, 0.34] },
    ],
    build(k) {
        start(k, race(k));
        tracks(k);
        garage(k);
    },
});

