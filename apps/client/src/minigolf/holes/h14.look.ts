import * as T from 'three';
import type { Model } from '../../world/model.ts';
import { look, type Kit } from '../look.ts';
import { turnOf } from '../sim.ts';

const ink = '#152638', iron = '#415370', alloy = '#a4bfd0', white = '#fff6db';
const gold = '#ffae16', red = '#ee462b', teal = '#0c999a', blue = '#19577e';
const tau = 2 * Math.PI, clamp = (x: number) => Math.min(1, Math.max(0, x));

export default look({
    colours: { felt: '#9eafb5', wall: '#24465b', top: '#ffac28', flag: '#fb443d', sign: '#243a44', accent: gold, sky: '#614479' },
    decks: { pit: { felt: ink }, ramp: { felt: '#497790', top: white }, press: { felt: '#76b4aa' } },
    teeLift: [1.32, 0.71],
    rides: { magnet: { as: 'none' }, belt: { as: 'track', colour: gold, colour2: ink, legs: false } },
    cuts: [
        { on: 'magnet', eye: [-0.67, -1.73, 0.22], follow: true, for: 3.64 },
        { on: 'magnet', after: 3.64, eye: [0.2, 3.78, 3.12], at: [0.36, 6.15, 0.72], for: 1.7 },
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
        k.fx.flash(at(0.64, 2.21, 0.6), '#ffc44d', 0.43);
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
        pool.material.opacity = 0.12 + 0.58 * clamp(1 - distance);
        const sway = caught && !n.calm ? Math.sin(t * 5.7) * 0.056 : 0;
        const x = t < 0 ? 0.64 : n.ball.x + sway, y = t < 0 ? 2.21 : n.ball.y;
        const bottom = t < 0 ? 0.883 - 0.15 * clamp(1 - distance * 2.1) :
            Math.max(n.ball.z + 0.127, 1.37 * clamp(t - 1)) + clamp(end * 2) * 0.38;
        const yaw = Math.atan2(x - bx, by - y);
        tower.rotation.y = yaw;
        arm.rotation.y = pulley.rotation.y = yaw;
        arm.scale.z = Math.hypot(x - bx, y - by);
        pulley.position.set(x, top, -y);
        cable.position.copy(pulley.position);
        cable.scale.y = top - bottom - 0.35;
        const slide = 0.24 + clamp(t * 1.7) * 0.52;
        lamp.position.set(x + (bx - x) * slide, top - 0.39, -y + (y - by) * slide);
        lamp.rotation.y = -0.29;
        arrow.position.copy(lamp.position);
        arrow.rotation.y = -0.29;
        drum.position.set(x, bottom, -y);
        drum.rotation.set(0, -0.39, -sway * 1.5);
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
        b.oval(ink, [s * 0.078, 0.19, 0.281], [0.027, 0.036, 0.016]);
        g.oval(white, [s * 0.078 - 0.01, 0.203, 0.296], [0.009, 0.009, 0.005]);
        b.block(ink, [s * 0.092, 0.277, 0.268], [0.147, 0.03, 0.041], [0, 0, s * 0.264]);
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
            b.add(new T.CylinderGeometry(0.114, 0.114, 0.006, 18), ink, [0, 0.015, 0]);
            b.stick(iron, [0, 0, 0.09], [0, 0, 0.18], 0.012);
            b.stick(gold, [0, 0, 0.16], [0, 0, 0.33], 0.02);
        }),
    ];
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
            const a = i * tau / 6, pan = i === 5;
            const up = clamp(t * 9 - i * 0.12), radius = (pan ? 0.371 : 0.284) * (1 - 0.18 * up);
            const drop = pan ? clamp((t - 1.91) / 0.55) : clamp((f - 0.91 - 0.003 * i) / 0.073);
            const dx = Math.cos(a) * radius, dz = Math.sin(a) * radius;
            const tx = pan ? 0.62 : choice === 1 ? -1.32 : 1.61;
            const ty = pan ? 3.91 : choice === 2 ? 5.85 : 6.46;
            obj.position.set(x + dx + (tx - x - dx * 0.6) * drop,
                0.465 + (h - 0.488) * up + (pan ? 0.09 - h : 0.58 - h) * drop * drop,
                -y + dz + (y - ty - dz * 0.6) * drop);
            obj.rotation.set(calm ? 0 : up * (0.18 + i * 0.041) + drop * tau, a + up * 1.3, 0);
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

function salvage(_k: Kit) {}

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
