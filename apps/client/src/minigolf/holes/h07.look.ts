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
            brush.position.z = -2.15 - side * (0.245 - close * 0.043);
            brush.rotation.y = side * (n.calm ? 0 : 13 * Math.max(0, Math.min(2.1, t - 0.55)));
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
    const foam = k.part((b, light) => {
        for (let i = 0; i < 22; i++) {
            const x = -0.065 - (i % 5) * 0.037, y = 0.021 + Math.floor(i / 5) * 0.021;
            const z = -0.041 * Math.sin(i * 2.4), r = 0.022 + (i % 3) * 0.007;
            b.oval(suds[i % 3]!, [x, y, z], [r, r, r], undefined, 1);
            light.oval(pearl, [x - r * 0.25, y + r * 0.81, z + r * 0.45], [0.008, 0.006, 0.007]);
        }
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
        foam.visible = t > 0.3 && t < 3.42;
        if (foam.visible) {
            foam.position.set(...k.along('wash', k.carried('wash', t)).at);
            foam.scale.setScalar(Math.min(1, (t - 0.3) * 1.3));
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
        k.post(0, (m) => m.add(new CylinderGeometry(0.34, 0.34, 0.18, 40), '#202631', [0, 0.09, 0]));
        k.mover(0, (m) => m.block('#ee2641', [0, 0.06, 0], [0.84, 0.12, 0.07]));
        k.mover(1, (m) => m.block('#ffaf23', [0, 0.08, 0], [0.44, 0.16, 0.24]));
    },
});
