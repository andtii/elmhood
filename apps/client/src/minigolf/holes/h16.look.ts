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
    { on, eye: [0.09, 1.01, 3.78], at: [0.46, 2.79, 0.88], for: gulp * 0.58 },
    { on, after: gulp * 0.58, eye: [1.23, 1.92, 3.97], at: [0.48, 2.89, 0.83], for: gulp * 0.42 },
    { on, after: gulp, eye: [1.68, 1.41, 0.283], snap: true, at: [0.98, 2.56, 0.224], for: (bend - gulp) * 0.62 },
    { on, after: gulp + (bend - gulp) * 0.62, eye: [2.96, 3.39, 4.3], snap: true, at: [0.87, 4.15, 0.16], for: out - bend + 2.5 },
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
    slow: turns.slice(0, 2).map(({ on, gulp, bend }) => ({
        on, after: gulp - 0.12, for: (bend - gulp) * 0.62 + 0.24, rate: on === 'three' ? 0.34 : 0.42,
    })),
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
            const g = new T.RingGeometry(edges[j]! + 0.004, edges[j + 1]! - 0.004, 2, 2, (i + j % 2 * 0.5) * a, a * 0.96);
            g.rotateX(-Math.PI / 2);
            const p = g.getAttribute('position');
            for (let t = 0; t < p.count; t++) p.setY(t, k.floor(x + p.getX(t), y - p.getZ(t)) + 0.006);
            g.computeVertexNormals();
            m.add(g, i % 2 ? colour : new T.Color(colour).multiplyScalar(0.82).getStyle(), at(x, y));
        }
    }
    // Stagger the joints of the approach. The last row stops at the brass ring.
    const rowsOfStone = [[-0.602, 0.858], [-0.896, 1.016], [-1.204, 1.137], [-1.363, 1.256], [-1.538, 1.394], [-1.627, 1.423]];
    for (const [j, span] of rowsOfStone.entries()) {
        const a = span[0]!, width = span[1]! - a, n = Math.round(width / 0.358);
        for (let i = 0; i < n; i++) m.block((j + i) % 3 ? '#e5c398' : '#f1d7b3', at(a + width * (i + 0.5) / n, 0.29 + j * 0.238, 0.921),
            [width / n - 0.011, 0.003, 0.227]);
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
    // The wide stone in each lit ring points at the ball.
    const dials = colours.map((c, j) => k.part((_, g) => {
        const r = [0.65, 0.52, 0.286][j]!;
        const band = new T.RingGeometry(r - 0.014, r + 0.014, 48);
        band.rotateX(-Math.PI / 2);
        const p = band.getAttribute('position');
        for (let i = 0; i < p.count; i++) {
            if (i === 49 || i === 97) p.setX(i, r + 0.081);
            p.setY(i, k.floor(x + p.getX(i), y - p.getZ(i)) + 0.012);
        }
        band.computeVertexNormals();
        g.add(band, c, [0, 0, 0]);
    }, at(x, y)));
    const sprays = colours.map((c, j) => k.part((_, g) => {
        for (let i = 0; i < 16; i++) {
            const a = (i + j * 0.29) * tau / 16;
            if (Math.sin(a) < -0.25 || (Math.cos(a) < -0.7 && Math.sin(a) < 0.15)) continue;
            const r = 1.072 + j * 0.029, dx = r * Math.cos(a), dy = r * Math.sin(a);
            k.still.add(new T.CylinderGeometry(0.032, 0.043, 0.106, 6), brass, at(x + dx, y + dy, 0.906));
            const h = (0.46 + j * 0.176) * (dy < -0.15 ? 0.43 : 1) * (1 + 0.12 * Math.cos(i * 3.14));
            g.add(new T.CylinderGeometry(0.017, 0.034, h, 5, 1, true), c, [dx, h / 2, -dy]);
            g.oval(c, [dx, h + 0.037, -dy], [0.018, 0.032, 0.018]);
        }
    }, at(x, y, 0.948)));
    for (const { on, laps, gulp } of turns) {
        k.when(on, () => {
            laps.forEach((delay, j) => {
                k.sound.tone([392, 523, 784][j]!, 0.33, 0.19, 'sine', delay, 1.21);
                k.sound.hiss(0.35, 0.087, 2450, 3, delay);
            });
            if (gulp > 1) k.sound.hiss(Math.min(gulp, 2.4), 0.045, 880, 0.8, 0, 0.4);
            k.sound.tone(336, 0.18, 0.24, 'triangle', gulp, 0.26);
            k.sound.tone(97, 0.46, 0.16, 'triangle', gulp + 0.29, 1.39);
        });
        k.when(on + ':end', (e) => {
            k.fx.drops(at(e.x, e.y, e.z), { n: 24, colours: [aqua, cream], speed: 1.67, life: 0.46 });
            k.sound.hiss(0.32, 0.21, 1580, 3);
            k.sound.tone(510, 0.15, 0.15, 'sine', 0.08, 1.48);
        });
    }
    let bubble = 0;
    k.each((n) => {
        const active = turns.find(({ on }) => n.on(on) >= 0);
        const t = active ? n.on(active.on) : -1;
        // Bubbles rise in pitch as the ball goes along the pipe, slow motion and all.
        const b = active ? Math.floor(9 * clamp((t - active.gulp) / (active.out - active.gulp))) : 0;
        if (b > bubble && b < 9) k.sound.tone(174 + 37 * b, 0.13, 0.11, 'sine', 0, 1.7);
        bubble = b;
        sprays.forEach((g, j) => {
            const idle = j ? 0 : 0.36 + (n.calm ? 0 : 0.092 * Math.sin(3 * n.t));
            const wave = active ? clamp((t - (active.laps[j] ?? 99)) * 6) * clamp((active.gulp - t) * 7) : 0;
            const cheer = active ? clamp(1 - Math.abs(t - active.out - 0.13) * 2.7) : 0;
            g.scale.y = active ? Math.max(wave, cheer) : idle;
            g.visible = g.scale.y > 0.018;
            const dial = dials[j]!;
            dial.visible = wave > 0.12;
            dial.rotation.y = n.calm ? 0 : Math.atan2(n.ball.y - y, n.ball.x - x);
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
        for (let j = 0; j < 5; j++) m.block(j % 2 ? '#a8d7ce' : '#c6e7d8', pos(1.013, j * 0.19), [0.147, 0.186, 0.265], [0, a, 0]);
        for (const z of [0.03, 0.805, 0.895]) m.block(z > 0.86 ? stone : slate, pos(1.05, z), [0.182, 0.087, 0.287], [0, a, 0]);
    }
    // A shadowed well and a shallow spillway directly under the clear elbow.
    m.add(new T.CylinderGeometry(0.17, 0.21, 0.24, 24), ink, at(x, y, 0.016));
    m.add(new T.CylinderGeometry(0.13, 0.13, 0.02, 24), blue, at(x, y, 0.14));
    m.block(slate, at(0.807, 2.674, -0.047), [2.192, 0.104, 0.949]);
    for (let j = 0; j < 11; j++) m.block(j % 2 ? '#48cde0' : '#49b8db', at(0.805, 2.24 + j * 0.085, 0.009), [2.186, 0.014, 0.081]);
    // The outlet fan is open where the branches divide.
    for (let i = 0; i < 17; i++) {
        const py = 3.14 + i * 0.069, l = Math.max(-0.19, 1.28 - i * 0.113), r = 1.897;
        const h = 0.048 + Math.max(0, i - 6) * 0.021;
        m.block(slate, at((l + r) / 2, py, h / 2 - 0.05), [r - l, h + 0.1, 0.07]);
        m.block(i % 2 ? '#23bbca' : '#29cddd', at((l + r) / 2, py, h + 0.002), [r - l, 0.006, 0.067]);
        for (const edge of [l, r]) m.block(trim, at(edge, py, h + 0.003), [0.082, 0.084, 0.069]);
    }
    // Collect the fan in the trough below all three mouths.
    m.block(slate, at(0.789, 4.494, -0.024), [2.216, 0.15, 0.563]);
    for (let i = 0; i < 13; i++) {
        const px = -0.235 + i * 0.17;
        m.block(i % 2 ? '#289da8' : '#33b0bb', at(px, 4.52, 0.066), [0.169, 0.047, 0.54]);
        m.block(stone, at(px, 4.3, 0.133), [0.166, 0.115, 0.093]);
    }
    for (const px of [-0.095, 0.36, 1.53]) {
        m.add(new T.CylinderGeometry(0.072, 0.109, 0.199, 10), blue, at(px, 4.54, 0.177));
        m.add(new T.CylinderGeometry(0.082, 0.082, 0.033, 10), brass, at(px, 4.54, 0.278));
    }
    // A continuous coping supports the nozzles outside the kerb.
    for (let j = 0; j < 17; j++) {
        const a = -0.2 + j * 0.186;
        m.block(blue, at(x + 1.093 * Math.cos(a), y + 1.093 * Math.sin(a), 0.868), [0.17, 0.105, 0.223], [0, a, 0]);
        m.block(stone, at(x + 1.093 * Math.cos(a), y + 1.093 * Math.sin(a), 0.929), [0.175, 0.033, 0.205], [0, a, 0]);
    }
    // Tiled vault behind the pipe, with bright stones one can follow under the square.
    for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) {
        const px = -0.09 + i * 0.224;
        const top = k.floor(px, 2.902) - 0.09;
        m.block((j + i) % 2 ? '#73c2be' : '#64a9bc', at(px, 2.902, (j + 0.5) * top / 5), [0.219, top / 5 - 0.005, 0.087]);
    }
    for (let i = 0; i < 8; i++) k.glow.block('#72f1ed', at(0.39 + 0.135 * i, 2.848, 0.124), [0.042, 0.036, 0.016], [0, 0, 0.63]);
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

    // A verdigris fish above the far rim so it can watch the drain.
    const x = -0.18, y = 3.617, jade = '#38948d', patina = '#78c3ab';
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
    fish.rotation.y = 0.56;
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
    birds(k);
    garden(k);
}

function birds(k: Kit) {
    const { at } = k;
    const flock = [-1, 1].map((s) => k.part((b) => {
        for (const j of [-1, 1]) {
            b.stick(brass, [j * 0.031, 0, 0], [j * 0.031, 0.064, 0], 0.009);
            b.oval(brass, [j * 0.031, 0.009, 0.018], [0.016, 0.009, 0.031]);
        }
        b.oval('#91a4be', [0, 0.101, 0], [0.071, 0.066, 0.122], [0.31, 0, 0], 1);
        b.oval('#226779', [0, 0.169, 0.067], [0.051, 0.083, 0.054]);
        b.oval('#546480', [0, 0.228, 0.07], [0.061, 0.059, 0.066]);
        b.oval(brass, [0, 0.222, 0.134], [0.025, 0.017, 0.045]);
        for (const j of [-1, 1]) {
            b.oval(ink, [j * 0.043, 0.237, 0.106], [0.013, 0.013, 0.014]);
            b.oval(s > 0 ? cream : '#536788', [j * 0.053, 0.114, -0.044], [0.028, 0.044, 0.102], [0.29, 0, 0]);
        }
    }));
    k.each((n) => {
        const active = turns.find(({ on }) => n.on(on) >= 0);
        const t = active ? n.on(active.on) : 0;
        const running = n.calm ? 0 : clamp(t / 1.56) * clamp((5 - t) / 1.5);
        flock.forEach((g, j) => {
            const a = (j ? 0.06 : 0.9) + running * 0.53;
            g.position.set(0.53 + 1.194 * Math.cos(a), 0.977 + 0.037 * Math.abs(Math.sin(running * 20)), -2.64 - 1.194 * Math.sin(a));
            g.rotation.y = a + 3.14;
        });
    });

    const duck = k.part((b) => {
        b.oval('#ffbb1d', [0, 0.13, 0], [0.223, 0.151, 0.278], undefined, 1);
        b.oval('#ffe449', [0, 0.316, 0.139], [0.156, 0.151, 0.155], undefined, 1);
        b.oval('#ff7132', [0, 0.292, 0.292], [0.117, 0.038, 0.094], undefined, 1);
        for (const s of [-1, 1]) {
            b.oval(ink, [s * 0.073, 0.342, 0.264], [0.022, 0.026, 0.014]);
            b.oval('#ffd543', [s * 0.183, 0.141, -0.016], [0.068, 0.1, 0.183], [0.4, 0, 0]);
        }
        b.oval('#e4649f', [0, 0.421, 0.124], [0.168, 0.112, 0.169], undefined, 1);
        b.add(new T.TorusGeometry(0.149, 0.018, 5, 14), cream, [0, 0.393, 0.136], undefined, [1.57, 0, 0]);
        for (const s of [-1, 1]) {
            b.stick(cream, [s * 0.14, 0.396, 0.155], [s * 0.117, 0.269, 0.175], 0.013);
            b.stick(cream, [s * 0.117, 0.269, 0.175], [0, 0.225, 0.216], 0.013);
        }
    }, at(1.957, 7.215, 0.167));
    duck.rotation.y = -0.68;
    k.still.add(new T.CylinderGeometry(0.297, 0.325, 0.24, 16), blue, at(1.957, 7.215, 0.024));
    k.still.add(new T.CylinderGeometry(0.291, 0.29, 0.03, 16), aqua, at(1.957, 7.215, 0.151));
    k.each((n) => { duck.rotation.x = n.calm ? 0 : 0.065 * Math.sin(2.6 * n.t); });
}

function garden(k: Kit) {
    const { at, still: m } = k;
    const wood = '#97512e';
    for (const [x, y, z, r] of [[-0.8, 2.82, 0.73, 0.183], [-0.69, 3.42, 0.636, 0.296], [-0.611, 3.99, 0.298, 0.307], [-1.76, 1.01, 0.881, 0.321]] as const) {
        m.add(new T.CylinderGeometry(r, r * 0.74, z + 0.1, 10), '#bb6152', at(x, y, (z - 0.1) / 2));
        m.add(new T.CylinderGeometry(r + 0.024, r + 0.017, 0.072, 10), cream, at(x, y, z - 0.052));
        m.oval('#367859', at(x, y, z), [r, r * 0.46, r]);
        for (let j = 0; j < 5; j++) {
            const a = j * tau / 5 + x, px = x + r * 0.57 * Math.cos(a), py = y + r * 0.57 * Math.sin(a);
            m.oval('#82b653', at(px, py, z + 0.059), [r * 0.442, 0.094, r * 0.37]);
            m.oval(j % 2 ? '#f65b81' : '#ffba22', at(px, py, z + 0.143), [0.063, 0.043, 0.061]);
            m.oval(cream, at(px, py, z + 0.172), [0.025, 0.023, 0.024]);
        }
    }
    const lamp = k.part((_, g) => g.add(new T.CylinderGeometry(0.113, 0.081, 0.21, 8), '#ffe596', [0, 0, 0]), at(-2.127, 2.033, 1.681));
    m.stick(ink, at(-2.127, 2.033, -0.1), at(-2.127, 2.033, 1.593), 0.036);
    m.add(new T.ConeGeometry(0.173, 0.157, 8), blue, at(-2.127, 2.033, 1.856));
    m.add(new T.CylinderGeometry(0.08, 0.112, 0.193, 8), '#627895', at(-2.127, 2.033, 1.679));
    const pool = k.pool(-1.605, 2.19, 0.31, '#ffc859');
    k.each((n) => {
        const d = Math.hypot(n.ball.x + 1.61, n.ball.y - 2.19);
        lamp.visible = d < 0.89;
        pool.material.opacity = 0.69 * clamp(1.7 - 2 * d);
    });
    // The bench faces the green. Its low back is behind the coping.
    for (const x of [-1.469, -0.995]) {
        m.block(ink, at(x, 7.381, 0.091), [0.056, 0.366, 0.244]);
        m.block(ink, at(x, 7.483, 0.385), [0.049, 0.345, 0.044]);
    }
    for (let j = 0; j < 3; j++) {
        m.block(wood, at(-1.232, 7.298 + j * 0.091, 0.286), [0.792, 0.037, 0.079]);
        m.block('#d28246', at(-1.232, 7.447, 0.362 + j * 0.085), [0.792, 0.071, 0.036]);
    }
    k.when('wall', (e) => {
        if (e.x < -0.64 && e.y > 6.45) k.sound.tone(236, 0.19, 0.089, 'triangle', 0, 0.58);
    });
    const px = 1.976, py = 2.734;
    m.add(new T.CylinderGeometry(0.109, 0.08, 0.178, 10), blue, at(px, py, -0.006));
    m.add(new T.CylinderGeometry(0.1, 0.1, 0.007, 10), aqua, at(px, py, 0.086));
    m.stick(brass, at(1.58, py, 0.86), at(px, py, 0.86), 0.022);
    const bead = k.part((_, g) => g.oval(aqua, [0, 0, 0], [0.021, 0.036, 0.021]), at(px, py));
    let wet = false;
    k.each((n) => {
        const f = n.t % 4.7;
        bead.visible = !n.calm && f < 0.45;
        bead.position.y = 0.821 - 3.62 * f * f;
        if (!wet && f >= 0.45 && f < 0.53) k.sound.tone(1046, 0.158, 0.058, 'sine', 0, 1.24);
        wet = f >= 0.45;
    });
}
