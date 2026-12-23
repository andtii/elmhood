import * as T from 'three';
import { look, type Kit } from '../look.ts';
import { shoot } from '../sim.ts';
import type { Cut } from '../look.ts';

const tau = 2 * Math.PI, clamp = (x: number) => Math.min(1, Math.max(0, x));
const stone = '#e9c9a1', cream = '#fff4d2', ink = '#16344a', blue = '#24709a';
const coral = '#ff644d', brass = '#ef9932', aqua = '#26dada';
const colours = [aqua, '#ffd34c', '#ff7899'];
// The camera looks through the drain, then in at the gallery under the square.
const turns = [
    { on: 'three', gulp: 3.01, bend: 3.59, out: 4.49, laps: [0, 1.62, 2.48] },
    { on: 'two', gulp: 2.45, bend: 3.16, out: 4.22, laps: [0, 1.74] },
    { on: 'one', gulp: 2.07, bend: 3.26, out: 4.38, laps: [0] },
    { on: 'sink', gulp: 0.01, bend: 1.84, out: 3.35, laps: [] },
];
const cuts: Cut[] = turns.flatMap(({ on, gulp, bend, out }): Cut[] => [
    { on, eye: [1.32, 1.36, 3.35], at: [0.53, 2.64, 0.74], for: gulp * 0.58 },
    { on, after: gulp * 0.58, eye: [-0.06, 2.46, 2.83], at: [0.53, 2.64, 0.66], for: gulp * 0.42 },
    { on, after: gulp, eye: [1.68, 1.41, 0.283], snap: true, at: [1.04, 2.56, 0.224], for: (bend - gulp) * 0.68 },
    { on, after: gulp + (bend - gulp) * 0.68, eye: [2.05, 3.38, 1.24], snap: true, at: [1.65, 3.04, 0.12], for: (bend - gulp) * 0.32 + 0.08 },
    { on, after: bend + 0.08, eye: [0.37, -0.17, 1.86], follow: true, for: out - bend + 1 },
]);

export default look({
    smooth: true,
    colours: { felt: '#c69e80', wall: '#496779', top: cream, flag: coral, sign: '#225c6d', accent: aqua, sky: '#7c7598' },
    decks: { garden: { felt: '#79c6be', sand: '#dfb888' }, walk: { felt: stone, sand: '#c89670' } },
    teeLift: [1.25, 0.74],
    rides: {
        one: { as: 'pipe', from: 3.42, to: 5.29, colour: brass, colour2: blue },
        two: { as: 'pipe', from: -1.42, to: -0.28, colour: brass, colour2: blue },
        three: { as: 'pipe', from: -1.72, to: -0.63, colour: brass, colour2: blue },
        sink: { as: 'pipe', from: -1.26, to: -0.29, colour: brass, colour2: blue },
    },
    cuts,
    slow: [{ on: 'three', after: 2.83, for: 0.98, rate: 0.59 }, { on: 'two', after: 2.33, for: 0.88, rate: 0.72 }],
    build(k) {
        paving(k);
        fountain(k);
        arcade(k);
        residents(k);
    },
});

function paving(k: Kit) {
    const { at, still: m } = k;
    const [x, y, inner] = k.hole.decks![0]!.drain!;
    // Each wedge sits on the slope, including its curved inner edge.
    const rows = ['#155e7b', '#187d95', '#3198a4', '#61b6ba', '#8cd3cd', '#acf0d8', cream, brass];
    const edges = [inner, 0.196, 0.286, 0.394, 0.52, 0.65, 0.788, 0.903, 0.965];
    for (const [j, colour] of rows.entries()) {
        const count = 12 + 4 * j, a = tau / count;
        for (let i = 0; i < count; i++) {
            const g = new T.RingGeometry(edges[j]! + 0.004, edges[j + 1]! - 0.004, 3, 2, (i + j % 2 * 0.5) * a, a * 0.96);
            g.rotateX(-Math.PI / 2);
            const p = g.getAttribute('position');
            for (let t = 0; t < p.count; t++) p.setY(t, k.floor(x + p.getX(t), y - p.getZ(t)) + 0.006);
            g.computeVertexNormals();
            m.add(g, i % 2 ? colour : new T.Color(colour).multiplyScalar(0.82).getStyle(), at(x, y));
        }
    }
    const putt = k.hole.ways!.daring[0]!;
    const path = shoot(k.hole, ...k.hole.tee, putt.aim, putt.v, 0).path;
    let last = 0;
    for (const p of path) {
        const d = Math.hypot(p.x - k.hole.tee[0], p.y - k.hole.tee[1]);
        if (d > 1.66) break;
        if (d < last + 0.153 || d < 0.32) continue;
        last = d;
        const yaw = -putt.aim;
        m.block(ink, at(p.x, p.y, p.z + 0.004), [0.106, 0.006, 0.128], [0, yaw, 0]);
        m.block(cream, at(p.x, p.y, p.z + 0.009), [0.079, 0.006, 0.106], [0, yaw, 0]);
        if (d > 1.26) {
            for (const s of [-1, 1]) m.block(cream, at(p.x + s * 0.078, p.y + s * 0.035, p.z + 0.011),
                [0.072, 0.009, 0.204], [0, yaw + s * 0.68, 0]);
            break;
        }
    }
}

function fountain(k: Kit) {
    const { at } = k;
    const [x, y] = k.hole.decks![0]!.drain!;
    const sprays = colours.map((c, j) => k.part((_, g) => {
        for (let i = 0; i < 16; i++) {
            const a = (i + j * 0.29) * tau / 16;
            if (Math.sin(a) < -0.25 || (Math.cos(a) < -0.7 && Math.sin(a) < 0.15)) continue;
            const r = 1.072 + j * 0.029, dx = r * Math.cos(a), dy = r * Math.sin(a);
            k.still.add(new T.CylinderGeometry(0.032, 0.043, 0.106, 8), brass, at(x + dx, y + dy, 0.906));
            const h = (0.46 + j * 0.176) * (dy < -0.15 ? 0.43 : 1) * (1 + 0.12 * Math.cos(i * 3.14));
            g.add(new T.CylinderGeometry(0.012, 0.028, h, 5, 1, true), c, [dx, h / 2, -dy]);
            g.oval(c, [dx, h + 0.037, -dy], [0.018, 0.032, 0.018]);
        }
    }, at(x, y, 0.948)));
    for (const { on, laps, gulp } of turns) {
        k.when(on, () => {
            laps.forEach((delay, j) => {
                k.sound.tone([392, 523, 784][j]!, 0.33, 0.19, 'sine', delay, 1.21);
                k.sound.hiss(0.35, 0.087, 2450, 3, delay);
            });
            k.sound.tone(336, 0.18, 0.24, 'triangle', gulp, 0.26);
            k.sound.tone(97, 0.46, 0.16, 'triangle', gulp + 0.29, 1.39);
        });
        k.when(on + ':end', (e) => {
            k.fx.drops(at(e.x, e.y, e.z), { n: 24, colours: [aqua, cream], speed: 1.67, life: 0.46 });
            k.sound.hiss(0.32, 0.21, 1580, 3);
            k.sound.tone(510, 0.15, 0.15, 'sine', 0.08, 1.48);
        });
    }
    k.each((n) => {
        const active = turns.find(({ on }) => n.on(on) >= 0);
        const t = active ? n.on(active.on) : -1;
        sprays.forEach((g, j) => {
            const idle = j ? 0 : 0.36 + (n.calm ? 0 : 0.092 * Math.sin(3 * n.t));
            const wave = active ? clamp((t - (active.laps[j] ?? 99)) * 6) * clamp((active.gulp - t) * 7) : 0;
            const cheer = active ? clamp(1 - Math.abs(t - active.out - 0.13) * 2.7) : 0;
            g.scale.y = active ? Math.max(wave, cheer) : idle;
            g.visible = g.scale.y > 0.018;
        });
    });
}

function arcade(k: Kit) {
    const { still: m, at } = k;
    const slate = '#375570', trim = '#b48461';
    const [x, y] = k.hole.decks![0]!.drain!;
    // Vault beneath the basin. Leave the south-east quadrant open from the drain to the gallery.
    for (let i = 0; i < 24; i++) {
        const a = i * tau / 24, dx = Math.cos(a), dy = Math.sin(a);
        if ((dy < 0 && dx > -0.61) || (dx > 0.73 && dy < 0.56)) continue;
        const pos = (r: number, h: number) => at(x + r * dx, y + r * dy, h);
        for (let j = 0; j < 5; j++) m.block(j % 2 ? '#74959c' : '#94afae', pos(1.013, j * 0.19), [0.147, 0.186, 0.265], [0, a, 0]);
        for (const z of [0.03, 0.805, 0.895]) m.block(z > 0.86 ? stone : slate, pos(1.05, z), [0.182, 0.087, 0.287], [0, a, 0]);
    }
    // A shadowed well and a shallow spillway directly under the clear elbow.
    m.add(new T.CylinderGeometry(0.17, 0.21, 0.24, 24), ink, at(x, y, 0.016));
    m.add(new T.CylinderGeometry(0.13, 0.13, 0.02, 24), blue, at(x, y, 0.14));
    m.block(slate, at(0.807, 2.674, -0.047), [2.192, 0.104, 0.949]);
    for (let j = 0; j < 11; j++) m.block(j % 2 ? '#1686ab' : '#157fa4', at(0.805, 2.24 + j * 0.085, 0.009), [2.186, 0.014, 0.081]);
    // The outlet fan is open where the branches divide.
    for (let i = 0; i < 17; i++) {
        const py = 3.14 + i * 0.069, l = Math.max(-0.19, 1.28 - i * 0.113), r = 1.897;
        const h = 0.048 + Math.max(0, i - 6) * 0.021;
        m.block(slate, at((l + r) / 2, py, h / 2 - 0.05), [r - l, h + 0.1, 0.07]);
        m.block(i % 2 ? '#23bbca' : '#29cddd', at((l + r) / 2, py, h + 0.002), [r - l, 0.006, 0.067]);
        for (const edge of [l, r]) m.block(trim, at(edge, py, h + 0.003), [0.082, 0.084, 0.069]);
    }
    // Tiled vault behind the pipe, with bright stones one can follow under the square.
    for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) {
        const px = -0.09 + i * 0.224;
        const top = k.floor(px, 2.902) - 0.09;
        m.block((j + i) % 2 ? '#297388' : '#2c657e', at(px, 2.902, (j + 0.5) * top / 5), [0.219, top / 5 - 0.005, 0.087]);
    }
    for (let i = 0; i < 8; i++) k.glow.block('#72f1ed', at(0.39 + 0.135 * i, 2.848, 0.124), [0.067, 0.047, 0.016], [0, 0, 0.63]);
    // Foundation follows the outline of the two approaches. Recessed arch stones in the front wall.
    const edge = k.hole.decks![0]!.ring;
    for (const j of [0, 1, 2, 11, 12, 14, 15, 16, 17]) {
        const [px, py] = edge[j]!, [u, v] = edge[(j + 1) % edge.length]!;
        const len = Math.hypot(u - px, v - py), a = Math.atan2(v - py, u - px), n = Math.ceil(len / 0.43);
        for (let i = 0; i < n; i++) {
            const point = (d: number, h: number) => at(px + (i + 0.5) * (u - px) / n - d * Math.sin(a), py + (i + 0.5) * (v - py) / n + d * Math.cos(a), h);
            for (let q = 0; q < 5; q++) m.block((q + i) % 2 ? '#ad866e' : '#cda788', point(0.084, 0.195 * q), [len / n - 0.006, 0.19, 0.166], [0, a, 0]);
            m.block(cream, point(0.079, 0.845), [len / n, 0.084, 0.215], [0, a, 0]);
        }
    }
    for (const px of [-0.18, 0.5]) {
        m.block(ink, at(px, 0.109, 0.161), [0.45, 0.5, 0.029]);
        m.add(new T.CircleGeometry(0.226, 16), ink, at(px, 0.409, 0.093));
        for (const s of [-1, 1]) m.block(stone, at(px + s * 0.262, 0.096, 0.16), [0.091, 0.51, 0.113]);
        for (let j = 0; j < 9; j++) {
            const a = (j + 0.5) * Math.PI / 9;
            m.block(j === 4 ? brass : stone, at(px + 0.26 * Math.cos(a), 0.096, 0.41 + 0.26 * Math.sin(a)),
                [0.092, 0.089, 0.117], [0, 0, a]);
        }
        for (let i = -2; i <= 2; i++) m.block(blue, at(px + 0.08 * i, 0.082, 0.211), [0.021, 0.59, 0.022]);
    }
}

function residents(k: Kit) {
    const { at, still: m } = k;
    const green = '#539c72', lime = '#9bce64';
    // Two squat spouting frogs mark the sides of the garden green.
    for (let i = 0; i < 2; i++) {
        const s = i ? -1 : 1;
        const frog = k.post(i, (b) => {
            b.add(new T.CylinderGeometry(0.135, 0.135, 0.081, 14), green, [0, 0.041, 0]);
            b.oval(lime, [0, 0.096, 0], [0.14, 0.086, 0.133], undefined, 1);
            b.oval(cream, [0, 0.062, 0.095], [0.094, 0.048, 0.054]);
            for (const p of [-1, 1]) {
                b.oval(green, [p * 0.071, 0.156, 0.04], [0.061, 0.062, 0.057]);
                b.oval(cream, [p * 0.071, 0.166, 0.058], [0.05, 0.052, 0.044]);
                b.oval(ink, [p * 0.071 + s * 0.012, 0.178, 0.094], [0.025, 0.028, 0.021]);
                b.oval(green, [p * 0.106, 0.029, 0.076], [0.044, 0.021, 0.048]);
            }
            b.add(new T.TorusGeometry(0.025, 0.009, 5, 10), green, [0, 0.105, 0.131]);
            b.oval(ink, [0, 0.105, 0.129], [0.021, 0.021, 0.009]);
        });
        frog.rotation.y = s * 0.4;
        k.when('post', (e) => {
            if (Math.abs(e.x - frog.position.x) > 0.24) return;
            k.fx.drops(at(frog.position.x, -frog.position.z, 0.244), { n: 9, colours: [aqua, cream], speed: 1.27 });
            k.sound.tone(157 + i * 32, 0.18, 0.18, 'triangle', 0, 0.47);
        });
    }

    // A verdigris fish on the central axis, above the far rim so it can watch the drain.
    const x = 1.038, y = 3.684, jade = '#38948d', patina = '#78c3ab';
    m.add(new T.CylinderGeometry(0.189, 0.256, 1.05, 14), ink, at(x, y, 0.427));
    m.add(new T.CylinderGeometry(0.232, 0.221, 0.132, 16), brass, at(x, y, 0.948));
    const fish = k.part((b) => {
        b.oval(jade, [0, 0.265, 0], [0.297, 0.313, 0.255], undefined, 2);
        b.oval(patina, [0, 0.202, 0.138], [0.238, 0.191, 0.147], undefined, 1);
        for (const s of [-1, 1]) {
            b.oval(brass, [s * 0.292, 0.29, -0.02], [0.096, 0.173, 0.049], [0, 0, -s * 0.57], 1);
            b.oval(cream, [s * 0.102, 0.403, 0.19], [0.101, 0.113, 0.09], undefined, 1);
            b.oval(brass, [s * 0.064, 0.552, -0.053], [0.06, 0.124, 0.104], [0, 0, -s * 0.38]);
        }
        b.add(new T.TorusGeometry(0.061, 0.025, 7, 16), '#ffad4a', [0, 0.219, 0.286], undefined, [0.3, 0, 0]);
        b.oval(ink, [0, 0.219, 0.277], [0.053, 0.053, 0.019]);
    }, at(x, y, 1.003));
    const eyes = k.part((b) => {
        for (const s of [-1, 1]) {
            b.oval(ink, [s * 0.101, 0, 0], [0.05, 0.061, 0.034], undefined, 1);
            b.oval(cream, [s * 0.101 - 0.011, 0.02, 0.03], [0.014, 0.016, 0.008]);
        }
    });
    const cheeks = [-1, 1].map((s) => {
        const g = k.part((b) => b.oval(patina, [0, 0, 0], [0.098, 0.084, 0.087], undefined, 1));
        g.position.set(s * 0.176, 0.219, 0.181);
        return g;
    });
    fish.add(eyes, ...cheeks);
    const spit = k.part((_, g) => {
        for (let i = 0; i < 7; i++) {
            const z = i * 0.078;
            g.oval(aqua, [0, -0.25 * z - 1.14 * z * z, z], [0.018, 0.025, 0.041], [0.3 + z, 0, 0]);
        }
    });
    fish.add(spit);
    spit.position.set(0, 0.219, 0.303);
    k.each((n) => {
        const active = turns.find(({ on }) => n.on(on) >= 0);
        const t = active ? n.on(active.on) : -1;
        const full = active ? active.laps.reduce((v, start) => v + clamp((t - start) * 5), 0) * clamp((active.gulp - t) * 9) : 0;
        const after = active ? t - active.gulp : -1;
        const hiccup = after > 0 && after < 2 ? Math.max(0, Math.sin(after * 11)) ** 4 : 0;
        fish.scale.y = n.calm ? 1 : 1 + 0.17 * hiccup;
        eyes.position.set(clamp((n.ball.x - x + 1) / 2) * 0.076 - 0.038, after > 0 ? 0.403 : 0.373, 0.269);
        for (const g of cheeks) g.scale.setScalar(1 + full * 0.22);
        spit.visible = full > 0.1 || hiccup > 0.48;
    });
}
