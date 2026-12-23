import * as T from 'three';
import type { Model } from '../../world/model.ts';
import { look, type Kit } from '../look.ts';
import { postsOf } from '../sim.ts';

const red = '#ee3048', cream = '#fff1cb', honey = '#ffb534', ink = '#311936', blue = '#224578', mint = '#47e9c8';
const oak = '#ba5936', brass = '#ffc75a', silver = '#d7e6f4';

export default look({
    colours: { felt: '#13877e', wall: '#961939', top: honey, flag: red, sign: ink, accent: brass, sky: '#c984a3' },
    decks: { jump: { felt: red }, stall: { felt: '#128378' } },
    slow: [{ on: 'tins', for: 0.44, rate: 0.46 }],
    cuts: [
        { on: 'tins', for: 0.83, eye: [-0.42, -2.58, 1.62], follow: true },
        { on: 'tins', after: 0.83, for: 1.7, eye: [0.18, 1.84, 2.16], at: [0, 4.65, 0.67] },
    ],
    build(k) {
        counter(k);
        stall(k);
        pyramid(k);
    },
});

function pyramid(k: Kit) {
    let touched = -1;
    k.when('post', (e) => {
        if (e.id !== 'tins:soft') return;
        touched = e.t;
        k.sound.tone(910, 0.15, 0.14, 'triangle');
        k.sound.tone(1180, 0.1, 0.11, 'triangle', 0.08);
    });
    k.when('tins', (e) => {
        const p = k.at(e.x, e.y, e.z + 0.08);
        k.fx.sparks(p, { colours: [cream, honey, mint], n: 30, speed: 3.1 });
        k.fx.flash(p, honey, 0.36, 0.24);
        k.fx.shake(0.35);
        k.sound.hiss(0.2, 0.36, 3700, 2);
        for (const [j, hz] of [420, 1150, 735, 970, 540, 1420].entries()) {
            k.sound.tone(hz, 0.28, 0.13, 'triangle', j * 0.055, 0.75);
            k.sound.tone(hz * 1.46, 0.12, 0.08, 'sine', 0.78 + j * 0.071);
        }
        k.sound.bell();
    });
    // The bottom three are the switches. Each level balances on the rims below.
    const posts = postsOf(k.hole);
    const gap = posts[1]!.at[0] - posts[0]!.at[0], height = posts[0]!.tall!;
    for (let i = 0; i < 6; i++) {
        const level = i < 3 ? 0 : i < 5 ? 1 : 2;
        const x = (level === 0 ? i - 1 : level === 1 ? i - 3.5 : 0) * gap, y = posts[0]!.at[1];
        const make = (m: Model) => {
            const colour = [red, blue, red, '#05aeaa', '#05aeaa', honey][i]!;
            m.add(new T.CylinderGeometry(0.214, 0.214, height - 0.02, 28), colour, [0, 0, 0]);
            for (const s of [-1, 1]) {
                m.add(new T.CylinderGeometry(0.22, 0.22, 0.02, 28), silver, [0, 0.19 * s, 0]);
                m.add(new T.CylinderGeometry(0.215, 0.215, 0.014, 28), cream, [0, 0.155 * s, 0]);
            }
            // Bull's-eye labels and a pull ring.
            for (const [j, r] of [0.127, 0.087, 0.044].entries())
                m.add(new T.CylinderGeometry(r, r, 0.057, 24), j === 1 ? red : cream, [0, 0, 0.187 + j * 0.004], undefined, [Math.PI / 2, 0, 0]);
            m.add(new T.TorusGeometry(0.045, 0.009, 5, 14), '#76869d', [0, 0.202, 0.035], [1, 1, 1.4], [Math.PI / 2, 0, 0]);
        };
        const can = i < 3 ? k.post(i, make) : k.part(make);
        const side = i === 0 || i === 3 || i === 5 ? -1 : 1;
        const end = [3.65, 4.32, 3.58, 4.46, 5.12, 5.27][i]!;
        k.each((n) => {
            const time = n.on('tins');
            if (n.since < 0) touched = -1;
            const wobble = touched < 0 || n.calm || time >= 0 ? 0 : Math.max(0, 1 - (n.since - touched) * 3) * Math.sin((n.since - touched) * 48);
            const t = Math.max(0, Math.min(1, time / (0.56 + i * 0.055)));
            const roll = Math.max(0, Math.min(1, (time - 0.56 - i * 0.055) / 0.46));
            const u = 1 - (1 - roll) ** 2;
            const start = height * (level + 0.5);
            const h = start + (0.12 - start) * t + (2.9 + 0.4 * (i % 3)) * t * (1 - t) + 0.08 * Math.abs(Math.sin(roll * 2 * Math.PI)) * (1 - roll);
            can.position.set(...k.at(x + (1.53 * side - x) * (1 - (1 - t) ** 1.48) + side * 0.39 * u + wobble * 0.025 * level, y + (end - y) * t + (i === 1 ? 0.43 : i === 2 ? -0.21 : 0) * Math.sin(Math.PI * t), h));
            can.rotation.set((i % 2 ? -1 : 1) * (0.5 + 2 * (i % 3)) * Math.PI * t, 0, side * (2 * Math.PI * t + 1.78 * u) + wobble * 0.09, 'ZXY');
        });
    }
}

function counter(k: Kit) {
    const { still: m, at } = k;
    for (let i = -7; i <= 7; i++) {
        const x = i * 0.3;
        m.block(i % 2 ? '#c97945' : '#db9151', at(x, 3.8, -0.119), [0.298, 0.05, 7.5]);
        m.block(i % 2 ? red : cream, at(x, 0.025, -0.018), [0.3, 0.16, 0.035]);
        m.block(oak, at(x, 0.025, 0.059), [0.3, 0.02, 0.066]);
    }
    for (const s of [-1, 1]) {
        m.block(blue, at(2.22 * s, 3.8, -0.05), [0.07, 0.11, 7.5]);
        for (let i = 0; i < 10; i++) {
            const y = 0.32 + i * 0.28;
            m.oval(i % 2 ? red : cream, at(1.84 * s, y, -0.005), [0.18, 0.115, 0.18]);
        }
    }
    // A ladder of bright arrowheads set into the slope.
    const ramp = k.hole.decks!.find((d) => d.id === 'jump')!.ring;
    for (const f of [0.18, 0.42, 0.66, 0.9]) {
        const y = ramp[0]![1] + (ramp[2]![1] - ramp[0]![1]) * f;
        const x = ((ramp[0]![0] + ramp[1]![0]) * (1 - f) + (ramp[2]![0] + ramp[3]![0]) * f) / 2;
        const point = (a: number, b: number) => at(a, b, k.floor(a, b, 'jump') + 0.012);
        for (const side of [-1, 1]) k.glow.stick(cream, point(x, y), point(x + side * 0.078 - 0.012, y - 0.045), 0.013);
    }
    for (const s of [-1, 1]) {
        for (let j = 0; j < 8; j++) {
            const x = 0.08 + s * 0.36, y = 4.65 + 0.13 * j;
            m.block(cream, at(x, y, k.floor(x, y, 'stall') + 0.005), [0.036, 0.01, 0.064]);
        }
    }
    k.pool(...k.hole.cup, 0.5, honey, 'stall');
}

function stall(k: Kit) {
    const { still: m, at } = k;
    const lamps: ReturnType<Kit['at']>[] = [];
    for (const s of [-1, 1]) {
        m.block(red, at(2.07 * s, 6.85, 1.12), [0.22, 2.44, 0.42]);
        for (const h of [0.09, 0.29, 1.94, 2.15]) m.block(honey, at(2.07 * s, 6.85, h), [0.245, 0.07, 0.435]);
        for (let i = 0; i < 10; i++) lamps.push(at(2.07 * s, 6.62, 0.44 + i * 0.16));
    }
    m.block(blue, at(0, 7.32, 1.04), [4.32, 2.27, 0.13]);
    for (let i = -7; i <= 7; i++) {
        const x = i * 0.3, colour = i % 2 ? red : cream;
        m.block(colour, at(x, 6.93, 2.33), [0.3, 0.08, 1.18], [0.32, 0, 0]);
        m.oval(colour, at(x, 6.39, 2.13), [0.162, 0.15, 0.04], undefined, 1);
        lamps.push(at(x, 6.33, 2.1));
    }
    m.block(oak, at(0, 6.47, 2.14), [4.46, 0.085, 0.12]);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) lamps.push(at(0.08 + i * 0.06 * s, 7.22, 1.37 + i * 0.061));
    const bulbs = k.bulbs(lamps, { colours: [cream, honey], period: 0.55 });
    const shelf = k.part((b) => {
        for (const y of [0, 0.72]) {
            const centre = y ? 1.15 : 0, width = y ? 1.6 : 3.9;
            b.block(oak, [centre, y, 0], [width, 0.085, 0.49]);
            b.block(brass, [centre, y, 0.252], [width, 0.032, 0.02]);
            for (let i = 0; i < 3; i++) {
                const x = 0.64 + i * 0.49, c = [mint, red, honey][(i + (y ? 1 : 0)) % 3]!;
                // Little long-eared toy rabbits.
                b.oval(c, [x, y + 0.165, 0], [0.144, 0.15, 0.118]);
                b.oval(c, [x, y + 0.334, 0], [0.17, 0.137, 0.132]);
                for (const s of [-1, 1]) {
                    b.oval(c, [x + 0.073 * s, y + 0.49, 0], [0.049, 0.135, 0.05], [0, 0, -s * 0.21]);
                    b.oval(ink, [x + 0.065 * s, y + 0.35, 0.111], [0.019, 0.027, 0.016]);
                }
                b.oval(cream, [x, y + 0.3, 0.123], [0.059, 0.039, 0.03]);
            }
        }
    }, at(0, 7, 0.53));
    const fur = '#ce6d31', peach = '#ffd498';
    const bear = k.part((b) => {
        b.oval(fur, [0, 0.42, 0], [0.395, 0.442, 0.318], undefined, 1);
        b.oval(peach, [0, 0.36, 0.225], [0.305, 0.245, 0.13], undefined, 1);
        for (const s of [-1, 1]) {
            b.oval(fur, [0.32 * s, 0.15, 0.25], [0.18, 0.19, 0.2], undefined, 1);
            b.oval(peach, [0.32 * s, 0.15, 0.41], [0.118, 0.12, 0.05]);
            b.oval(fur, [s * 0.334, 1.17, 0], [0.178, 0.175, 0.1], undefined, 1);
            b.oval(peach, [s * 0.334, 1.17, 0.07], [0.112, 0.112, 0.06]);
            b.oval(ink, [s * 0.173, 1, 0.29], [0.043, 0.055, 0.039]);
            b.oval(cream, [s * 0.17, 1.02, 0.323], [0.015, 0.016, 0.01]);
        }
        b.oval(fur, [0, 0.94, 0], [0.458, 0.397, 0.34], undefined, 2);
        b.oval(peach, [0, 0.838, 0.285], [0.21, 0.14, 0.123], undefined, 1);
        b.oval(ink, [0, 0.89, 0.394], [0.085, 0.052, 0.048], undefined, 1);
        b.oval(red, [0, 0.615, 0.03], [0.405, 0.096, 0.34], undefined, 1);
        b.oval(fur, [-0.38, 0.47, 0.1], [0.135, 0.246, 0.134], [0, 0, -0.4], 1);
    }, at(-1.13, 6.89, 0.575));
    const paw = k.part((b) => {
        b.oval(fur, [0, 0.18, 0], [0.129, 0.288, 0.122], undefined, 1);
        b.oval(peach, [0, 0.316, 0.09], [0.086, 0.1, 0.035]);
    }, at(-0.82, 6.71, 1.1));
    k.each((n) => {
        const t = n.on('tins'), go = t >= 0 && t < 2;
        const shake = go && !n.calm ? Math.sin(37 * t) * Math.max(0, 1 - t * 1.7) : 0;
        shelf.position.y = 0.53 + 0.044 * shake;
        bear.position.y = shelf.position.y + 0.045;
        paw.position.y = shelf.position.y + 0.57;
        paw.rotation.z = -1.84 + (go ? Math.min(1, t * 5, (2 - t) * 4) * (1.21 + (n.calm ? 0 : 0.49 * Math.sin(t * 15))) : 0);
        bulbs.how = go ? 'run' : 'on';
    });
    m.block(ink, at(0, 6.68, 0.042), [4.05, 0.27, 0.48]);
    m.block(mint, at(0, 6.43, 0.075), [4.05, 0.039, 0.02]);
    for (let i = 0; i < 6; i++) {
        const duck = k.part((b) => {
            b.oval(honey, [0, 0.087, 0], [0.168, 0.106, 0.09], undefined, 1);
            b.oval(cream, [-0.02, 0.085, 0.068], [0.089, 0.055, 0.026]);
            b.oval(honey, [0.095, 0.199, 0], [0.094, 0.092, 0.084], undefined, 1);
            b.oval(ink, [0.115, 0.22, 0.078], [0.015, 0.02, 0.013]);
            b.oval(red, [0.191, 0.177, 0], [0.074, 0.025, 0.059]);
        });
        k.each((n) => {
            const x = ((n.t * 0.34 + i * 0.72) % 4.32) - 2.16;
            duck.position.set(...at(x, 6.8, 0.178));
        });
    }
}
