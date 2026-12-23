import * as T from 'three';
import { look } from '../look.ts';
import { into } from '../sim.ts';
import { LANE_UP } from '../build.ts';

const cream = '#fff4d8', ink = '#23203d', red = '#d62642', gold = '#ffb52e', skin = '#fa995e';

export default look({
    colours: { felt: '#269e9a', wall: '#114863', top: '#ffead2', flag: red, sign: '#822638', accent: gold, sky: '#ffac79' },
    decks: { counter: { sand: '#fff3de' }, board: { felt: '#bf713c' }, stack: { felt: '#efab52', sand: '#cf324a', wall: '#bd5827', top: '#ffca65' } },
    rides: { flip: { as: 'none' } },
    slow: [{ on: 'flip:end', after: 0.22, for: 0.72, rate: 0.34 }],
    cuts: [
        { on: 'flip', eye: [1.32, 2.45, 1.66], at: [-1.17, 4.77, 0.78], for: 1.45 },
        { on: 'flip:end', eye: [2.35, -1.32, 0.72], follow: true, for: 1.19 },
        { on: 'flip:end', after: 1.19, eye: [2.36, 4.04, 2.07], at: [-0.77, 5.94, 1.27], for: 0.93 },
        { on: 'flip:end', after: 2.05, eye: [0.53, 4.62, 1.91], at: [0.03, 6.24, 0.42], for: 1.7 },
    ],
    build(k) {
        const { still: m, at } = k;
        const ride = k.hole.rides![0]!, [px, py] = ride.mouth, clock = ride.clock!;
        const cookX = -1.58, cookY = 5.68;
        // The cook is turned a little towards the board.
        const cook = k.part((c) => {
            c.add(new T.CylinderGeometry(0.35, 0.41, 0.81, 24), cream, [0, 0.405 - LANE_UP, 0]);
            c.oval('#23507a', [0, 0.28, 0.18], [0.39, 0.42, 0.29], undefined, 1);
            c.oval(red, [0, 0.72, 0], [0.4, 0.12, 0.4], undefined, 1);
            c.oval(red, [0.26, 0.59, 0.35], [0.11, 0.2, 0.06], [0, 0, 0.46]);
            c.oval(skin, [0, 1.12, 0], [0.48, 0.48, 0.46], undefined, 2);
            c.oval(ink, [0, 0.94, 0.425], [0.124, 0.1, 0.04], undefined, 1);
            c.oval('#ff5964', [0, 0.897, 0.451], [0.076, 0.034, 0.019]);
            for (const side of [-1, 1]) {
                c.oval(skin, [side * 0.45, 1.11, 0], [0.11, 0.13, 0.08]);
                c.oval('#ef6850', [side * 0.29, 1.087, 0.342], [0.107, 0.072, 0.043], [0, side * 0.7, 0], 1);
                c.oval(cream, [side * 0.144, 1.25, 0.413], [0.108, 0.132, 0.066], undefined, 1);
                c.oval(ink, [side * 0.134 + 0.022, 1.226, 0.465], [0.051, 0.079, 0.028], undefined, 1);
                c.oval('#ffffff', [side * 0.134 + 0.034, 1.266, 0.49], [0.015, 0.019, 0.01]);
                c.oval('#612e29', [side * 0.127, 1.036, 0.456], [0.17, 0.077, 0.081], [0, side * 0.3, -side * 0.18], 1);
                c.oval('#612e29', [side * 0.247, 1.057, 0.397], [0.084, 0.041, 0.063], [0, 0, side * 0.55]);
                c.oval(gold, [side * 0.19, 0.54, 0.402], [0.032, 0.032, 0.024]);
            }
            c.oval('#ff875e', [0, 1.119, 0.511], [0.116, 0.089, 0.113], undefined, 1);
            c.add(new T.CylinderGeometry(0.48, 0.45, 0.18, 30), cream, [0, 1.485, 0]);
            for (let i = 0; i < 7; i++) {
                const a = i * 2 * Math.PI / 7;
                c.oval('#fffdf3', [0.31 * Math.cos(a), 1.67, 0.31 * Math.sin(a)], [0.24, 0.217, 0.24], undefined, 1);
            }
            c.oval(cream, [0, 1.75, 0], [0.35, 0.21, 0.35], undefined, 1);
            c.oval(cream, [-0.385, 0.5, 0.05], [0.173, 0.254, 0.19], [0, 0, -0.5], 1);
            c.oval(red, [-0.49, 0.36, 0.17], [0.14, 0.16, 0.13], undefined, 1);
        }, at(cookX, cookY));
        cook.rotation.y = 0.29;
        const sleeve = k.part((c) => {
            c.oval(cream, [0, 0, 0.44], [0.14, 0.14, 0.55], undefined, 1);
            c.oval('#28608b', [0, 0, 0.79], [0.137, 0.137, 0.079]);
        }, at(-1.22, 5.53, 0.61));
        const pan = k.part((p) => {
            p.add(new T.CylinderGeometry(0.303, 0.245, 0.064, 36), red, [0, -0.038, 0]);
            p.add(new T.CylinderGeometry(0.298, 0.3, 0.012, 36), ink, [0, -0.004, 0]);
            p.add(new T.TorusGeometry(0.3, 0.009, 6, 32), '#a4bfd4', [0, 0, 0], undefined, [Math.PI / 2, 0, 0]);
            p.stick(ink, [0, -0.033, -0.23], [-0.13, 0.15, -0.79], 0.044);
            p.oval(red, [-0.13, 0.15, -0.79], [0.14, 0.13, 0.17], undefined, 1);
            p.oval(red, [-0.04, 0.205, -0.73], [0.087, 0.073, 0.072]);
        });
        const cake = k.part((p) => {
            p.add(new T.CylinderGeometry(0.234, 0.234, 0.024, 40), '#ffce67', [0, 0, 0]);
            for (const s of [-1, 1]) {
                p.add(new T.CylinderGeometry(0.212, 0.212, 0.004, 32), '#e58426', [0, s * 0.013, 0]);
                for (let i = 0; i < 11; i++) {
                    const a = i * 2.4, r = 0.045 + i * 0.013;
                    p.oval(i % 2 ? '#b54f1f' : '#ffba47', [r * Math.sin(a), s * 0.015, r * Math.cos(a)], [0.035, 0.001, 0.022]);
                }
            }
        });
        pan.name = 'pan';
        cake.name = 'pancake';
        const lamp = k.part((_, g) => {
            g.block('#ffed60', [0, 0, 0], [0.048, 0.18, 0.045]);
            for (const s of [-1, 1]) g.block('#ffed60', [s * 0.054, -0.042, 0], [0.046, 0.17, 0.046], [0, 0, s * -0.74]);
        }, at(-0.8, 4.79, 0.33));
        m.stick(ink, at(-0.8, 4.79, -LANE_UP), at(-0.8, 4.79, 0.33), 0.045);
        m.add(new T.CylinderGeometry(0.19, 0.19, 0.085, 20), ink, at(-0.8, 4.86, 0.33), undefined, [Math.PI / 2, 0, 0]);
        const ring = k.pool(px, py, 0.41, '#ff600d', 'counter');
        for (const r of [0.22, 0.28]) {
            const rim = k.row(Array.from({ length: 41 }, (_, i) => [px + Math.sin(i * Math.PI / 20) * r, py + Math.cos(i * Math.PI / 20) * r]), 0.025, 0.005, 'counter');
            for (let i = 1; i < rim.length; i++) k.glow.stick('#ff6423', rim[i - 1]!, rim[i]!, 0.007);
        }
        // Exposed edges of the stack, with the opening left for the board.
        const edge = k.hole.decks![3]!.ring;
        for (let i = 1; i < edge.length; i++) {
            const [x, y] = edge[i - 1]!, [u, v] = edge[i]!;
            const a = Math.atan2(v - y, u - x), l = Math.hypot(u - x, v - y);
            for (let j = 0; j < 6; j++) {
                const h = 0.015 + j * 0.089;
                m.block(j % 2 ? '#f69a3c' : '#ffbd58', at((x + u) / 2, (y + v) / 2, h), [l + 0.02, 0.068, 0.12], [0, a, 0]);
            }
        }
        const syrup = k.part((c) => {
            for (const i of [1, 2, 4, 22, 25, 26, 27]) {
                const [x, y] = edge[i]!, l = 0.08 + (i % 5) * 0.029;
                c.oval('#b5331a', at(x + (x - 0.3) * 0.05, y + (y - 6.25) * 0.05, -l), [0.06, l + 0.02, 0.06], undefined, 1);
            }
        }, at(0, 0, 0.53));
        const butter = k.part((c) => c.block('#ffed51', [0, 0, 0], [0.22, 0.069, 0.17], [0, 0.31, 0]));
        k.when('flip', () => {
            k.fx.flash(at(px, py, 0.24), '#ff992a');
            k.fx.sparks(at(px, py, 0.12), { n: 24, colours: [gold, cream] });
            for (const [i, hz] of [262, 330, 392, 523].entries()) {
                k.sound.tone(hz, 0.22, 0.22, 'triangle', i * 0.16, 1.12);
                k.sound.tone(hz * 2, 0.17, 0.1, 'sine', i * 0.16, 1.12);
            }
        });
        k.when('flip:end', () => { k.sound.hiss(0.32, 0.28, 1800, 2); k.sound.tone(470, 0.52, 0.17, 'sine', 0, 2.4); });
        let splat = false;
        k.when('land', (e) => {
            if (e.id !== 'stack' || splat || e.v < 5) return;
            splat = true;
            k.fx.drops(at(e.x, e.y, e.z), { colours: ['#eb2436', gold], n: 38, size: 0.058, speed: 1.8 });
            k.fx.ring(at(e.x, e.y, e.z + 0.02), gold, 0.52);
            k.sound.hiss(0.18, 0.43, 620, 1);
            k.sound.tone(240, 0.29, 0.38, 'triangle', 0, 0.21);
        });
        k.each((n) => {
            const t = into(clock, n.t), flip = n.on('flip'), free = n.on('flip:end');
            if (flip < 0) splat = false;
            const up = T.MathUtils.smoothstep(t, clock.on, clock.on + 0.48) - T.MathUtils.smoothstep(t, clock.period - 1, clock.period);
            const warn = T.MathUtils.smoothstep(t, clock.on - 1, clock.on);
            lamp.rotation.z = Math.PI * (warn - T.MathUtils.smoothstep(t, clock.period - 1, clock.period - 0.7));
            lamp.scale.setScalar(1 + 0.24 * Math.sin(Math.PI * up));
            ring.material.opacity = 0.36 - 0.2 * up;
            const s = flip < 0 ? 0 : k.carried('flip', flip);
            const [x, h, z] = k.along('flip', s).at;
            const back = T.MathUtils.smoothstep(free, 0.18, 1.24);
            pan.position.set(x + back * (px - x), h + back * (0.02 - h) + (flip < 0 ? up : back * up) * 0.53 - 0.042 + (1 - s + back) * (flip < 0 ? 0.031 : 0.004), z - back * (py + z));
            pan.rotation.z = -0.14 * (1 - s + back) - 0.3 * Math.sin(s * Math.PI);
            sleeve.scale.z = Math.hypot(pan.position.x - 0.13 - sleeve.position.x, pan.position.y + 0.15 - sleeve.position.y, pan.position.z - 0.79 - sleeve.position.z);
            sleeve.lookAt(pan.position.x - 0.13, pan.position.y + 0.15, pan.position.z - 0.79);
            cake.scale.setScalar(1 + 0.68 * T.MathUtils.smoothstep(free, 0.13, 1.41));
            if (free < 0) {
                cake.position.copy(pan.position);
                cake.position.y += 0.015;
                cake.rotation.copy(pan.rotation);
            } else {
                const f = T.MathUtils.clamp((free - 0.085) / 1.55, 0, 1);
                cake.position.set(x + (cookX - x) * f, h - 0.028 + (1.986 - h) * f + 4.9 * f * (1 - f), z - (cookY + z) * f);
                cake.rotation.set(f * Math.PI * 2, 0, 0);
            }
            const spill = T.MathUtils.smoothstep(free, 1.25, 1.95);
            syrup.visible = spill > 0;
            syrup.scale.y = spill;
            butter.position.set(0.63 + spill * 0.45, 0.565 + 0.09 * Math.sin(spill * Math.PI), -7.33 + spill * 0.27);
        });
    },
});
