import * as T from 'three';
import { look, type Kit } from '../look.ts';

const mint = '#09edcb', red = '#ff4b22', cream = '#fff6ce', ink = '#182143', gold = '#ffb52e', wood = '#c57441';
const pi = Math.PI;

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

function start(k: Kit) {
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
    const angle = (v: number) => 2.25 - v * 0.67;
    const { need, most } = k.hole.rides![1]!;
    for (let i = 0; i <= 32; i++) {
        const v = i / 5, a = angle(v);
        k.glow.block(v < need! ? cream : v > most! ? red : '#55ff58', k.at(0.12 - 0.167 * Math.sin(a), 1.624, 1.64 + 0.167 * Math.cos(a)), [0.019, v >= need! && v <= most! ? 0.076 : 0.039, 0.009], [0, 0, a]);
    }
    const needle = k.part(n => {
        n.block(gold, [0, 0.084, 0], [0.017, 0.177, 0.015]);
        n.oval(red, [0, 0, 0], [0.035, 0.035, 0.025]);
    }, k.at(0.12, 1.61, 1.64));
    let speed = 0, last = 0, x = 0, y = 0;
    k.when('ride', e => { speed = e.v; });
    k.each(({ since, ball, on }) => {
        if (since < 0) speed = 0;
        else if (since > last && last >= 0 && on('single') < 0 && on('twin') < 0 && on('net') < 0)
            speed = Math.hypot(ball.x - x, ball.y - y) / (since - last);
        last = since; x = ball.x; y = ball.y;
        needle.rotation.z = angle(Math.min(6.5, speed));
    });
    m.block(ink, k.at(-1.13, 1.79, 1.51), [0.16, 0.56, 0.14]);
    [red, gold, mint].forEach((colour, i) => {
        const at = k.at(-1.13, 1.71, 1.71 - i * 0.145);
        m.oval(colour, at, [0.058, 0.058, 0.034]);
        const light = k.bulbs([k.at(at[0], 1.67, at[1])], { colours: [colour], size: 0.24 });
        k.each(n => { light.bright = n.calm || n.since >= 0 ? +(i === 2) : +(Math.min(2, Math.floor(n.t % 5)) === i); });
    });
}

export default look({
    teeLift: [1.6, 0.65],
    colours: { felt: '#526ba3', wall: ink, top: gold, flag: red, sign: ink, accent: gold, sky: '#946f94' },
    rides: { single: { as: 'track', legs: false, colour: mint }, twin: { as: 'glassTrack', legs: false, colour: red }, net: { as: 'gutter', legs: false } },
    slow: [{ on: 'twin', after: 2.08, for: 0.34, rate: 0.46 }],
    cuts: [
        { on: 'single', for: 0.62, follow: true, eye: [0, 0.66, 1.64] },
        { on: 'single', after: 0.62, for: 1.33, eye: [-1.85, 4.86, 0.74], tilt: -7 },
        { on: 'single', after: 1.95, for: 2.5, follow: true, eye: [0, 0.72, 1.66] },
        { on: 'twin', for: 0.32, follow: true, eye: [0, -0.55, 1.68] },
        { on: 'twin', after: 0.32, for: 0.99, eye: [-0.29, 4.32, 0.98], tilt: 9 },
        { on: 'twin', after: 1.31, for: 1.94, eye: [1.68, 5.84, 1.24], tilt: -11 },
        { on: 'twin', after: 3.25, for: 1.1, follow: true, eye: [0, 1.18, 0.85], tilt: 7 },
        { on: 'net', for: 3, follow: true, eye: [-0.18, 0.26, 1.61] },
        { on: 'back', for: 1, follow: true, eye: [0, -1.15, 1.3] },
        { on: 'twin:end', for: 2, eye: [-0.93, 5.68, 1.98], at: [-0.94, 6.62, 0] },
        { on: 'single:end', for: 2, eye: [0, 5.67, 2.31], at: [0, 6.68, 0] },
        { on: 'net:end', for: 2, eye: [0.4, 5.87, 2.94], at: [0.4, 6.68, 0] },
    ],
    build(k) {
        start(k);
        tracks(k);
    },
});

