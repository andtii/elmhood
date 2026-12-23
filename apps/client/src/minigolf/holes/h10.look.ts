import * as T from 'three';
import { look, type Kit, type Now } from '../look.ts';
import { clockOn, into } from '../sim.ts';

const cream = '#fff1be', timber = '#803d2a', gold = '#ffb829', roof = '#176681', red = '#e44233', teal = '#12afac';
const tau = 2 * Math.PI, clamp = (x: number) => Math.min(1, Math.max(0, x));
const caught = (n: Now) => n.on('gust') >= 0 && n.on('gust:end') < 0 && n.since >= 0;

export default look({
    colours: { felt: '#359970', wall: '#24536b', top: '#ffce58', flag: '#ff473e', sign: '#184661', accent: '#ff9236', sky: '#ffbb80' },
    rides: { gust: { as: 'none' }, gutter: { as: 'track', colour: '#f4973d', colour2: '#ffe69a' } },
    teeLift: [0.25, 0.85],
    slow: [{ on: 'gust', after: 0.38, for: 0.56, rate: 0.4 }],
    cuts: [
        { on: 'gutter', for: 2.4, eye: [0.69, 3.42, 3.27], at: [1.46, 4.35, 0.12] },
        { on: 'door', for: 2.45, eye: [-1.41, 3.26, 2.48], at: [-0.71, 5.25, 0.21] },
        { on: 'gust', for: 0.84, eye: [1.32, 1.22, 1.38], at: [1.46, 3.67, 1.04] },
        { on: 'gust', after: 0.84, for: 3.11, eye: [0.08, -2.24, 1.21], follow: true },
        { on: 'gust', after: 3.95, for: 1.85, eye: [1.05, 4.09, 1.37], at: [0.94, 6, 0.43] },
    ],
    build(k) {
        mill(k);
        wind(k);
        miller(k);
        flowers(k);
    },
});

function mill(k: Kit) {
    const { still: m, at } = k;
    // The bridge follows the two oblique edges of the neck.
    for (let i = 0; i < 17; i++) {
        const y = 3.06 + i * 0.09, x = -0.67 - (y - 3.04) / 4;
        m.block(i % 2 ? '#c8793a' : '#e69d4c', at(x, y, 0.198), [0.82, 0.012, 0.087]);
        for (const s of [-1, 1]) m.block(timber, at(x + 0.36 * s, y, 0.204), [0.021, 0.002, 0.021]);
    }
    for (const s of [-1, 1]) {
        for (const [x, y] of [[-0.7, 3.25], [-1, 4.41]] as const) {
            m.block(timber, at(x + s * 0.52, y, 0.39), [0.11, 0.92, 0.13]);
            m.block(gold, at(x + s * 0.52, y, 0.69), [0.14, 0.11, 0.16]);
            m.stick(timber, at(x + s * 0.52, y, 0.49), at(x + s * 0.21, y, 0.8), 0.045);
        }
    }
    const house = k.part((b, light) => {
        b.block(timber, [0, 0, 0], [1.38, 0.11, 1.39]);
        b.block(cream, [0, 0.075, 0], [1.33, 0.07, 1.34]);
        for (let i = 0; i < 7; i++) {
            const r = 0.68 - i * 0.028;
            b.add(new T.CylinderGeometry(r - 0.018, r, 0.113, 8), i % 2 ? '#e65426' : '#f66e2d', [0, 0.155 + i * 0.106, 0], undefined, [0, Math.PI / 8, 0]);
        }
        for (let i = 0; i < 8; i++) {
            const a = i * tau / 8, x = Math.sin(a), z = Math.cos(a);
            b.stick(cream, [0.68 * x, 0.1, 0.68 * z], [0.49 * x, 0.85, 0.49 * z], 0.027);
        }
        for (let i = 0; i < 4; i++) {
            const a = i * tau / 4, x = Math.sin(a), z = Math.cos(a);
            b.block(roof, [0.56 * x, 0.41, 0.56 * z], [0.29, 0.36, 0.068], [0, a, 0]);
            light.block('#ffdb73', [0.6 * x, 0.41, 0.6 * z], [0.225, 0.28, 0.016], [0, a, 0]);
            b.block(cream, [0.62 * x, 0.41, 0.62 * z], [0.025, 0.32, 0.028], [0, a, 0]);
            b.block(cream, [0.62 * x, 0.41, 0.62 * z], [0.26, 0.028, 0.03], [0, a, 0]);
        }
        b.add(new T.CylinderGeometry(0.65, 0.65, 0.07, 12), gold, [0, 0.86, 0]);
        for (let i = 0; i < 4; i++) {
            const r = 0.69 - i * 0.15;
            b.add(new T.CylinderGeometry(r - 0.18, r, 0.15, 12), i % 2 ? roof : '#228da2', [-i * 0.035, 0.96 + i * 0.138, 0]);
        }
        b.oval(gold, [-0.11, 1.48, 0], [0.097, 0.097, 0.097]);
        b.stick(roof, [-0.11, 1.48, 0], [-0.11, 1.74, 0], 0.014);
        b.oval(red, [-0.11, 1.69, 0], [0.104, 0.066, 0.043]);
        b.oval(gold, [-0.025, 1.76, 0], [0.055, 0.06, 0.055]);
        b.oval(red, [-0.029, 1.82, 0], [0.039, 0.028, 0.024]);
        b.oval(gold, [-0.22, 1.73, 0], [0.075, 0.036, 0.03], [0, 0, -0.78]);
        b.stick(timber, [0.17, 0.49, 0.32], [0.17, 0.49, 0.81], 0.082);
    }, at(-0.85, 3.84, 0.8));
    const fade = k.fade(house);
    // The little lookout faces the ball leaving the mill.
    m.block(roof, at(-0.48, 4.41, 0.58), [0.29, 0.29, 0.155]);
    m.block(timber, at(-0.48, 4.41, 0.727), [0.34, 0.052, 0.19]);
    m.block('#392038', at(-0.48, 4.32, 0.58), [0.22, 0.22, 0.035]);
    const mouse = k.part((b) => {
        b.oval('#987766', [0, 0, 0], [0.11, 0.11, 0.105]);
        for (const s of [-1, 1]) {
            b.oval('#ffa8a8', [s * 0.085, 0.08, 0], [0.052, 0.06, 0.04]);
            b.oval('#261934', [s * 0.043, 0.013, 0.09], [0.017, 0.023, 0.015]);
        }
        b.oval('#fc889a', [0, -0.025, 0.11], [0.029, 0.019, 0.021]);
    }, at(-0.48, 4.29, 0.58));
    const mv = k.hole.movers![0]!;
    const shade = k.part((b) => b.oval('#824528', [0, 0, 0], [0.14, 0.001, 0.061]), at(0, 3.08, 0.207));
    const lights: T.Vector3[] = [];
    const blades = k.mover(0, (b) => {
        for (let i = 0; i < 4; i++) {
            const a = i * tau / 4;
            const beam = (x: number, y: number, w: number, h: number, c: string, z = 0) =>
                b.block(c, [x * Math.cos(a) + y * Math.sin(a), x * Math.sin(a) - y * Math.cos(a), z], [w, h, 0.036], [0, 0, a]);
            beam(0, 0.53, 0.06, 1.06, timber);
            beam(0, 0.737, 0.24, 0.69, cream, 0.026);
            beam(0, 1.023, 0.25, 0.126, red, 0.035);
            beam(-0.116, 0.71, 0.029, 0.77, gold, 0.052);
            for (let j = 0; j < 5; j++) {
                const r = 0.43 + j * 0.135;
                beam(0, r, 0.245, 0.018, '#ba572b', 0.052);
                lights.push(new T.Vector3(r * Math.sin(a) - 0.116 * Math.cos(a), -r * Math.cos(a) - 0.116 * Math.sin(a), 0.081));
            }
        }
        b.oval(roof, [0, 0, 0.04], [0.18, 0.18, 0.12], undefined, 1);
        b.oval(gold, [0, 0, 0.13], [0.115, 0.115, 0.07]);
    }, (g, there, n) => {
        // The lowest tip follows the run at the door. The remaining quarter turn is free.
        const t = into(mv, n.t), a = Math.atan(0.53 / 1.09);
        const angle = there ? Math.atan((g.position.x + 0.68) / 1.09) : a + (Math.PI / 2 - 2 * a) * (t - mv.on!) / (mv.period - mv.on!);
        const u = caught(n) && !n.calm ? clamp(n.on('gust') / 4.8) : 0;
        g.rotation.z = angle + tau * (u - Math.sin(tau * u) / tau);
        g.position.set(-0.68, 1.29, -3.08);
        const extension = there ? 1 / Math.cos(angle) - 1 : (1 / Math.cos(a) - 1) * Math.max(0, 1 - Math.min(t - mv.on!, mv.period - t) * 5);
        g.scale.setScalar(1 + extension * (1 - clamp(u * 8)));
        shade.position.x = -0.68 + Math.sin(angle) * 1.09;
        shade.visible = !!there && !u;
    });
    const veil = k.fade(blades);
    const tips = lights.map((v) => v.toArray()), tip = new T.Vector3();
    const row = k.bulbs(tips, { how: 'run', colours: ['#ffcc39', '#fff2a1'], size: 0.079, period: 1.75 });
    k.each((n) => {
        const b = n.ball, inside = b.x < 0 && b.z < 0.55 && b.y > 2.87 && (b.y < 5.88 || (n.on('door') >= 0 && n.on('door') < 3.12));
        fade(inside ? 0.012 : 1);
        blades.updateMatrix();
        for (let i = 0; i < lights.length; i++) tip.copy(lights[i]!).applyMatrix4(blades.matrix).toArray(tips[i]!);
        row.bright = inside ? 0 : 1;
        veil(inside && b.y > 3.13 ? 0.02 : 1);
        house.rotation.z = caught(n) && !n.calm ? -0.074 * Math.sin(Math.PI * clamp(n.on('gust') / 4.8)) : 0;
        mouse.scale.setScalar(Math.max(0.001, n.ease('door', 0.18)));
    });
    k.when('door', () => k.sound.tone(1460, 0.12, 0.12, 'sine', 0, 1.6));
    k.when('sail', () => {
        k.sound.hiss(0.23, 0.25, 460, 3);
        for (const [i, f] of [440, 620, 830, 710].entries()) k.sound.tone(f, i === 3 ? 0.33 : 0.11, 0.11, 'triangle', i * 0.105, 0.83);
    });
}

function wind(k: Kit) {
    const { at, still: m, fx, sound } = k;
    const vent = at(0.92, 3.68, 0.19), gust = k.hole.rides![0]!, clock = gust.clock!;
    m.add(new T.CylinderGeometry(0.39, 0.43, 0.3, 24), roof, vent);
    m.add(new T.CylinderGeometry(0.41, 0.41, 0.06, 24), gold, at(0.92, 3.68, 0.32));
    m.add(new T.CylinderGeometry(0.36, 0.36, 0.03, 24), timber, at(0.92, 3.68, 0.35));
    // The two chevrons predict the gust at the lip, about 0.92 s after a putt.
    const marks = [2.28, 2.51].map((y) => {
        const x = (y - 0.55) * 0.492;
        return k.bulbs(k.row([[x - 0.14, y - 0.04], [x, y + 0.05], [x + 0.045, y - 0.14]], 0.037, 0.012), { colours: ['#ffed86'], size: 0.07 });
    });
    const signal = k.pool(1.09, 2.86, 0.185, '#61fff6');
    const grate = k.part((_b, light) => light.add(new T.CylinderGeometry(0.35, 0.35, 0.015, 24), '#75fff4', [0, 0, 0]), at(0.92, 3.68, 0.374));
    for (let i = -4; i <= 4; i++) m.block(roof, at(0.92 + i * 0.076, 3.68, 0.391), [0.031, 0.024, 2 * Math.sqrt(0.126 - (i * 0.076) ** 2)]);
    const jets = k.part((b) => {
        for (let i = 0; i < 4; i++) {
            const a = i * tau / 4;
            for (let j = 0; j < 9; j++) {
                const f = j / 9;
                b.block(j % 3 ? i % 2 ? '#40e6f4' : '#ffcc27' : cream,
                    [0.28 * Math.sin(a + f), f + 0.05, 0.28 * Math.cos(a + f)], [0.063, 0.127, 0.015], [0, a + f, -0.29]);
            }
        }
    }, at(0.92, 3.68, 0.408));
    const petals = k.part((b) => {
        for (let i = 0; i < 14; i++) {
            const a = i * 2.4, r = 0.24 + i % 5 * 0.041;
            b.oval([gold, teal, '#89edff', cream][i % 4]!, [r * Math.sin(a), (i % 7 - 3) * 0.093, r * Math.cos(a)], [0.019, 0.036, 0.008], [a, a, 0.6]);
        }
    });
    const stack = k.part((b) => {
        for (let i = 0; i < 14; i++) {
            const a = i * 2.4, r = 0.215 * (i % 4) / 3;
            b.oval(i % 2 ? '#dc8c26' : '#ffc538', [r * Math.sin(a), 0.15, r * Math.cos(a)], [0.128, 0.34 - r * 0.45, 0.126], [0, a, r]);
        }
        for (let i = 0; i < 29; i++) {
            const a = i * 2.4;
            b.stick(cream, [0.29 * Math.sin(a), 0, 0.29 * Math.cos(a)], [0.12 * Math.sin(a), 0.39 + 0.07 * Math.cos(5 * a), 0.12 * Math.cos(a)], 0.008);
        }
    }, at(1.71, 6.84, 0.11));
    k.each((n) => {
        const on = clockOn(clock, n.t), t = into(clock, n.t), up = caught(n), b = n.ball;
        const strong = into({ period: gust.every! * 2 }, n.t) < gust.every!;
        const hit = n.t + 0.92;
        marks[0]!.bright = clockOn(clock, hit) ? 1 : 0.09;
        marks[1]!.bright = clockOn(clock, hit) && into({ period: gust.every! * 2 }, hit) < gust.every! ? 1 : 0.09;
        grate.visible = on || up;
        signal.material.opacity = up || on ? strong ? 0.58 : 0.26 : 0;
        jets.visible = !up || n.on('gust') < 1.38 || on;
        jets.scale.y = up || on ? strong ? 0.95 : 0.54 : 0.015 + clamp((t - 5.5) * 2) * (0.25 + 0.12 * Math.sin(t * 22));
        jets.rotation.y = n.calm ? 0 : n.t * 3;
        petals.visible = up || on;
        petals.rotation.y = n.t * (n.calm ? 1 : 5);
        if (up) petals.position.set(...at(b.x, b.y, b.z + 0.04));
        else petals.position.set(...at(0.92, 3.68, 0.8 + 0.28 * jets.scale.y));
        // The last eddy sweeps hay off the bank into the ball's path.
        const sweep = up ? clamp((n.on('gust') - 3.62) / 0.75) : n.ease('gust:end', 0.01, 0.35);
        stack.position.set(...at(1.71 - 0.54 * sweep, 6.84 - 0.71 * sweep, 0.11 + 0.06 * sweep + 0.32 * Math.sin(Math.PI * sweep)));
        stack.scale.y = 1 - 0.96 * (up ? clamp((n.on('gust') - 4.34) / 0.29) : sweep);
        stack.visible = sweep < 0.02 || (up && n.on('gust') < 4.64);
    });
    k.when('gust', () => {
        fx.flash(at(0.92, 3.68, 0.67), '#89ffef', 2, 0.7);
        fx.sparks(at(0.92, 3.68, 0.47), { colours: [cream, teal, gold], n: 28, speed: 1.65 });
        sound.hiss(1.7, 0.27, 1500, 2);
        sound.tone(173, 0.64, 0.09, 'triangle', 0.3, 0.45);
        for (const [i, f] of [392, 523, 784, 1046, 1175, 987, 784, 523].entries()) sound.tone(f, 0.49, 0.075, 'sine', 0.4 + i * 0.56, i < 4 ? 1.32 : 0.78);
    });
    k.when('gust:end', (e) => {
        fx.crumbs(at(e.x, e.y, 0.27), { colours: [gold, cream, '#db8620'], n: 66, size: 0.052, speed: 1.65, life: 0.74 });
        fx.puff(at(e.x, e.y, 0.31), { colours: ['#c7a46d'], n: 7, size: 0.05, life: 0.28 });
        sound.hiss(0.38, 0.29, 740, 3);
        sound.tone(180, 0.22, 0.28, 'triangle', 0, 0.4);
    });
}

function miller(k: Kit) {
    const { at, still: m } = k;
    const x = 1.94, y = 4.76, skin = '#cf7d4a', ink = '#392038';
    for (const s of [-1, 1]) {
        m.oval(timber, at(x + 0.1 * s, y - 0.04, 0.065), [0.09, 0.11, 0.14]);
        m.stick(roof, at(x + 0.1 * s, y, 0.09), at(x + 0.08 * s, y, 0.32), 0.074);
        m.stick(teal, at(x + 0.12 * s, y, 0.48), at(x + 0.29 * s, y - 0.05, 0.64), 0.066);
        m.oval(skin, at(x + 0.3 * s, y - 0.05, 0.69), [0.072, 0.093, 0.076]);
        m.oval(skin, at(x + 0.245 * s, y - 0.094, 0.7), [0.038, 0.054, 0.042]);
    }
    m.oval(teal, at(x, y, 0.395), [0.217, 0.244, 0.19], undefined, 1);
    m.block(cream, at(x, y - 0.166, 0.39), [0.21, 0.245, 0.052]);
    m.oval(red, at(x, y, 0.57), [0.2, 0.06, 0.18]);
    const head = k.part((b) => {
        b.oval(skin, [0, 0, 0], [0.214, 0.216, 0.19], undefined, 1);
        for (const s of [-1, 1]) {
            b.oval(skin, [s * 0.21, 0, 0], [0.051, 0.067, 0.05]);
            b.oval('#ffffff', [s * 0.074, 0.034, 0.166], [0.057, 0.069, 0.035]);
            b.oval(ink, [s * 0.069, 0.048, 0.199], [0.024, 0.031, 0.014]);
            b.oval(cream, [s * 0.145, -0.095, 0.106], [0.058, 0.091, 0.059]);
        }
        b.oval(cream, [0, -0.155, 0.094], [0.159, 0.121, 0.099], undefined, 1);
        b.oval(ink, [0, -0.119, 0.187], [0.05, 0.066, 0.016]);
        b.oval('#ffa273', [0, -0.037, 0.197], [0.065, 0.047, 0.066]);
    }, at(x, y, 0.81));
    const hat = k.part((b) => {
        b.add(new T.CylinderGeometry(0.266, 0.254, 0.039, 20), gold, [0, 0, 0]);
        b.add(new T.CylinderGeometry(0.148, 0.207, 0.15, 20), '#ffcd5c', [0, 0.086, 0]);
        b.add(new T.CylinderGeometry(0.193, 0.214, 0.053, 20), red, [0, 0.049, 0]);
    });
    k.each((n) => {
        const b = n.ball, u = caught(n) ? clamp((n.on('gust') - 0.34) * 1.91) * clamp((4.52 - n.on('gust')) * 1.8) : 0;
        head.rotation.y = Math.max(-0.88, Math.min(0.88, Math.atan2(b.x - x, Math.max(0.4, y - b.y))));
        head.rotation.x = -clamp(b.z - 0.35) * 0.58;
        const a = u * 0.5;
        hat.position.set(...at(x + (b.x + 0.4 - x) * u, y + (b.y + 0.11 - y) * u, 0.96 + (b.z - 0.84) * u + 0.24 * Math.sin(Math.PI * u)));
        hat.rotation.set(head.rotation.x * (1 - u), 0, a * Math.sin(n.t * 6));
    });
}

function flowers(k: Kit) {
    const { still: m, at } = k;
    for (const [x, y, w, l] of [[-1.81, 3.8, 0.52, 1.3], [0.21, 3.76, 0.6, 1.05], [2.05, 4.2, 0.264, 1.08]] as const) {
        m.oval('#578630', at(x, y, -0.025), [w, 0.096, l], undefined, 1);
    }
    const beds = [-1.76, 0.21, 2.04].map((x, i) => {
        const bed = k.part((b) => {
            for (let j = 0; j < 22; j++) {
                const dx = (j % 3 - 1) * (i === 2 ? 0.122 : 0.172) + 0.028 * Math.cos(j), dz = 0.18 * (Math.floor(j / 3) - 3) + 0.05 * Math.sin(j);
                const h = 0.18 + 0.134 * (0.5 + 0.5 * Math.cos(4 * j + i));
                b.stick('#377f38', [dx, 0, dz], [dx, h, dz], 0.013);
                b.oval('#80bc36', [dx + 0.041, h / 2, dz], [0.034, 0.115, 0.024], [0, 0, -0.53]);
                const c = ['#ff4366', '#ffd537', '#ff6935', '#ff99cf'][Math.floor(j / 3 + i) % 4]!;
                b.oval(c, [dx, h, dz], [0.083, 0.095, 0.077]);
                for (const s of [-1, 1]) b.oval(c, [dx + s * 0.041, h + 0.038, dz], [0.036, 0.078, 0.052], [0, 0, -s * 0.38]);
            }
        }, at(x, 3.81, 0.026));
        return bed;
    });
    k.each((n) => {
        for (const b of beds) {
            const dx = b.position.x - n.ball.x;
            b.rotation.z = n.calm ? 0 : -Math.sign(dx) * 0.38 * clamp(1.3 - Math.hypot(dx, n.ball.y - 3.81));
        }
    });
}
