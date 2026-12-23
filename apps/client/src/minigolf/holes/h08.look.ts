import * as T from 'three';
import { look } from '../look.ts';
import { into, postsOf } from '../sim.ts';
import { LANE_UP } from '../build.ts';

const cream = '#fff4d8', ink = '#23203d', red = '#d62642', gold = '#ffb52e', skin = '#fa995e';

export default look({
    colours: { felt: '#269e9a', wall: '#114863', top: '#ffead2', flag: red, sign: '#822638', accent: gold, sky: '#ffac79' },
    decks: { counter: { sand: '#fff3de' }, board: { felt: '#bf713c' }, stack: { felt: '#efab52', sand: '#cd711c', wall: '#bd5827', top: '#ffca65' } },
    rides: { flip: { as: 'none' } },
    slow: [{ on: 'flip:end', after: 0.22, for: 0.72, rate: 0.34 }],
    cuts: [
        { on: 'flip', eye: [0.98, 2.42, 1.66], at: [-1.17, 4.77, 0.78], for: 1.45 },
        { on: 'flip:end', eye: [-0.58, -2.25, 0.46], follow: true, for: 0.38 },
        { on: 'flip:end', after: 0.38, eye: [0.57, 3.48, 2.67], at: [-0.88, 5.52, 2.17], for: 0.54 },
        { on: 'flip:end', after: 0.92, eye: [1.05, 2.13, 2.15], at: [-0.83, 5.94, 1.42], for: 1.13 },
        { on: 'flip:end', after: 2.05, eye: [0.69, 5.26, 1.22], at: [0.23, 6.31, 0.38], for: 2.14 },
    ],
    build(k) {
        const { still: m, at } = k;
        const ride = k.hole.rides![0]!, [px, py] = ride.mouth, clock = ride.clock!;
        const cookX = -1.32, cookY = 5.57;
        // The cook is turned a little towards the board.
        const mint = '#138565', mustard = '#e9a620', curls = '#bb461b';
        const cook = k.part((c) => {
            c.add(new T.CylinderGeometry(0.35, 0.41, 0.81, 24), cream, [0, 0.405 - LANE_UP, 0]);
            c.oval(mustard, [0, 0.271, 0.18], [0.402, 0.456, 0.3], undefined, 1);
            c.oval(mint, [0, 0.703, 0], [0.365, 0.105, 0.36], undefined, 1);
            c.stick('#95441e', [0.06, 0.25, 0.49], [0.25, 0.52, 0.447], 0.022);
            c.oval('#b66226', [0.26, 0.553, 0.443], [0.068, 0.095, 0.027], [0, 0, -0.5], 1);
            c.block('#ffcc44', [0, 0.23, 0.47], [0.368, 0.183, 0.058]);
            c.block(cream, [0, 0.31, 0.505], [0.37, 0.026, 0.015]);
            c.oval(cream, [-0.385, 0.5, 0.05], [0.173, 0.254, 0.19], [0, 0, -0.5], 1);
            c.oval(mint, [-0.49, 0.36, 0.17], [0.14, 0.16, 0.13], undefined, 1);
        }, at(cookX, cookY));
        cook.rotation.y = 0.29;
        const head = k.part((c) => {
            c.oval(skin, [0, 0, 0], [0.48, 0.48, 0.46], undefined, 2);
            c.oval(ink, [0, -0.155, 0.425], [0.128, 0.089, 0.04], undefined, 1);
            c.oval('#ff5964', [0, -0.19, 0.451], [0.076, 0.034, 0.019]);
            for (const side of [-1, 1]) {
                c.block(cream, [side * 0.041, -0.103, 0.46], [0.062, 0.038, 0.02]);
                c.oval(skin, [side * 0.45, -0.01, 0], [0.11, 0.13, 0.08]);
                c.oval('#f57160', [side * 0.265, -0.062, 0.369], [0.108, 0.085, 0.043], [0, side * 0.65, 0], 1);
                for (let i = -1; i <= 1; i++) c.oval('#9c381c', [side * (0.28 + i * 0.04), -0.058 + 0.034 * i * i, 0.412 - 0.03 * i], [0.013, 0.014, 0.016]);
                c.oval(cream, [side * 0.144, 0.09, 0.418], [0.1, 0.112, 0.064], undefined, 1);
                c.oval(ink, [side * 0.134 + 0.022, 0.076, 0.465], [0.052, 0.079, 0.036], undefined, 1);
                c.oval('#ffffff', [side * 0.134 + 0.034, 0.11, 0.495], [0.015, 0.019, 0.01]);
                c.oval(curls, [side * 0.392, 0.103, 0.214], [0.128, 0.134, 0.11], undefined, 1);
            }
            c.oval('#f08049', [0, -0.023, 0.465], [0.061, 0.05, 0.055], undefined, 1);
            for (let i = 0; i < 13; i++) {
                const a = i * 2 * Math.PI / 13;
                c.oval(i % 2 ? curls : '#dd5c21', [0.4 * Math.cos(a), 0.262, 0.395 * Math.sin(a)], [0.14, 0.119, 0.118], undefined, 1);
            }
            c.add(new T.CylinderGeometry(0.4, 0.48, 0.36, 30), cream, [0, 0.525, 0]);
            for (let i = 0; i < 3; i++) {
                const r = 0.485 - i * 0.027;
                c.add(new T.CylinderGeometry(r - 0.012, r, 0.06, 30), mint, [0, 0.377 + 0.12 * i, 0]);
            }
            c.oval(cream, [0, 0.727, 0], [0.44, 0.116, 0.44], undefined, 1);
        }, at(cookX, cookY, 1.12));
        const sleeve = k.part((c) => {
            c.oval(cream, [0, 0, 0.44], [0.14, 0.14, 0.55], undefined, 1);
            c.oval(mustard, [0, 0, 0.79], [0.137, 0.137, 0.079]);
        }, at(cookX + 0.31, cookY - 0.14, 0.61));
        const pan = k.part((p) => {
            p.add(new T.CylinderGeometry(0.303, 0.245, 0.064, 36), red, [0, -0.038, 0]);
            p.add(new T.CylinderGeometry(0.298, 0.3, 0.012, 36), ink, [0, -0.004, 0]);
            p.add(new T.TorusGeometry(0.3, 0.009, 6, 32), '#a4bfd4', [0, 0, 0], undefined, [Math.PI / 2, 0, 0]);
            p.stick(ink, [0, -0.033, -0.23], [-0.13, 0.15, -0.65], 0.044);
            p.oval(mint, [-0.13, 0.15, -0.65], [0.14, 0.13, 0.17], undefined, 1);
            p.oval(mint, [-0.04, 0.205, -0.59], [0.087, 0.073, 0.072]);
        });
        const cake = k.part((p) => {
            p.add(new T.CylinderGeometry(0.234, 0.234, 0.024, 40), '#ffce67', [0, 0, 0]);
            for (const s of [-1, 1]) {
                p.add(new T.CylinderGeometry(0.211, 0.211, 0.004, 32), '#e69735', [0, s * 0.013, 0]);
                for (const r of [0.106, 0.17]) p.add(new T.RingGeometry(r - 0.012, r, 32), '#c7792d', [0, s * 0.016, 0], undefined, [-s * Math.PI / 2, 0, 0]);
            }
            p.block('#fff182', [-0.09, 0.029, -0.076], [0.085, 0.026, 0.068], [0, 0.4, 0]);
        });
        pan.name = 'pan';
        cake.name = 'pancake';
        // Tiled counter, with room in the fork for a jar of raspberry jam.
        for (let i = 0; i < 10; i++) for (let j = 0; j < 16; j++) {
            const x = (i - 4.5) * 0.46, y = 0.23 + j * 0.46;
            m.block((i + j) % 2 ? '#9fc8bb' : '#fff3d4', at(x, y, -LANE_UP + 0.015), [0.451, 0.041, 0.451]);
        }
        m.add(new T.CylinderGeometry(0.255, 0.236, 0.403, 26), '#951634', at(0.103, 2.98, 0.11));
        m.add(new T.CylinderGeometry(0.269, 0.27, 0.059, 26), red, at(0.103, 2.98, 0.328));
        m.add(new T.CylinderGeometry(0.257, 0.249, 0.143, 26), cream, at(0.103, 2.98, 0.149));
        for (let i = -2; i <= 2; i++) {
            m.block(cream, at(0.103 + i * 0.089, 2.98, 0.36), [0.037, 0.006, 0.46 - 0.054 * i * i]);
            m.block(cream, at(0.103, 2.98 + i * 0.089, 0.361), [0.46 - 0.054 * i * i, 0.006, 0.037]);
        }
        for (const x of [0.074, 0.133]) m.oval(red, at(x, 2.721, 0.15), [0.047, 0.05, 0.022]);
        m.oval(mint, at(0.115, 2.72, 0.203), [0.048, 0.021, 0.02], [0, 0, 0.3]);

        // A mixing bowl with batter and a looped wire whisk.
        m.add(new T.CylinderGeometry(0.417, 0.234, 0.4, 28), '#3888a1', at(1.71, 1.65, 0.106));
        m.add(new T.CylinderGeometry(0.39, 0.38, 0.019, 28), '#ffcf7e', at(1.71, 1.65, 0.303));
        for (const h of [0.185, 0.302]) m.add(new T.TorusGeometry(h === 0.185 ? 0.367 : 0.412, 0.017, 5, 28), cream, at(1.71, 1.65, h), undefined, [Math.PI / 2, 0, 0]);
        for (const a of [0, 1.04, 2.08]) m.add(new T.TorusGeometry(0.12, 0.009, 4, 16), '#d4dae1', at(1.72, 1.65, 0.427), [1, 1.54, 1], [0, a, -0.37]);
        m.stick(red, at(1.785, 1.65, 0.59), at(1.94, 1.65, 0.964), 0.047);
        // Flour bag and a carton of eggs.
        m.block('#edd09b', at(-1.64, 2.15, 0.222), [0.566, 0.632, 0.36]);
        m.block('#ece0b9', at(-1.64, 2.15, 0.541), [0.58, 0.126, 0.22], [-0.29, 0, 0]);
        m.block('#ad602f', at(-1.64, 2.1, 0.605), [0.61, 0.051, 0.144]);
        k.sign(-1.64, 1.956, 0.13, 0.54, 0.25, 'Mjöl', { bg: '#186a69', fg: cream });
        m.block('#8caca3', at(-1.58, 1.317, -0.014), [0.883, 0.159, 0.53]);
        for (const x of [-1.858, -1.58, -1.302]) for (const y of [1.19, 1.445]) {
            m.oval(y > 1.2 ? '#f2b27a' : cream, at(x, y, 0.131), [0.114, 0.16, 0.114], undefined, 1);
        }

        // Whistling enamel kettle.
        m.oval(red, at(1.873, 5.11, 0.17), [0.361, 0.284, 0.349], undefined, 1);
        m.add(new T.TorusGeometry(0.236, 0.034, 6, 24), ink, at(1.873, 5.11, 0.415));
        m.add(new T.CylinderGeometry(0.17, 0.21, 0.044, 18), cream, at(1.873, 5.11, 0.413));
        m.oval(ink, at(1.873, 5.11, 0.467), [0.064, 0.041, 0.064]);
        m.stick(red, at(1.898, 4.9, 0.183), at(1.956, 4.665, 0.436), 0.079);
        let lastWhistle = -1;
        k.each(({ t, calm }) => {
            const cycle = Math.floor(t / 19);
            if (cycle === lastWhistle + 1 && t % 19 < 0.14 && lastWhistle >= 0) {
                k.sound.tone(1130, 0.36, 0.037, 'sine', 0, 1.32);
                if (!calm) k.fx.puff(at(1.956, 4.665, 0.445), { size: 0.125, life: 0.82, speed: 0.64 });
            }
            lastWhistle = cycle;
        });
        k.when('flour', (e) => {
            k.fx.puff(at(e.x, e.y, e.z + 0.04), { colours: [cream], n: 16, size: 0.097 });
            k.sound.hiss(0.147, 0.145, 1300, 2);
        });
        // Each shell rocks on contact. A hard knock lifts its cap.
        for (const [i, egg] of postsOf(k.hole).entries()) {
            const r = egg.r, mid = egg.tall! * 0.47;
            const shell = k.post(i, (c) => {
                c.add(new T.SphereGeometry(1, 16, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), cream, [0, mid, 0], [r, mid, r]);
                c.add(new T.CylinderGeometry(r, r, 0.045, 16), '#e28934', [0, 0.023, 0]);
                c.add(new T.CylinderGeometry(r, r, 0.012, 16), '#d9914d', [0, mid, 0]);
            });
            const cap = k.part((c) => c.add(new T.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), cream, [0, 0, 0], [r, egg.tall! - mid, r]));
            const chick = k.part((c) => {
                c.oval('#ffdc3f', [0, 0, 0], [r * 0.85, r, r * 0.85], undefined, 1);
                for (const s of [-1, 1]) c.oval(ink, [s * 0.052, 0.023, r * 0.76], [0.018, 0.023, 0.015]);
                c.oval('#ff7426', [0, -0.02, r * 0.91], [0.046, 0.027, 0.042]);
            });
            shell.add(cap, chick);
            let hit = -1, hard = false;
            k.when('post', (e) => {
                if (e.i !== i) return;
                hit = e.t;
                hard ||= e.v >= 2;
                if (hard) {
                    k.sound.tone(920, 0.091, 0.092, 'sine', 0.12, 1.36);
                    k.sound.tone(1130, 0.096, 0.092, 'sine', 0.25, 1.16);
                    k.fx.crumbs(at(...egg.at, e.z + mid), { colours: [cream], n: 9 });
                }
            });
            k.each(({ since, calm }) => {
                if (since < hit) { hit = -1; hard = false; }
                const age = hit < 0 ? 0 : since - hit;
                const peek = hard ? T.MathUtils.smoothstep(age, 0, 0.28) : 0;
                shell.rotation.z = calm ? 0 : 0.24 * Math.sin(age * 20) * Math.exp(-age * 3);
                cap.position.y = mid + peek * r * 1.51;
                cap.rotation.z = peek * 0.21;
                chick.position.y = mid - r + peek * r * 1.63;
                chick.visible = peek > 0;
            });
        }
        const lamp = k.part((_, g) => {
            g.block('#ffed60', [0, 0, 0], [0.048, 0.18, 0.045]);
            for (const s of [-1, 1]) g.block('#ffed60', [s * 0.054, -0.042, 0.018], [0.046, 0.17, 0.046], [0, 0, s * -0.74]);
        }, at(-0.755, 4.74, 0.33));
        m.stick(ink, at(-0.755, 4.74, -LANE_UP), at(-0.755, 4.74, 0.33), 0.045);
        m.add(new T.CylinderGeometry(0.19, 0.19, 0.085, 20), ink, at(-0.755, 4.81, 0.33), undefined, [Math.PI / 2, 0, 0]);
        m.block(ink, at(-1.85, 3.78, -0.024), [0.41, 0.15, 0.92]);
        for (const y of [3.51, 3.78, 4.05]) {
            m.add(new T.CylinderGeometry(0.083, 0.085, 0.055, 12), red, at(-1.85, y, 0.075));
            m.block(cream, at(-1.85, y, 0.108), [0.026, 0.01, 0.119]);
        }
        const ring = k.pool(px, py, 0.41, '#ff600d', 'counter');
        for (const r of [0.22, 0.28]) {
            const rim = k.row(Array.from({ length: 41 }, (_, i) => [px + Math.sin(i * Math.PI / 20) * r, py + Math.cos(i * Math.PI / 20) * r]), 0.047, 0.005, 'counter');
            for (let i = 1; i < rim.length; i++) k.glow.stick('#ff6423', rim[i - 1]!, rim[i]!, 0.007);
        }
        // Exposed edges of the stack, with the opening left for the board.
        const edge = k.hole.decks![3]!.ring;
        const layers = k.part((stack) => {
            for (let i = 1; i < edge.length; i++) {
                const [x, y] = edge[i - 1]!, [u, v] = edge[i]!;
                const a = Math.atan2(v - y, u - x), l = Math.hypot(u - x, v - y);
                for (let j = 0; j < 6; j++) {
                    const h = 0.015 + j * 0.089;
                    stack.block(j % 2 ? '#f69a3c' : '#ffbd58', at((x + u) / 2, (y + v) / 2, h), [l + 0.02, 0.068, 0.12], [0, a, 0]);
                }
            }
        });
        const syrup = k.part((c) => {
            for (const i of [1, 2, 3, 5, 6, 22, 25, 26, 27]) {
                const [x, y] = edge[i]!, l = 0.087 + (i % 5) * 0.029;
                c.oval('#c96c18', at(x + (x - 0.3) * 0.05, y + (y - 6.25) * 0.05, -l), [0.082, l + 0.027, 0.075], undefined, 1);
                c.oval('#ffe48a', at(x + (x - 0.3) * 0.11, y + (y - 6.25) * 0.11, -l * 0.68), [0.018, l * 0.41, 0.018]);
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
        const grip = new T.Vector3(), axis = new T.Vector3(0, 0, 1);
        let splat = false;
        k.when('land', (e) => {
            if (e.id !== 'stack' || splat || e.v < 5) return;
            splat = true;
            k.fx.drops(at(e.x, e.y, e.z), { colours: ['#ce671a', gold], n: 38, size: 0.058, speed: 1.8 });
            k.fx.shake(0.23);
            k.fx.ring(at(e.x, e.y, e.z + 0.02), gold, 0.52);
            k.sound.hiss(0.18, 0.43, 620, 1);
            k.sound.tone(240, 0.29, 0.38, 'triangle', 0, 0.21);
        });
        k.each((n) => {
            const t = into(clock, n.t), flip = n.on('flip'), free = n.on('flip:end');
            if (flip < 0) splat = false;
            head.rotation.set(-0.49 * (T.MathUtils.smoothstep(flip, 1.1, 1.83) - T.MathUtils.smoothstep(free, 0.94, 1.5)), 0.52, 0, 'YXZ');
            const up = T.MathUtils.smoothstep(t, clock.on, clock.on + 0.48) - T.MathUtils.smoothstep(t, clock.period - 1, clock.period);
            const warn = T.MathUtils.smoothstep(t, clock.on - 1, clock.on);
            lamp.rotation.z = Math.PI * (warn - T.MathUtils.smoothstep(t, clock.period - 1, clock.period - 0.7));
            lamp.scale.setScalar(1 + 0.24 * Math.sin(Math.PI * up));
            ring.material.opacity = 0.36 - 0.2 * up;
            const s = flip < 0 ? 0 : k.carried('flip', flip);
            const [x, h, z] = k.along('flip', s).at;
            const back = T.MathUtils.smoothstep(free, 0.18, 1.24);
            pan.position.set(x + back * (px - x), h + back * (0.02 - h) + (flip < 0 ? up : back * up) * 0.53 - 0.042 + (1 - s + back) * (flip < 0 ? 0.031 : 0.004), z - back * (py + z));
            pan.rotation.x = flip < 0 ? 0.11 * Math.sin(Math.PI * warn) - 0.14 * Math.sin(Math.PI * up) : 0;
            pan.rotation.z = -0.14 * (1 - s + back) - 0.3 * Math.sin(s * Math.PI);
            // Turn the handle outwards as the pan rises past the cook's face.
            pan.rotation.y = -1.1 * T.MathUtils.smoothstep(s - back, 0.38, 0.94);
            grip.set(-0.13, 0.15, -0.65).applyQuaternion(pan.quaternion).add(pan.position).sub(sleeve.position);
            sleeve.scale.z = grip.length();
            sleeve.quaternion.setFromUnitVectors(axis, grip.normalize());
            cake.scale.setScalar(1 + 0.86 * T.MathUtils.smoothstep(free, 0.13, 1.41));
            if (free < 0) {
                cake.position.copy(pan.position);
                cake.position.y += 0.015;
                cake.rotation.copy(pan.rotation);
            } else {
                const f = T.MathUtils.clamp((free - 0.085) / 1.55, 0, 1);
                cake.position.set(x + (cookX - x) * f, h - 0.028 + (1.986 - h) * f + 4.65 * f * (1 - f), z - (cookY + z) * f);
                cake.rotation.set(n.calm ? 0 : f * Math.PI * 2, 0, 0);
            }
            const spill = T.MathUtils.smoothstep(free, 1.25, 1.95);
            layers.scale.y = 1 - (n.calm ? 0 : 0.095) * Math.sin(spill * Math.PI * 2) * (1 - spill);
            syrup.visible = spill > 0;
            syrup.scale.y = spill;
            butter.position.set(0.63 + spill * 0.45, 0.566 + 0.046 * Math.sin(spill * Math.PI), -7.33 + spill * 0.27);
        });
    },
});
