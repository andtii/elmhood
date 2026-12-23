import { clockOn } from '../sim.ts';
import { CylinderGeometry, TorusGeometry } from 'three';
import { look, type Kit } from '../look.ts';

const ink = '#102441', blue = '#026192', aqua = '#11d7d4', pink = '#ff2678', lemon = '#ffcb21', pearl = '#efffff';
const sky = '#83eaff', suds = [pearl, sky, '#c6faff', '#ffcdef'];

function wash(k: Kit) {
    const { at, still: m, glow, sound, fx } = k;
    // The open cabinet sits below the belt. The brushes slide on the two slots in its lid.
    m.block(ink, at(0.17, 2.15, 0), [1.04, 0.22, 0.77]);
    m.block(aqua, at(0.17, 2.15, 0.118), [1.05, 0.018, 0.78]);
    for (const side of [-1, 1]) {
        const y = 2.15 + side * 0.37;
        k.glass.block('#bdefff', at(0.17, y, 0.29), [1, 0.32, 0.012]);
        for (const x of [-0.32, 0.66]) {
            m.block(blue, at(x, y, 0.29), [0.048, 0.34, 0.046]);
            m.block(lemon, at(x, y, 0.465), [0.053, 0.044, 0.053]);
        }
        m.block(aqua, at(0.17, y, 0.45), [0.96, 0.018, 0.022]);
        const bulbs = k.bulbs(Array.from({ length: 16 }, (_, i) => at(-0.28 + i * 0.06, y, 0.465)), { colours: [pearl, lemon], size: 0.068, period: 0.72 });
        m.block(ink, at(0.035, 2.15 + side * 0.21, 0.128), [0.055, 0.003, 0.22]);
        const brush = k.part((b) => {
            b.stick(blue, [0, 0, 0], [0, 0.29, 0], 0.024);
            // Stagger the tufts to make the spiral travel as the spindle turns.
            for (let j = 0; j < 8; j++) {
                const c = j % 4 < 2 ? pink : pearl, h = 0.043 + j * 0.03;
                b.add(new CylinderGeometry(0.084, 0.089, 0.031, 18), c, [0, h, 0]);
                for (let i = 0; i < 16; i++) {
                    const a = i * Math.PI / 8 + j * 0.14;
                    b.block(i % 4 ? c : j % 4 < 2 ? '#be1054' : sky, [0.088 * Math.cos(a), h, -0.088 * Math.sin(a)], [0.047, 0.026, 0.033], [0, a + 0.22, 0]);
                }
            }
            b.add(new CylinderGeometry(0.065, 0.086, 0.02, 20), lemon, [0, 0.284, 0]);
            b.block(ink, [0, 0.296, 0], [0.075, 0.008, 0.015]);
        }, at(0.035, 2.15, 0.129));
        if (side < 0) brush.scale.y = 0.82;
        k.each((n) => {
            const t = n.on('wash'), close = Math.max(0, Math.min(1, (t - 0.64) * 2, (2.66 - t) * 2));
            brush.position.z = -2.15 - side * (0.245 - close * 0.079);
            brush.rotation.y = side * (n.calm ? 0 : (10 * Math.max(0, Math.min(2.1, t - 0.55)) + 15 * Math.max(0, Math.min(0.88, t - 1.22))));
            bulbs.how = t > 3.35 && t < 5.2 ? 'run' : 'on';
            bulbs.bright = t >= 0 && t < 5.2 ? 1 : 0.22;
        });
    }

    // Soap reservoir, shower rose and the fan at the dry end.
    m.add(new CylinderGeometry(0.065, 0.08, 0.25, 16), pink, at(-0.218, 2.39, 0.255));
    m.add(new CylinderGeometry(0.04, 0.061, 0.05, 16), pearl, at(-0.218, 2.39, 0.405));
    m.stick(lemon, at(-0.218, 2.39, 0.415), at(-0.218, 2.25, 0.415), 0.019);
    m.stick(blue, at(0.34, 2.46, 0.12), at(0.34, 2.46, 0.52), 0.021);
    m.stick(blue, at(0.34, 2.46, 0.52), at(0.34, 2.24, 0.52), 0.021);
    m.add(new CylinderGeometry(0.038, 0.084, 0.052, 20), aqua, at(0.34, 2.24, 0.495));
    glow.add(new TorusGeometry(0.077, 0.007, 6, 24), sky, at(0.34, 2.24, 0.469), undefined, [Math.PI / 2, 0, 0]);
    m.block(blue, at(0.556, 2.41, 0.216), [0.12, 0.11, 0.18]);
    m.add(new CylinderGeometry(0.105, 0.11, 0.1, 24), ink, at(0.556, 2.41, 0.35), undefined, [Math.PI / 2, 0, 0]);
    m.add(new TorusGeometry(0.108, 0.019, 8, 24), lemon, at(0.556, 2.35, 0.35));
    const fan = k.part((b) => {
        for (let i = 0; i < 5; i++) {
            const a = i * 2 * Math.PI / 5;
            b.oval(aqua, [0.055 * Math.cos(a), 0.055 * Math.sin(a), 0], [0.035, 0.015, 0.009], [0, 0, a + 0.52]);
        }
        b.oval(lemon, [0, 0, 0.01], [0.024, 0.024, 0.015]);
    }, at(0.556, 2.35, 0.35));

    // Fine jets behind the ball break up into drops on the belt.
    const jets = k.part((_, light) => {
        for (let i = -3; i <= 3; i++) {
            light.stick(i % 2 ? sky : pearl, [i * 0.018, 0, 0], [i * 0.031, -0.265, 0.049], 0.003);
        }
    }, at(0.34, 2.24, 0.465));
    for (let i = 0; i < 10; i++) {
        const [x, h, z] = k.along('wash', 0.165 + i * 0.064).at;
        m.block(ink, [x, (h + 0.106) / 2, z], [0.07, h - 0.136, 0.134]);
    }
    const foam = [3, 7, 11].map((count, row) => k.part((b) => {
        for (let i = 0; i < count; i++) {
            const r = 0.022 + (i % 3) * 0.007;
            const x = -0.079 - (i % (row + 3)) * 0.032;
            const y = 0.022 + row * 0.031 + Math.floor(i / 5) * 0.019, z = -0.035 * Math.sin(i * 2.4 + row);
            b.oval(suds[i % 3]!, [x, y, z], [r, r, r], undefined, 1);
            b.oval(pearl, [x - r * 0.25, y + r * 0.81, z + r * 0.45], [0.008, 0.006, 0.007]);
        }
    }));
    const gleam = k.part((_, light) => {
        for (const a of [0, Math.PI / 2]) light.oval(pearl, [0, 0, 0], [0.034, 0.006, 0.006], [0, a + 0.3, 0]);
    });
    k.when('wash', () => {
        sound.hiss(0.78, 0.16, 1100, 1.4);
        for (let i = 0; i < 6; i++) sound.tone(470 + (i % 3) * 170, 0.12, 0.08, 'sine', 0.3 + i * 0.11, 1.8);
        sound.tone(98, 1.65, 0.065, 'triangle', 0.68, 2.6);
        sound.hiss(1.05, 0.22, 4300, 1.1, 2.08);
        sound.hiss(0.82, 0.34, 640, 0.7, 3.37);
    });
    k.when('wash:end', (e) => {
        sound.tone(1318, 0.4, 0.16, 'sine');
        sound.tone(1976, 0.64, 0.11, 'sine', 0.08);
        fx.flash(at(e.x, e.y, e.z + 0.18), lemon, 0.45, 0.44);
    });
    let last = -1;
    k.each((n) => {
        const t = n.on('wash'), end = n.on('wash:end');
        jets.visible = t >= 2.1 && t < 3.28;
        jets.scale.y = n.calm ? 1 : Math.max(0, Math.min(1, (t - 2.1) * 9, (3.28 - t) * 9));
        const star = t > 3.42 && t < 7.6 && n.since >= 0;
        gleam.visible = star;
        if (star) {
            gleam.position.set(n.ball.x - 0.022, n.ball.z + 0.068, -n.ball.y);
            gleam.scale.setScalar(n.calm ? 0.7 : 0.72 + 0.47 * Math.sin(17 * t));
        }
        for (let i = 0; i < foam.length; i++) {
            const heap = foam[i]!, start = 0.22 + 0.44 * i, pop = i === 2 ? 2.78 : i === 1 ? 3.07 : 3.42;
            heap.visible = t > start && t < pop;
            if (heap.visible) {
                heap.position.set(...k.along('wash', k.carried('wash', t)).at);
                heap.scale.setScalar(Math.min(1, (t - start) * 3, (pop - t) * 12));
            }
            if (!n.calm && last < pop && t >= pop && i > 0) fx.drops(at(n.ball.x - 0.1, 2.15, 0.27), { n: 18, colours: suds, speed: 1, life: 0.34 });
        }
        fan.rotation.z = n.calm ? 0 : -20 * Math.max(0, Math.min(1, t - 3.1));
        if (t >= 0 && !n.calm) {
            if (t > 2.06 && t < 3.16 && Math.floor(t * 22) !== Math.floor(last * 22))
                fx.drops(at(0.34, 2.19, 0.214), { n: 12, speed: 1.24, life: 0.28, size: 0.023, spread: 0.82 });
            if (last < 3.42 && t >= 3.42) {
                fx.puff(at(0.38, 2.15, 0.24), { n: 17, colours: suds, speed: 1.5, size: 0.046, life: 0.84, way: [-0.6, 0.4, 0.2], spread: 1.2 });
                fx.sparks(at(0.38, 2.15, 0.24), { colours: suds, n: 68, size: 0.033, life: 1.2, speed: 2.3, spread: 0.87 });
                fx.flash(at(0.47, 2.18, 0.42), sky, 0.25, 0.35);
            }
            if (end >= 0 && end < 3 && Math.floor(t * 13) !== Math.floor(last * 13))
                fx.sparks(at(n.ball.x, n.ball.y, n.ball.z + 0.05), { n: 5, size: 0.035, speed: 0.95, life: 0.32, colours: [pearl, lemon] });
        }
        last = t;
    });
}

export default look({
    colours: { felt: '#009999', wall: ink, top: lemon, flag: pink, sign: blue, accent: pink, sky: '#6869aa' },
    rides: { wash: { as: 'track', colour: blue, colour2: lemon, legs: false } },
    cuts: [
        { on: 'wash', for: 3.26, eye: [0.018, -0.195, 0.835], follow: true },
        { on: 'wash', after: 3.26, for: 1.52, eye: [0.1, -0.52, 0.66], follow: true },
        { on: 'wash', after: 4.78, for: 2.3, eye: [1.38, 0.12, 1.46], at: [1.36, 1.24, 0] },
    ],
    build(k) {
        wash(k);
        entry(k);
        road(k);
        supplies(k);
    },
});

// A putt takes six tenths to reach the slot. The sign answers "hit now?";
// the arm itself follows the actual gate, hinged at its near end.
function entry(k: Kit) {
    const { at, still: m, glow } = k;
    const slot = k.hole.rides![0]!, gate = k.hole.movers![0]!;
    const dx = Math.cos(gate.ang!) * gate.len, dy = Math.sin(gate.ang!) * gate.len;
    const x = gate.p0[0] - dx, y = gate.p0[1] - dy;
    m.block(ink, at(x, y - 0.048, 0.096), [0.082, 0.15, 0.077]);
    k.mover(0, (b) => {
        b.block(pearl, [gate.len, 0, 0], [gate.len * 2, 0.068, 0.065]);
        for (let i = 0; i < 6; i++) b.block('#ed233d', [0.07 + 0.14 * i, 0, 0], [0.072, 0.072, 0.069]);
    }, (g, there) => {
        g.position.set(x, 0.064, -y);
        g.rotation.order = 'YXZ';
        g.rotation.z = (1 - there) * Math.PI / 2;
        g.scale.x = 0.38 + 0.62 * there;
    });
    const sx = -0.59, sy = 1.67;
    m.stick(blue, at(sx, sy, -0.1), at(sx, sy, 0.46), 0.033);
    m.block(lemon, at(sx, sy, 0.45), [0.34, 0.31, 0.086]);
    m.block(ink, at(sx, sy - 0.047, 0.45), [0.308, 0.28, 0.016]);
    const go = k.part((_, l) => {
        l.block('#52ff90', [0, 0, 0], [0.208, 0.047, 0.01]);
        for (const s of [-1, 1]) l.block('#52ff90', [0.055, s * 0.042, 0], [0.045, 0.14, 0.01], [0, 0, s * 0.82]);
    }, at(sx, sy - 0.065, 0.45));
    const stop = k.part((_, l) => {
        for (const s of [-1, 1]) l.block('#ff342a', [0, 0, 0], [0.052, 0.26, 0.01], [0, 0, s * 0.785]);
    }, at(sx, sy - 0.065, 0.45));
    k.each((n) => {
        go.visible = clockOn(slot.clock, n.t + 0.6);
        stop.visible = !go.visible;
    });

    const tyre = k.post(0, (b, l) => {
        b.add(new CylinderGeometry(0.328, 0.337, 0.16, 40), '#202631', [0, 0.08, 0]);
        for (let i = 0; i < 28; i++) {
            const a = i * Math.PI / 14;
            b.block('#364259', [0.326 * Math.cos(a), 0.091, -0.326 * Math.sin(a)], [0.026, 0.148, 0.047], [0, a, 0.14]);
        }
        for (const [r, c] of [[0.282, ink], [0.214, pearl], [0.162, blue], [0.078, lemon]] as const)
            b.add(new TorusGeometry(r, 0.029, 6, 32), c, [0, 0.162, 0], undefined, [Math.PI / 2, 0, 0]);
        l.add(new TorusGeometry(0.067, 0.015, 6, 24), lemon, [0.29, 0.095, 0.178], undefined, [0, 1.02, 0]);
        l.oval(pink, [0.29, 0.095, 0.178], [0.036, 0.036, 0.036]);
    });
    k.when('tyre', (e) => {
        k.fx.sparks(at(e.x, e.y, 0.09), { n: 14, size: 0.032, speed: 0.95, life: 0.38 });
        k.sound.tone(155, 0.22, 0.18, 'triangle', 0, 3.1);
    });
    k.each((n) => {
        const s = n.on('tyre');
        tyre.scale.y = n.calm || s < 0 || s > 0.35 ? 1 : 1 - 0.32 * Math.sin(22 * s) * (1 - s / 0.35);
    });
    // Painted bank line, split at the strike point so the ring stays clear.
    for (const [ax, ay, bx, by] of [[-1.19, 1.14, -1.455, 1.81], [-1.4, 2.02, -0.74, 2.18]] as const) {
        const a = Math.atan2(by - ay, bx - ax);
        m.block(lemon, at((ax + bx) / 2, (ay + by) / 2, 0.003), [Math.hypot(bx - ax, by - ay), 0.003, 0.042], [0, a, 0]);
        for (const s of [-1, 1]) {
            const b = a + s * 0.62;
            m.block(lemon, at(bx - Math.cos(b) * 0.081, by - Math.sin(b) * 0.081, 0.004), [0.18, 0.003, 0.046], [0, b, 0]);
        }
    }
    const sheen = k.part((_, light) => {
        for (const side of [-1, 1]) for (let i = 0; i < 3; i++)
            light.block(sky, [side * 0.23, 0.005, i * 0.13], [0.51, 0.002, 0.018], [0, -side * 0.39, 0]);
    });
    k.each((n) => {
        const f = n.calm ? 0.5 : (n.t / 0.8) % 1;
        sheen.position.set(-1.3, 0, -3.055 - f * 0.38);
        sheen.scale.x = Math.min(1, f * 6, (1 - f) * 6);
    });
    for (const bx of [-1.88, -0.86]) {
        glow.block(aqua, at(bx, 3.11, 0.004), [0.035, 0.003, 0.84]);
        k.bulbs(k.row([[bx, 2.73], [bx, 3.5]], 0.065, 0.014), { how: 'run', period: 0.65, colours: [pearl, sky], size: 0.084 });
    }
}

function road(k: Kit) {
    const { at, still: m, sound, fx } = k;
    // Yellow toy taxi running towards the two humps.
    k.mover(1, (b, l) => {
        b.block(ink, [0, 0.042, 0], [0.39, 0.036, 0.211]);
        b.block(lemon, [0, 0.091, 0], [0.388, 0.097, 0.207]);
        b.block(blue, [0.019, 0.168, 0], [0.216, 0.08, 0.182]);
        b.block(lemon, [0.019, 0.216, 0], [0.221, 0.024, 0.192]);
        b.block(ink, [0.02, 0.24, 0], [0.046, 0.024, 0.098]);
        for (const s of [-1, 1]) {
            b.block(ink, [s * 0.195, 0.069, 0], [0.033, 0.029, 0.19]);
            b.block(lemon, [0.02, 0.17, s * 0.09], [0.018, 0.073, 0.008]);
            l.block(pearl, [-0.196, 0.116, s * 0.068], [0.012, 0.034, 0.047]);
            l.block(pink, [0.196, 0.116, s * 0.068], [0.012, 0.034, 0.047]);
            for (const x of [-0.125, 0.125]) {
                b.add(new CylinderGeometry(0.049, 0.049, 0.026, 14), ink, [x, 0.049, s * 0.11], undefined, [Math.PI / 2, 0, 0]);
                b.add(new CylinderGeometry(0.022, 0.022, 0.009, 10), pearl, [x, 0.049, s * 0.124], undefined, [Math.PI / 2, 0, 0]);
            }
        }
    });
    k.when('mover', (e) => {
        if (e.i !== 1) return;
        sound.tone(442, 0.11, 0.11, 'square');
        sound.tone(555, 0.18, 0.1, 'square', 0.13);
    });
    for (const z of k.hole.decks![2]!.zones!) if (z.k === 'ridge') {
        const y = (z.from[1] + z.to[1]) / 2;
        for (let i = 0; i < 12; i++)
            m.block(i % 2 ? lemon : ink, at(0.85 + i * 0.1, y, z.h + 0.001), [0.099, 0.004, 0.095]);
        let touching = false;
        k.each((n) => {
            const b = n.ball;
            const on = n.since > 0 && b.x > 0.74 && b.x < 2.06 && Math.abs(b.y - y) < 0.102;
            if (on && !touching) {
                sound.tone(128, 0.13, 0.21, 'triangle', 0, 0.32);
                sound.hiss(0.072, 0.13, 465, 2);
                fx.drops(at(b.x, b.y, b.z + 0.012), { n: 9, speed: 0.64, size: 0.021, life: 0.25 });
            }
            touching = on;
        });
    }

    // A squeaky rubber frog clings to the outside of the bend.
    const green = '#8dda30', x = -2.135, y = 3.14;
    m.oval(green, at(x, y, 0.211), [0.16, 0.13, 0.173], undefined, 1);
    m.oval('#ffed70', at(x + 0.083, y - 0.058, 0.19), [0.094, 0.084, 0.106]);
    for (const s of [-1, 1]) {
        m.oval(green, at(x + 0.014, y + s * 0.087, 0.34), [0.078, 0.086, 0.08]);
        m.oval(pearl, at(x + 0.04, y + s * 0.087 - 0.024, 0.365), [0.063, 0.062, 0.064]);
        m.oval(ink, at(x + 0.075, y + s * 0.087 - 0.059, 0.378), [0.027, 0.037, 0.029]);
        m.oval(green, at(x + 0.033, y + s * 0.163, 0.132), [0.072, 0.028, 0.066]);
    }
    m.oval(ink, at(x + 0.148, y - 0.038, 0.247), [0.026, 0.026, 0.043]);
    k.when('frog', () => {
        sound.tone(295, 0.17, 0.09, 'sawtooth', 0, 0.53);
        sound.tone(335, 0.13, 0.082, 'triangle', 0.16, 0.47);
        fx.drops(at(x + 0.155, y - 0.038, 0.247), { way: [1, 0.62, 0.12], speed: 2.5, spread: 0.14, size: 0.028, life: 0.58 });
    });

    // The finish pennant stands on the near lip, clear of the ball's line.
    m.stick(blue, at(0.285, 1.16, -0.1), at(0.285, 1.16, 0.75), 0.022);
    m.oval(lemon, at(0.285, 1.16, 0.76), [0.042, 0.042, 0.042]);
    k.sign(0.085, 1.16, 0.53, 0.42, 0.22, 'MÅL →', { bg: pink, fg: pearl });
    k.pool(1.4, 0.86, 0.62, '#fff089', 'road');
}

// The self-service bay with the hose parked by the reel.
function supplies(k: Kit) {
    const { at, still: m, glow } = k;
    const wet = '#32aebe';
    for (const [x, y, w, d] of [[0, 3.2, 0.48, 0.47], [-0.08, 0.78, 0.51, 0.44], [-1.22, 6.79, 0.68, 0.28], [1.32, 6.64, 0.64, 0.44]] as const) {
        m.oval(wet, at(x, y, -0.099), [w, 0.005, d], undefined, 1);
        m.oval(wet, at(x - 0.17, y - d * 0.57, -0.098), [w * 0.54, 0.005, d * 0.62]);
        for (const s of [0.2, 0.38])
            glow.oval(sky, at(x + w * s, y - d * (0.95 - s), -0.092), [s * 0.26, 0.002, 0.011]);
    }
    for (const [x, y, c] of [[-0.18, 3.02, pink], [-1.4, 6.78, blue], [1.51, 6.48, pink]] as const) {
        m.add(new CylinderGeometry(0.224, 0.159, 0.36, 24), c, at(x, y, 0.08));
        m.add(new TorusGeometry(0.218, 0.017, 8, 24), lemon, at(x, y, 0.26), undefined, [Math.PI / 2, 0, 0]);
        m.add(new TorusGeometry(0.225, 0.011, 5, 16, Math.PI), ink, at(x, y, 0.219));
        m.block(lemon, at(x, y, 0.441), [0.16, 0.032, 0.033]);
        for (let i = 0; i < 17; i++) {
            const a = i * 2.4, r = 0.047 + (i % 3) * 0.015, d = Math.sqrt(i) * 0.045;
            m.oval(suds[i % 3]!, at(x + d * Math.cos(a), y + d * Math.sin(a), 0.344 - d * 0.4), [r, r, r]);
        }
    }
    for (const [x, y, a] of [[0.253, 3.24, 0.3], [0.256, 2.89, -0.4], [-0.84, 6.77, -0.34], [1.01, 6.79, 0.68]] as const) {
        m.block(lemon, at(x, y, -0.037), [0.3, 0.122, 0.186], [0, a, 0]);
        for (let i = 0; i < 9; i++)
            m.oval('#df8611', at(x + Math.cos(i * 3.5) * 0.09, y + Math.sin(i * 2.4) * 0.054, 0.024), [0.013, 0.003, 0.009]);
    }
    // Reel on two feet, with a yellow crank and a parked nozzle.
    for (const s of [-1, 1]) {
        m.block(ink, at(s * 0.19, 0.91, -0.06), [0.085, 0.08, 0.44]);
        m.stick(blue, at(s * 0.19, 0.91, -0.09), at(0, 0.91, 0.21), 0.031);
        m.add(new CylinderGeometry(0.294, 0.294, 0.029, 32), blue, at(0, 0.91 + s * 0.133, 0.214), undefined, [Math.PI / 2, 0, 0]);
        m.add(new TorusGeometry(0.28, 0.018, 6, 32), aqua, at(0, 0.91 + s * 0.148, 0.214));
    }
    for (let i = -2; i <= 2; i++) m.add(new TorusGeometry(0.221, 0.025, 6, 32), pink, at(0, 0.91 + i * 0.048, 0.214));
    m.stick(lemon, at(0, 0.736, 0.214), at(0.14, 0.736, 0.25), 0.025);
    m.stick(lemon, at(0.14, 0.736, 0.25), at(0.14, 0.627, 0.25), 0.025);
    m.stick(pink, at(-0.219, 0.92, 0.214), at(-0.34, 0.96, -0.068), 0.026);
    m.stick(pink, at(-0.34, 0.96, -0.068), at(-0.27, 1.53, -0.068), 0.026);
    m.stick(blue, at(-0.27, 1.53, -0.068), at(-0.19, 1.68, -0.055), 0.046);

    // Behind the bend, a lit enamel fascia with its own foam crown.
    for (const s of [-1, 1]) {
        m.block(blue, at(s * 0.82, 7.03, 0.375), [0.104, 0.95, 0.11]);
        m.block(lemon, at(s * 0.82, 7.03, 0.04), [0.15, 0.28, 0.16]);
    }
    m.block(ink, at(0, 7.03, 0.895), [2.28, 0.64, 0.15]);
    m.block(pink, at(0, 6.94, 0.895), [2.24, 0.59, 0.05]);
    k.sign(0, 6.91, 0.66, 2.08, 0.47, 'BILTVÄTT', { bg: blue, fg: pearl });
    for (let i = -7; i <= 7; i++) {
        const r = 0.09 + Math.cos(i * 2.63) * 0.041;
        m.oval(i % 2 ? sky : pearl, at(i * 0.132, 7.04, 1.195), [r, r, r], undefined, 1);
    }
    k.bulbs(k.row([[-1.03, 6.9], [1.03, 6.9]], 0.102, 0.631), { colours: [lemon, pearl], size: 0.095 });
    // Iridescent bubbles rising from the open bucket and breaking above the tub.
    for (const i of [0, 1, 2]) {
        const bubble = k.part((b) => {
            b.add(new TorusGeometry(0.047, 0.004, 5, 16), i ? sky : pink, [0, 0, 0], undefined, [-0.55, 0, 0]);
            b.oval(pearl, [-0.023, 0.023, -0.014], [0.01, 0.009, 0.009]);
        });
        k.each((n) => {
            const f = ((n.t / 3.6 + i / 3) % 1);
            bubble.visible = !n.calm;
            bubble.scale.setScalar(Math.min(1, f * 6, (1 - f) * 9));
            bubble.position.set(-0.18 + Math.sin(7 * f) * 0.086, 0.32 + f * 0.66, -3.09);
        });
    }
}
