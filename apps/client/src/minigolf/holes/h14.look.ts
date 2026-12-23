import * as T from 'three';
import type { Model } from '../../world/model.ts';
import { look, type Kit } from '../look.ts';
import { turnOf } from '../sim.ts';

const ink = '#152638', iron = '#415370', alloy = '#a4bfd0', white = '#fff6db';
const gold = '#ffae16', red = '#ee462b', teal = '#0c999a', blue = '#19577e';
const tau = 2 * Math.PI, clamp = (x: number) => Math.min(1, Math.max(0, x));

export default look({
    smooth: true,
    colours: { felt: '#9eafb5', wall: '#24465b', top: '#ffac28', flag: '#fb443d', sign: '#243a44', accent: gold, sky: '#614479' },
    decks: { pit: { felt: ink }, ramp: { felt: '#497790', top: white }, press: { felt: '#76b4aa' } },
    teeLift: [1.32, 0.71],
    rides: { magnet: { as: 'none' }, belt: { as: 'track', colour: gold, colour2: ink, legs: false } },
    cuts: [
        { on: 'magnet', eye: [-0.67, -1.73, 0.22], follow: true, for: 3.64 },
        { on: 'magnet', after: 3.64, eye: [0.14, 3.83, 2.71], for: 1.7 },
        { on: 'belt', eye: [0.95, 4.48, 2.43], at: [-0.82, 2.93, 0.41], for: 3.55 },
    ],
    build(k) {
        crane(k);
        yard(k);
    },
});

function crane(k: Kit) {
    const { still: m, at } = k;
    const plate = k.part((b) => {
        b.add(new T.CylinderGeometry(0.239, 0.252, 0.022, 36), ink, [0, -0.006, 0]);
        b.add(new T.CylinderGeometry(0.158, 0.168, 0.012, 36), alloy, [0, 0.006, 0]);
        for (let i = 0; i < 12; i++) {
            const a = i * tau / 12;
            b.add(new T.RingGeometry(0.169, 0.235, 4, 1, a, 0.28), gold, [0, 0.006, 0], undefined, [-Math.PI / 2, 0, 0]);
            b.oval(iron, [Math.cos(a) * 0.132, 0.012, Math.sin(a) * 0.132], [0.01, 0.004, 0.01]);
        }
    }, at(0.64, 2.21, 0.46));
    const bx = 2.055, by = 3.69, top = 2.56;
    m.block(ink, at(bx, by, 0.18), [0.31, 0.55, 0.99]);
    for (const y of [by - 0.32, by + 0.32]) {
        m.add(new T.CylinderGeometry(0.212, 0.212, 0.32, 14), ink, at(bx, y, 0.117), undefined, [0, 0, Math.PI / 2]);
        m.add(new T.CylinderGeometry(0.126, 0.126, 0.338, 14), gold, at(bx, y, 0.117), undefined, [0, 0, Math.PI / 2]);
    }
    m.add(new T.CylinderGeometry(0.19, 0.265, 0.31, 16), iron, at(bx, by, 0.54));
    const tower = k.part((b, g) => {
        b.block(gold, [0, 0.22, 0], [0.53, 0.45, 0.72]);
        b.block(ink, [0, 0.56, 0], [0.49, 0.27, 0.61]);
        b.block(blue, [0, 0.57, 0.302], [0.43, 0.19, 0.024]);
        b.block(red, [0, 0.73, 0], [0.55, 0.088, 0.71]);
        for (const s of [-1, 1]) {
            g.block(white, [s * 0.17, 0.32, 0.367], [0.086, 0.06, 0.02]);
            b.block(blue, [s * 0.24, 0.56, 0], [0.036, 0.203, 0.47]);
            b.stick(gold, [s * 0.166, 0.73, -0.12], [s * 0.064, 1.91, 0], 0.062);
            b.stick(iron, [s * 0.198, 0.71, 0.21], [s * 0.084, 1.88, 0], 0.027);
        }
        for (let i = 0; i < 5; i++) b.block(ink, [0, 0.104 + i * 0.044, 0.364], [0.28, 0.02, 0.012]);
        b.add(new T.CylinderGeometry(0.157, 0.14, 0.28, 12), red, [0, 1.87, 0]);
    }, at(bx, by, 0.69));
    // A sliding lattice jib. Its tip follows the cable rather than a fixed-radius arc.
    const arm = k.part((b) => {
        for (const s of [-1, 1]) {
            b.block(gold, [0, s * 0.087, 0.5], [0.149, 0.052, 1]);
            for (let j = 0; j < 11; j++) b.block(j % 2 ? red : gold, [s * 0.058, 0, (j + 0.5) / 11], [0.028, 0.2, 0.017], [j % 2 ? 0.4 : -0.4, 0, 0]);
        }
    }, at(bx, by, top));
    const pulley = k.part((b) => {
        b.block(ink, [0, 0, 0], [0.19, 0.24, 0.19]);
        b.add(new T.CylinderGeometry(0.116, 0.116, 0.21, 16), gold, [0, 0, 0], undefined, [0, 0, Math.PI / 2]);
        b.add(new T.CylinderGeometry(0.055, 0.055, 0.224, 10), red, [0, 0, 0], undefined, [0, 0, Math.PI / 2]);
    });
    const cable = k.part((b) => {
        for (const s of [-1, 1]) b.stick(ink, [0.035 * s, 0, 0], [0.035 * s, -1, 0], 0.012);
    });
    const lamp = k.part((b) => {
        b.stick(ink, [0, 0.396, 0], [0, 0, 0], 0.034);
        b.add(new T.CylinderGeometry(0.288, 0.288, 0.089, 12), ink, [0, 0, 0], undefined, [Math.PI / 2, 0, 0]);
        b.add(new T.TorusGeometry(0.27, 0.018, 6, 24), white, [0, 0, 0.046]);
    });
    const arrow = k.part((_, g) => {
        g.block(white, [0, -0.053, 0.061], [0.092, 0.294, 0.018]);
        for (const s of [-1, 1]) g.block(white, [0.072 * s, 0.095, 0.061], [0.093, 0.245, 0.021], [0, 0, s * 0.785]);
    });
    const lights = ['#52ff6a', '#ffdc24', '#ff4127'].map((c) => new T.Color(c));
    const tint = (arrow.children[0] as T.Mesh).geometry.getAttribute('color');
    let shown = -1;
    const drum = k.part(magnet);
    const brows = [-1, 1].map(() => k.part((b) => b.block(ink, [0, 0, 0], [0.147, 0.03, 0.041])));
    const eyes = k.part((b) => {
        for (const s of [-1, 1]) {
            b.oval(ink, [s * 0.078, 0, 0], [0.027, 0.036, 0.016]);
            b.oval(white, [s * 0.078 - 0.01, 0.013, 0.015], [0.009, 0.009, 0.005]);
        }
    });
    drum.add(eyes, ...brows);
    const needle = k.part((b) => b.block(red, [0, 0.044, 0], [0.012, 0.094, 0.009]));
    const pieces = cargo(k);
    const field = k.part((_, b) => {
        for (const s of [-1, 1]) b.stick('#85fdff', [s * 0.058, 0, 0], [s * 0.021, -0.07, 0], 0.005);
    });
    const ride = k.hole.rides![0]!;
    const pool = k.pool(0.64, 2.21, 0.24, '#ffd83b');
    k.when('magnet', () => {
        k.sound.hiss(0.055, 0.32, 3200, 2);
        k.sound.tone(184, 0.09, 0.37, 'square', 0, 0.53);
        k.sound.tone(77, 3.88, 0.15, 'triangle', 0, 1.32);
        for (const hz of [1330, 1996]) k.sound.tone(hz, 0.65, 0.075, 'sine', 0.22, 0.99);
        k.fx.sparks(at(0.64, 2.21, 0.52), { n: 14, colours: [gold, white], speed: 1.28 });
        k.fx.flash(at(0.64, 2.21, 0.6), '#ffc44d', 0.17);
    });
    k.when('magnet:end', (e) => {
        k.sound.tone(118, 0.17, 0.34, 'triangle', 0, 0.45);
        k.fx.ring(at(e.x, e.y, e.z), white, 0.19);
    });
    k.each((n) => {
        const t = n.on('magnet'), end = n.on('magnet:end');
        const distance = Math.hypot(n.ball.x - 0.64, n.ball.y - 2.21);
        const caught = t >= 0 && end < 0;
        // The slow putt takes 1.82 s. Freeze the prediction at the stroke, then use the real pickup.
        const choice = turnOf(ride.ways.length, ride.every, t >= 0 ? n.t - t : n.t - Math.max(0, n.since) + 1.82);
        if (shown !== choice) {
            shown = choice;
            const c = lights[choice]!;
            for (let j = 0; j < tint.count; j++) tint.setXYZ(j, c.r, c.g, c.b);
            tint.needsUpdate = true;
            arrow.rotation.z = [0, 1.57, -1.57][choice]!;
        }
        plate.position.y = 0.46 - 0.009 * clamp(2 - distance * 10);
        pool.material.opacity = 0.12 + 0.22 * clamp(1 - distance);
        const sway = caught && !n.calm ? Math.sin(t * 5.7) * 0.056 : 0;
        const x = t < 0 ? 0.64 : n.ball.x + sway, y = t < 0 ? 2.21 : n.ball.y;
        const bottom = t < 0 ? 0.958 - 0.102 * clamp(1 - distance * 2.1) :
            Math.max(n.ball.z + 0.127 + 0.181 * clamp(1 - t * 5), 1.37 * clamp(t - 1)) + clamp(end * 2) * 0.38;
        const yaw = Math.atan2(x - bx, by - y);
        tower.rotation.y = yaw;
        arm.rotation.y = pulley.rotation.y = yaw;
        arm.scale.z = Math.hypot(x - bx, y - by);
        pulley.position.set(x, top, -y);
        cable.position.copy(pulley.position);
        cable.scale.y = top - bottom - 0.35;
        const slide = 0.44 + clamp(t * 1.7) * 0.32;
        lamp.position.set(x + (bx - x) * slide, top - 0.39, -y + (y - by) * slide);
        lamp.rotation.y = -0.29;
        arrow.position.copy(lamp.position);
        arrow.rotation.y = -0.29;
        drum.position.set(x, bottom, -y);
        drum.rotation.set(0, -0.39, -sway * 1.5);
        // A proud lift of both eyebrows, a lopsided shrug, or a guilty glance away.
        const react = clamp((t - 2.64) * 2.4);
        eyes.position.set(choice === 2 ? -0.035 * react : 0, 0.19 + (choice === 0 ? 0.02 : 0.008) * react, 0.281);
        for (const [j, brow] of brows.entries()) {
            const s = j * 2 - 1;
            const rise = choice === 0 ? 0.03 : choice === 1 ? s * 0.036 : -0.009;
            brow.position.set(s * 0.092, 0.277 + react * rise, 0.268);
            brow.rotation.z = s * (0.264 - react * (choice === 2 ? 0.67 : 0.39));
        }
        field.position.set(n.ball.x, bottom, -n.ball.y);
        field.visible = caught && n.ball.z > 0.55 && bottom - n.ball.z < 0.134;
        needle.position.set(-0.102, 0.326, 0.254).applyQuaternion(drum.quaternion).add(drum.position);
        needle.rotation.set(0, -0.39, 1.15 - clamp(1 - distance) * 2.1 + (n.calm ? 0 : 0.08 * Math.sin(31 * n.t)));
        pieces(t, t < 0 ? 0 : k.carried('magnet', t, choice), choice, x, bottom, y, n.calm);
    });
}

function magnet(b: Model, g: Model) {
    for (const [r, h, z, c] of [[0.263, 0.045, 0.024, iron], [0.26, 0.041, 0.066, gold],
        [0.244, 0.215, 0.188, red], [0.257, 0.049, 0.307, ink], [0.192, 0.05, 0.35, gold]] as const)
        b.add(new T.CylinderGeometry(r, r, h, 22), c, [0, z, 0]);
    for (let j = 0; j < 12; j++) {
        const a = j * tau / 12;
        b.block(ink, [0.256 * Math.sin(a), 0.065, 0.256 * Math.cos(a)], [0.063, 0.043, 0.017], [0, a, 0.31]);
    }
    for (const s of [-1, 1]) {
        b.oval(ink, [s * 0.09, 0.207, 0.229], [0.083, 0.082, 0.048], undefined, 1);
        g.oval(white, [s * 0.09, 0.207, 0.238], [0.073, 0.07, 0.047], undefined, 1);
        b.oval(gold, [s * 0.241, 0.199, 0], [0.047, 0.087, 0.083]);
    }
    b.block(ink, [0, 0.116, 0.245], [0.08, 0.017, 0.01]);
    b.add(new T.CylinderGeometry(0.073, 0.073, 0.04, 14), ink, [-0.102, 0.35, 0.211], undefined, [Math.PI / 2, 0, 0]);
    b.add(new T.CylinderGeometry(0.061, 0.061, 0.042, 14), white, [-0.102, 0.35, 0.213], undefined, [Math.PI / 2, 0, 0]);
}

// A spoon, a spring, a bolt, a lid and a bicycle bell. The pan loses its grip over the pit.
function cargo(k: Kit) {
    const load = [
        k.part((b) => {
            b.oval(white, [0, 0, 0.064], [0.037, 0.012, 0.055], undefined, 1);
            b.stick(alloy, [0, 0, 0.03], [0, 0, -0.117], 0.011);
        }),
        k.part((b) => {
            const helix = new T.CatmullRomCurve3(Array.from({ length: 41 }, (_, i) =>
                new T.Vector3((i - 20) * 0.004, 0.018 * Math.sin(i * 0.81), 0.018 * Math.cos(i * 0.81))));
            b.add(new T.TubeGeometry(helix, 52, 0.006, 5), gold, [0, 0, 0]);
        }),
        k.part((b) => {
            b.add(new T.CylinderGeometry(0.03, 0.03, 0.027, 6), alloy, [0, 0, -0.043], undefined, [1.57, 0, 0]);
            b.stick(iron, [0, 0, -0.044], [0, 0, 0.066], 0.017);
        }),
        k.part((b) => {
            b.add(new T.CylinderGeometry(0.061, 0.061, 0.016, 14), teal, [0, 0, 0]);
            b.add(new T.TorusGeometry(0.047, 0.005, 5, 14), white, [0, 0.008, 0], undefined, [1.57, 0, 0]);
        }),
        k.part((b) => {
            b.oval(gold, [0, 0.005, 0], [0.049, 0.028, 0.049], undefined, 1);
            b.stick(ink, [0, 0, 0], [0.065, 0, 0], 0.008);
            b.oval(red, [0.065, 0, 0], [0.015, 0.015, 0.015]);
        }),
        k.part((b) => {
            b.add(new T.CylinderGeometry(0.122, 0.105, 0.025, 18), red, [0, 0, 0]);
            b.add(new T.TorusGeometry(0.115, 0.008, 6, 20), alloy, [0, 0.019, 0], undefined, [1.57, 0, 0]);
            b.add(new T.CylinderGeometry(0.114, 0.114, 0.006, 18), ink, [0, 0.015, 0]);
            b.stick(iron, [0, 0, 0.09], [0, 0, 0.18], 0.012);
            b.stick(gold, [0, 0, 0.16], [0, 0, 0.363], 0.029);
        }),
    ];
    const shelf = new T.Vector3(1.979, 0.624, -2.046);
    let clang = false, landed = false;
    return (t: number, f: number, choice: number, x: number, h: number, y: number, calm: boolean) => {
        if (t > 2.45 && !clang) {
            k.sound.hiss(0.13, 0.19, 1570, 4);
            k.sound.tone(379, 0.54, 0.22, 'triangle', 0, 0.77);
            k.fx.sparks(k.at(0.62, 3.91, 0.12), { n: 17, colours: [gold, red] });
        }
        clang = t > 2.45;
        if (f > 0.945 && !landed) {
            for (let j = 0; j < 5; j++) k.sound.tone(470 + (j % 3) * 220, 0.18, 0.083, 'triangle', j * 0.063, 0.73);
        }
        landed = f > 0.945;
        for (const [i, obj] of load.entries()) {
            const pan = i === 5, a = pan ? 0.3 - 1.24 * clamp(t * 7) : i * tau / 6;
            const up = clamp(t * 9 - i * 0.12), radius = (pan ? 0.442 : 0.284) * (1 - 0.18 * up);
            const drop = pan ? clamp((t - 1.91) / 0.55) : clamp((f - 0.91 - 0.003 * i) / 0.073);
            const dx = Math.cos(a) * radius, dz = Math.sin(a) * radius;
            const tx = pan ? 0.62 : choice === 1 ? -1.32 : 1.61;
            const ty = pan ? 3.91 : choice === 2 ? 5.85 : 6.46;
            obj.position.set(x + dx + (tx - x - dx * 0.6) * drop,
                0.465 + (h - 0.488) * up + (pan ? 0.09 - h : 0.58 - h) * drop * drop,
                -y + dz + (y - ty - dz * 0.6) * drop);
            if (pan) {
                // Stored on the red fridge, never over the pit or on the ball's floor.
                obj.position.lerp(shelf, 1 - up);
                obj.position.y += 0.52 * up * (1 - up);
                obj.rotation.set(1.11 * drop, -0.07 + 1.64 * up, 0);
            } else obj.rotation.set(calm ? 0 : up * (0.18 + i * 0.041) + drop * tau, a + up * 1.3, 0);
            obj.visible = !pan || drop < 1;
        }
    };
}

function yard(k: Kit) {
    const { still: m, at } = k;
    const paint = [teal, red, white, blue, gold];
    // Tied bales of flattened sheet metal under the slabs. Leave the pit's open lip clear.
    for (const deck of k.hole.decks!) {
        if (deck.id === 'pit' || deck.id === 'rail') continue;
        const ring = deck.ring;
        for (const [j, [x, y]] of ring.entries()) {
            if (deck.open?.includes(j)) continue;
            const [u, v] = ring[(j + 1) % ring.length]!, yaw = Math.atan2(v - y, u - x);
            const length = Math.hypot(u - x, v - y), count = Math.ceil(length / 0.51);
            const dx = (u - x) / length, dy = (v - y) / length, w = length / count;
            const depth = deck.id === 'ramp' || y < 0.3 ? 0.106 : 0.154;
            for (let i = 0; i < count; i++) {
                const px = x + w * (i + 0.5) * dx, py = y + w * (i + 0.5) * dy;
                const z = k.floor(px, py, deck.id), height = (z + 0.09) / 5;
                const place = (a: number, d: number, h: number) => at(px + a * dx + d * dy, py + a * dy - d * dx, h);
                for (let q = 0; q < 5; q++) {
                    const d = depth * (0.73 + 0.1 * Math.sin(i * 5 + q * 2));
                    const colour = deck.id === 'ramp' ? q % 2 ? '#744536' : '#aa6d43' : paint[(i + 3 * j + q * 2) % paint.length]!;
                    m.block(colour, place(0, d / 2, (q + 0.5) * height - 0.088), [w - 0.008, height - 0.005, d], [0, yaw, 0]);
                }
                for (const side of [-1, 1]) {
                    m.block(ink, place(side * w * 0.315, depth * 0.67, z / 2 - 0.05), [0.026, z + 0.1, depth * 0.38], [0, yaw, 0]);
                    m.block(alloy, place(side * w * 0.315, depth * 0.86, z - 0.063), [0.018, 0.018, 0.012], [0, yaw, 0]);
                }
            }
        }
    }

    // Expansion joints and corner bolts in the entrance apron.
    for (const [y, a, b] of [[0.86, -1.05, 1.01], [1.61, -1.49, 1.39], [2.34, -1.81, 1.45]] as const) {
        m.block(iron, at((a + b) / 2, y, 0.461), [b - a, 0.003, 0.012]);
        for (let j = -1; j <= 1; j++) {
            const x = j * 0.79;
            if (y < 2) m.block(iron, at(x, y + 0.361, 0.461), [0.012, 0.003, 0.721]);
            for (const s of [-1, 1]) m.oval(iron, at(x + 0.042 * s, y + 0.046, 0.462), [0.013, 0.004, 0.013]);
        }
    }
    for (let i = 0; i < 5; i++) {
        const d = i * 0.27 + 0.49;
        m.block(white, at(-0.497 * d, 0.55 + 0.868 * d, 0.465), [0.059, 0.004, 0.151], [0, 0.52, 0]);
        for (const s of [-1, 1]) m.block(gold, at(0.36 * d + s * 0.097, 0.55 + 0.933 * d - s * 0.037, 0.465),
            [0.039, 0.004, 0.134], [0, -0.368, 0]);
    }

    // Riveted cross ribs stop just inside the two kerbs, following the height of the ramp.
    const ramp = k.hole.decks![1]!.ring;
    for (let i = 0; i < 23; i++) {
        const y = 2.71 + i * 0.109, edges: number[] = [];
        for (const [j, a] of ramp.entries()) {
            const b = ramp[(j + 1) % ramp.length]!;
            if ((a[1] > y) !== (b[1] > y)) edges.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]));
        }
        const l = Math.min(...edges) + 0.067, r = Math.max(...edges) - 0.067, h = k.floor(l, y, 'ramp');
        m.block(i % 5 ? '#648aa1' : alloy, at((l + r) / 2, y, h + 0.003), [r - l, 0.005, 0.026]);
        for (const x of [l + 0.018, r - 0.018]) {
            m.block(i % 2 ? ink : gold, at(x, y, h + 0.005), [0.069, 0.006, 0.108]);
            m.block(white, at(x, y, h + 0.009), [0.017, 0.006, 0.017], [0, 0.785, 0]);
        }
    }
    // Landing rings are outside the cup's slope except for the green one.
    for (const [i, path] of k.hole.rides![0]!.ways.entries()) {
        const [x, y] = path[path.length - 1]!, c = ['#52ff6a', '#ffdc24', '#ff4127'][i]!;
        for (let j = 0; j < 12; j++) {
            const a = j * tau / 12, px = x + 0.135 * Math.cos(a), py = y + 0.135 * Math.sin(a);
            m.block(ink, at(px, py, k.floor(px, py, 'press') + 0.003), [0.049, 0.005, 0.07], [0, a, 0]);
            k.glow.block(c, at(px, py, k.floor(px, py, 'press') + 0.007), [0.033, 0.005, 0.057], [0, a, 0]);
        }
    }
    conveyor(k);
    salvage(k);
}

function salvage(k: Kit) {
    const { still: m, at } = k;
    const tyre = (x: number, y: number, h: number) => {
        m.add(new T.TorusGeometry(0.209, 0.079, 6, 18), ink, at(x, y, h), undefined, [Math.PI / 2, 0, 0]);
        for (let j = 0; j < 17; j++) {
            const a = j * tau / 17;
            m.block('#344055', at(x + 0.277 * Math.cos(a), y + 0.277 * Math.sin(a), h), [0.026, 0.087, 0.052], [0, a, 0.14]);
        }
    };
    for (let j = 0; j < 4; j++) tyre(-1.81, 1.08, -0.02 + j * 0.15);
    const ginger = '#f48523';
    m.oval(ginger, at(-1.83, 1.1, 0.52), [0.24, 0.142, 0.206], undefined, 1);
    m.oval(white, at(-1.88, 0.96, 0.543), [0.156, 0.055, 0.075], undefined, 1);
    m.oval(ginger, at(-1.72, 0.964, 0.618), [0.137, 0.12, 0.108], undefined, 1);
    for (const s of [-1, 1]) {
        m.oval(white, at(-1.72 + s * 0.026, 0.87, 0.593), [0.04, 0.03, 0.022]);
        m.block(ink, at(-1.72 + s * 0.056, 0.865, 0.633), [0.045, 0.012, 0.015], [0, s * 0.32, s * 0.14]);
        m.stick('#934426', at(-1.91 + s * 0.044, 1.03, 0.63), at(-1.91 + s * 0.044, 1.08, 0.649), 0.015);
    }
    m.oval('#8e3845', at(-1.72, 0.838, 0.604), [0.021, 0.014, 0.014]);
    const ear = (b: Model) => b.add(new T.ConeGeometry(0.062, 0.113, 4), ginger, [0, 0.045, 0]);
    const twitch = k.part(ear, at(-1.641, 0.967, 0.68));
    m.add(new T.ConeGeometry(0.062, 0.113, 4), ginger, at(-1.807, 0.967, 0.72), undefined, [0, 0, 0.37]);

    // Old kitchen appliances, and a radio left playing on the washer.
    for (const [x, y, c] of [[1.63, 0.69, white], [1.971, 1.41, teal], [1.982, 1.99, red]] as const) {
        m.block(c, at(x, y, 0.249), [0.48, 0.69, 0.511]);
        m.block(white, at(x, y - 0.259, 0.509), [0.454, 0.11, 0.018]);
        m.oval(iron, at(x + 0.148, y - 0.273, 0.509), [0.038, 0.038, 0.018]);
        if (c === white) {
            m.add(new T.TorusGeometry(0.154, 0.035, 6, 20), alloy, at(x, y - 0.26, 0.191));
            m.oval(blue, at(x, y - 0.26, 0.191), [0.137, 0.137, 0.059], undefined, 1);
        } else {
            m.block(ink, at(x, y - 0.26, 0.41), [0.472, 0.012, 0.016]);
            m.block(white, at(x - 0.16, y - 0.27, 0.284), [0.041, 0.18, 0.043]);
        }
    }
    m.block(red, at(1.626, 0.641, 0.737), [0.426, 0.288, 0.174]);
    m.block(ink, at(1.626, 0.552, 0.737), [0.389, 0.238, 0.014]);
    m.add(new T.TorusGeometry(0.081, 0.011, 5, 14), alloy, at(1.543, 0.54, 0.737));
    for (let i = 0; i < 5; i++) m.block(iron, at(1.543, 0.534, 0.68 + i * 0.028), [0.117, 0.009, 0.013]);
    m.stick(alloy, at(1.513, 0.68, 0.88), at(1.715, 0.68, 1.154), 0.009);
    k.glow.block(gold, at(1.731, 0.538, 0.791), [0.127, 0.038, 0.012]);
    for (const x of [1.7, 1.774]) m.oval(white, at(x, 0.527, 0.697), [0.032, 0.032, 0.022]);
    let station = 0;
    k.when('wall', (e) => {
        if (e.x < 0.5 || e.y > 1.98) return;
        station = 1 - station;
        const tune = station ? [330, 440, 554, 440] : [659, 494, 392, 330];
        tune.forEach((f, j) => k.sound.tone(f, 0.126, 0.094, 'triangle', j * 0.112));
    });
    k.each((n) => {
        twitch.rotation.z = -0.66 + (n.calm ? 0 : 0.64 * Math.max(0, Math.cos(n.t * 1.9)) ** 16);
    });
    // Stacked wheel rims against the back of the trough, clear of the moving floor.
    for (let j = 0; j < 5; j++) {
        const x = -0.251 + j * 0.374;
        m.add(new T.TorusGeometry(0.134, 0.041, 6, 16), ink, at(x, 4.941, 0.359));
        m.add(new T.TorusGeometry(0.082, 0.019, 5, 14), alloy, at(x, 4.927, 0.359));
        for (let i = 0; i < 3; i++) m.block(j % 2 ? red : gold, at(x, 4.928, 0.359), [0.165, 0.029, 0.022], [0, 0, i * tau / 6]);
    }
    press(k);
}

function press(k: Kit) {
    const { at, still: m } = k;
    const bale = (b: Model) => {
        for (const [j, c] of [blue, teal, white, red, red].entries()) {
            b.block(c, [0, j * 0.066 + 0.033, 0], [0.412 - j % 2 * 0.02, 0.069, 0.427], [0, 0.04 * Math.sin(j * 3.9), 0]);
        }
        for (const s of [-1, 1]) b.block(ink, [s * 0.15, 0.167, 0], [0.03, 0.344, 0.458]);
    };
    const cube = k.part((b) => {
        bale(b);
        for (const s of [-1, 1]) {
            b.oval(white, [s * 0.066, 0.33, 0.141], [0.062, 0.059, 0.057], undefined, 1);
            b.oval(ink, [s * 0.066 + 0.024, 0.358, 0.181], [0.025, 0.029, 0.023]);
        }
        b.block(ink, [0, 0.208, 0.218], [0.17, 0.066, 0.016]);
        b.block(white, [-0.047, 0.228, 0.229], [0.037, 0.031, 0.014]);
    }, at(0.895, 5.635, 0.525));
    const show = k.fade(cube);
    const tongue = k.part((b) => b.oval('#fa6487', [0, 0, 0.068], [0.059, 0.023, 0.111], undefined, 1), at(0.895, 5.416, 0.193 + 0.525));

    // The small baler at the back squeezes a new bale onto the rollers.
    const x = -1.61, y = 7.168;
    m.block(blue, at(x, y, 0.116), [0.72, 0.431, 0.524]);
    for (const s of [-1, 1]) {
        m.block(gold, at(x + 0.299 * s, y, 0.633), [0.087, 0.72, 0.469]);
        m.stick(iron, at(x + 0.29 * s, y - 0.237, 0.357), at(x + 0.29 * s, y - 0.237, 0.952), 0.037);
    }
    m.block(red, at(x, y, 1.018), [0.742, 0.147, 0.51]);
    for (let j = 0; j < 8; j++) m.block(ink, at(x - 0.28 + j * 0.08, y - 0.257, 1.018), [0.046, 0.136, 0.012], [0, 0, -0.33]);
    const piston = k.part((b) => {
        b.block(iron, [0, 0.047, 0], [0.484, 0.094, 0.443]);
        b.add(new T.CylinderGeometry(0.093, 0.093, 0.33, 10), alloy, [0, 0.23, 0]);
    }, at(x, y, 0.85));
    const bundle = k.part(bale, at(x, y, 0.333));
    for (let j = 0; j < 5; j++) m.stick(alloy, at(x - 0.23, y - 0.23 - j * 0.069, 0.291), at(x + 0.23, y - 0.23 - j * 0.069, 0.291), 0.038);
    for (const [px, py] of [[-1.865, 4.837], [2.043, 2.702]] as const) {
        m.block(ink, at(px, py, 0.116), [0.289, 0.43, 0.292]);
        m.stick(iron, at(px, py, 0.22), at(px, py, 1.26), 0.039);
        m.block(ink, at(px, py, 1.223), [0.363, 0.211, 0.12]);
        for (const s of [-1, 1]) k.glow.block('#ffdb91', at(px + s * 0.082, py - 0.067, 1.22), [0.144, 0.148, 0.024]);
    }
    let down = false, laughing = false;
    k.each((n) => {
        const t = n.on('magnet'), redDrop = t > 3.16 && turnOf(3, 1.5, n.t - t) === 2;
        if (redDrop && !laughing) k.sound.tone(261, 0.32, 0.17, 'triangle', 0, 0.42);
        laughing = redDrop;
        tongue.visible = redDrop;
        tongue.scale.z = clamp((t - 3.16) * 5);
        cube.rotation.z = redDrop && !n.calm ? Math.sin(t * 21) * 0.069 : 0;
        show(t < 0 && n.ball.y > 5.76 && n.ball.x > 0.54 && n.ball.x < 1.26 && n.ball.z < 0.93 ? 0.12 : 1);
        const phase = n.calm ? 0 : n.t % 6;
        const squeeze = clamp((phase - 2) * 4) - clamp(phase - 2.6);
        if (!down && squeeze === 1) k.sound.tone(89, 0.21, 0.089, 'triangle', 0, 0.49);
        down = squeeze === 1;
        piston.position.y = 0.866 - 0.19 * squeeze;
        bundle.scale.y = 1 + 0.55 * (1 - clamp((phase - 2) * 4));
        bundle.position.z = -y + 0.318 * clamp(phase - 3.2);
        bundle.position.y = 0.333 - 0.78 * clamp(phase - 5);
    });
}

function conveyor(k: Kit) {
    const { still: m, at } = k;
    // The cleats turn up the same trough as the ball, running to the foot of the lift.
    const slats = k.part((b) => {
        for (let j = 0; j < 12; j++) {
            const y = 2.72 + j * 0.17, z = k.floor(0, y, 'pit');
            for (let i = 0; i < 9; i++) b.block(iron, at(-0.48 + i * 0.23, y, z + 0.003),
                [0.027, 0.007, 0.168], [Math.atan(0.236 * (y - 3.61)), 0, 0]);
        }
    });
    k.each((n) => { slats.position.x = n.calm ? 0 : -(n.t * 0.56 % 0.23); });
    const frames = k.frames('belt', 0.048);
    for (const [i, { p, u, a }] of frames.entries()) {
        if (p.y < 0.19) continue;
        const point = (side: number) => p.clone().addScaledVector(u, -0.061).addScaledVector(a, side).toArray();
        m.stick(i % 2 ? ink : iron, point(-0.108), point(0.108), 0.026);
        if (i % 3 === 0) for (const s of [-1, 1]) m.oval(gold, point(s * 0.105), [0.029, 0.03, 0.029]);
    }
    const bars = k.part((b) => {
        for (let j = 0; j < 10; j++) b.block(white, [0, 0, 0], [0.152, 0.009, 0.024]);
    });
    const pos = (bars.children[0] as T.Mesh).geometry.getAttribute('position') as T.BufferAttribute;
    const base = pos.array.slice(), count = pos.count / 10;
    bars.children[0]!.frustumCulled = false;
    k.each((n) => {
        for (let j = 0; j < 10; j++) {
            const f = 5 + (j + (n.calm ? 0 : n.t * 3.4 % 1)) * (frames.length - 6) / 10;
            const l = Math.floor(f), a = frames[l]!, b = frames[l + 1]!;
            for (let i = 0; i < count; i++) {
                const w = base[i * 3]!, h = base[i * 3 + 1]! - 0.026, s = f - l + base[i * 3 + 2]! / 0.048;
                pos.setXYZ(j * count + i, a.p.x + w * a.a.x + h * a.u.x + s * (b.p.x - a.p.x),
                    a.p.y + w * a.a.y + h * a.u.y + s * (b.p.y - a.p.y),
                    a.p.z + w * a.a.z + h * a.u.z + s * (b.p.z - a.p.z));
            }
        }
        pos.needsUpdate = true;
    });
}
