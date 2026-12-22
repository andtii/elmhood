import * as T from 'three';
import type { Model } from '../../world/model.ts';
import { look, type Kit } from '../look.ts';
import { postsOf } from '../sim.ts';

const ink = '#302039', oak = '#8b4134', honey = '#d37b43', gilt = '#ffbd47', paper = '#fff1be';
const jackets = ['#fa302e', '#12adac', '#ffae20', '#6043ac', '#ed4673', '#1573b6', '#76bd46', '#ff763d', '#a548ac', '#23c9c4'];
const half = Math.PI / 2;
const landing = (k: Kit) => k.hole.decks!.find(d => d.id === 'bridge')!.when!.after!;

function volume(m: Model, colour: string, w: number, h: number, target: boolean) {
    const t = target ? 0.095 : 0.054;
    m.block(paper, [0, h / 2, 0], [w - 0.02, h - 0.028, t * 1.8]);
    for (const z of [-t, t]) m.block(colour, [0, h / 2, z], [w, h, 0.018]);
    m.block(colour, [-w / 2, h / 2, 0], [0.038, h, t * 2.2]);
    for (const y of [0.1, 0.88]) m.block(gilt, [-0.01, y * h, 0], [w + 0.025, 0.021, 2 * t + 0.023]);
    if (target) {
        for (const [i, c] of [gilt, ink, paper, colour].entries())
            m.add(new T.CylinderGeometry(0.18 - i * 0.044, 0.18 - i * 0.044, 0.015, 32).rotateX(half), c, [0, h * 0.52, t + 0.013 + i * 0.01]);
    } else m.block(paper, [0, h * 0.56, t + 0.011], [w * 0.5, h * 0.24, 0.008]);
}

function cascade(k: Kit) {
    const { still: m, at, fx, sound } = k;
    const post = postsOf(k.hole)[0]!, land = landing(k);
    const [x, y] = post.at;

    m.block(oak, at(-1.86, 4.325, 0.01), [0.86, 0.22, 2.25]);
    m.block(honey, at(-1.86, 4.325, 0.13), [0.86, 0.04, 2.25]);
    const foot = k.post(0, b => {
        b.add(new T.CylinderGeometry(post.r, post.r, 0.15, 32), jackets[0]!, [0, 0.075, 0]);
        b.add(new T.CylinderGeometry(post.r + 0.004, post.r + 0.004, 0.022, 32), gilt, [0, 0.113, 0]);
    });
    // The last two turn inward to tip the atlas-sized book off its long edge.
    const row = Array.from({ length: 10 }, (_, i) => {
        const h = i ? 0.49 + 0.052 * i : post.tall! - 0.15;
        const a = i === 0 ? -0.5 : i < 7 ? 0 : (i - 6) * Math.PI / 6;
        const cx = i === 0 ? x : i < 8 ? -1.99 : i === 8 ? -1.86 : -1.64;
        const cy = i === 0 ? y : i < 8 ? 3.13 + i * 0.217 : 4.82;
        const book = k.part(b => volume(b, jackets[i % jackets.length]!, i ? 0.34 : 0.43, h, !i), at(cx, cy, 0.15));
        return { book, cx, cy, a };
    });
    const deck = k.deck('bridge');
    const slope = Math.atan2(k.floor(-0.8, 5.45, 'bridge'), 2.25);
    const length = 2.25 / Math.cos(slope);
    const cover = k.part(b => {
        b.block('#913355', [0.62, -0.075, 0], [1.24, 0.045, length]);
        b.block(paper, [0.62, -0.025, 0], [1.2, 0.055, length - 0.04]);
        for (const edge of [0.015, 1.225]) b.block(gilt, [edge, 0.024, 0], [0.034, 0.14, length]);
        for (const side of [-1, 1]) {
            b.block(honey, [0.62, -0.038, side * (length / 2 - 0.019)], [1.19, 0.005, 0.004]);
            for (let i = 0; i < 8; i++) b.block('#dca964', [0.62 + side * 0.3, 0.004, (i - 3.5) * 0.21], [0.39, 0.003, 0.018]);
        }
        b.block('#9f5347', [0.62, 0.006, 0], [0.014, 0.004, length]);
    }, at(-1.42, 4.325, 0.23));
    // Printed lines on both pages stay on the slope after the dust settles.
    const print = k.part(b => {
        // A mouse with round ears and a curling tail, opposite a drop capital B.
        b.add(new T.CircleGeometry(1, 24).rotateX(-half), ink, [0.29, 0.006, -0.57], [0.116, 1, 0.175]);
        b.add(new T.ConeGeometry(0.1, 0.19, 3).rotateX(half), ink, [0.29, 0.008, -0.416], [1, 0.009, 1]);
        for (const u of [0.17, 0.41]) {
            b.add(new T.CircleGeometry(0.085, 20).rotateX(-half), ink, [u, 0.008, -0.53]);
            b.add(new T.CircleGeometry(0.055, 20).rotateX(-half), '#ef8e93', [u, 0.01, -0.53]);
        }
        for (const u of [0.25, 0.33]) b.oval(paper, [u, 0.011, -0.45], [0.022, 0.001, 0.026], undefined, 1);
        b.oval('#d44659', [0.29, 0.009, -0.33], [0.035, 0.002, 0.03], undefined, 1);
        b.add(new T.RingGeometry(0.082, 0.102, 20, 1, 0, Math.PI).rotateX(-half), ink, [0.38, 0.006, -0.74]);
        b.block(oak, [-0.44, 0.005, -0.8], [0.04, 0.003, 0.28]);
        for (const z of [-0.87, -0.73]) b.add(new T.RingGeometry(0.05, 0.087, 20, 1, -half, Math.PI).rotateX(-half), oak, [-0.43, 0.007, z]);
        for (const side of [-1, 1]) for (let j = side < 0 ? 2 : 4; j < 10; j++)
            b.block('#c79768', [side * 0.29, 0.004, (j - 4.5) * 0.2], [j % 4 ? 0.41 : 0.29, 0.002, 0.02]);
        b.block('#9f5347', [0, 0.005, 0], [0.015, 0.002, length]);
    }, at(-0.8, 4.325, 0.23));
    print.rotation.x = slope;
    const pages = Array.from({ length: 4 }, () => k.part(b => {
        for (const i of [-1, 0, 1]) {
            b.block(paper, [i * 0.25, 0, i * 0.19], [0.16, 0.006, 0.2], [0.3 * i, 0, i]);
            if (!i) for (let j = -2; j < 3; j++) b.block(ink, [0, 0.004, j * 0.03], [0.1, 0.002, 0.008]);
        }
    }));
    let rock = 0, last = -1;
    k.when('post', e => { if (e.id === 'books:soft') rock = 0.42; });
    k.each(n => {
        const t = n.on('books');
        rock = Math.max(0, rock - n.dt);
        foot.visible = t < 0.25;
        foot.scale.y = t < 0 ? 1 : Math.max(0.001, 1 - t * 4);
        row.forEach(({ book, cx, cy, a }, i) => {
            const start = i * 0.205;
            const p = T.MathUtils.clamp((t - start) / 0.37, 0, 1);
            const lean = !i && t < 0 ? rock * Math.sin(rock * 22) * 0.4 : p * p * (i === 9 ? 0.21 : i === 8 ? 0.38 : i === 7 ? 0.69 : i ? 0.96 : 0.8);
            book.rotation.set(-lean, -a, 0, 'YXZ');
            if (!i) book.position.set(x - p * 0.19, 0.15, -y - p ** 3 * 0.315);
            if (t >= start && last < start && t < land) {
                sound.tone(88 + i * 19, 0.16, 0.28, 'triangle', 0, 0.55);
                sound.hiss(0.075, 0.13, 800 + 90 * i, 2);
                fx.sparks(at(cx, cy, 0.38), { n: 6, speed: 0.65, life: 0.34 });
            }
        });
        const fall = T.MathUtils.clamp((t - 2.07) / (land - 2.07), 0, 1);
        cover.rotation.set(slope, 0, half * (1 - fall * fall));
        deck.visible = t >= land;
        cover.visible = !deck.visible;
        print.visible = deck.visible;
        if (last < land && t >= land && t < land + 0.5) {
            sound.tone(108, 0.65, 0.55, 'triangle', 0, 0.25);
            sound.hiss(0.46, 0.48, 540, 2);
            fx.flash(at(-0.5, 4.2, 0.6), '#ffcf74', 0.65, 0.72);
            fx.shake(0.65);
            for (const u of [3.45, 4.15, 5]) {
                const edge = at(-0.23, u, k.floor(-0.23, u, 'bridge') + 0.06);
                fx.puff(edge, { n: 16, speed: 1.15, size: 0.24, colours: [paper, honey] });
                fx.crumbs(edge, { colours: [paper, '#fff'], n: 14, size: 0.075 });
            }
        }
        pages.forEach((g, i) => {
            const p = (t - land) / (1.45 + 0.19 * i);
            g.visible = p >= 0 && p < 1;
            if (!g.visible) return;
            g.position.set(-0.45 + (i % 2 ? 1 : -1) * p + 0.16 * Math.sin(p * 12), 0.45 + (1.3 + i * 0.15) * 4 * p * (1 - p), -3.64 - i * 0.41);
            g.rotation.set(6 * p + i, 4 * p, Math.sin(p * 13));
            g.scale.setScalar(Math.min(1, (1 - p) * 5));
        });
        last = t;
    });
}

function library(k: Kit) {
    const { still: m, at } = k, land = landing(k);
    // A tall case beyond the flag and a low one at the first corner.
    for (const [x, y, w, rows] of [[0, 7.39, 4.35, 4], [1.14, 0.83, 1.74, 1]] as const) {
        const height = rows * 0.48;
        m.block(ink, at(x, y + 0.16, height / 2 - 0.05), [w, height + 0.1, 0.07]);
        for (const side of [-1, 1]) m.block(oak, at(x + side * w / 2, y, height / 2 - 0.05), [0.09, height + 0.1, 0.4]);
        for (let j = 0; j <= rows; j++) {
            const h = j * 0.48;
            m.block(honey, at(x, y, h - 0.02), [w + 0.16, 0.08, 0.42]);
            m.block(gilt, at(x, y - 0.215, h), [w + 0.15, 0.012, 0.012]);
            if (j === rows) break;
            let a = x - w / 2 + 0.058;
            for (let i = 0; a < x + w / 2 - 0.255; i++) {
                const wide = 0.132 + ((i * 3 + j) % 5) * 0.021;
                const tall = 0.28 + ((i * 7 + j * 3) % 9) * 0.014;
                const c = jackets[(i * 4 + j) % jackets.length]!;
                m.block(c, at(a + wide / 2, y, h + 0.02 + tall / 2), [wide, tall, 0.29]);
                m.block(paper, at(a + wide / 2, y, h + 0.02 + tall), [wide - 0.018, 0.009, 0.25]);
                for (const dy of [0.07, tall - 0.04]) m.block(i % 3 ? gilt : paper, at(a + wide / 2, y - 0.148, h + dy), [wide * 0.94, 0.02, 0.01]);
                a += wide + 0.006;
            }
        }
    }
    for (const [x, y, h, title] of [[-0.64, 7.15, 1.48, 'Gröt i 80 dagar'], [1.14, 7.15, 1.48, 'Kurt på hal is']] as const) {
        m.block(gilt, at(x, y + 0.018, h + 0.15), [1.56, 0.36, 0.05]);
        k.sign(x, y - 0.015, h, 1.5, 0.3, title, { fg: paper, bg: ink });
    }
    // A mug by the short bookcase and the reader's abandoned spectacles under the bridge.
    m.add(new T.CylinderGeometry(0.17, 0.135, 0.29, 24), '#e65240', at(1.68, 1.42, 0.045));
    m.add(new T.CylinderGeometry(0.153, 0.153, 0.01, 24), '#69281c', at(1.68, 1.42, 0.19));
    m.add(new T.TorusGeometry(0.1, 0.023, 8, 24), '#e65240', at(1.85, 1.42, 0.045));
    for (const x of [-1.03, -0.55]) {
        m.add(new T.TorusGeometry(0.19, 0.036, 8, 24).rotateX(half), gilt, at(x, 4.12, -0.064));
        k.glass.add(new T.CircleGeometry(0.17, 24).rotateX(-half), '#99f4ff', at(x, 4.12, -0.062));
        m.stick(paper, at(x - 0.1, 4.1, -0.054), at(x, 4.21, -0.054), 0.012);
        const edge = x < -0.8 ? x - 0.19 : x + 0.19;
        m.stick(ink, at(edge, 4.12, -0.07), at(edge + 0.09, 4.93, -0.07), 0.018);
    }
    m.stick(gilt, at(-0.84, 4.12, -0.07), at(-0.74, 4.12, -0.07), 0.019);
    // Raised page edges on the atlas.
    for (const x of [0.594, 2.166]) {
        for (let i = 0; i < 4; i++) m.stick(i ? paper : honey, at(x, 3.8, -0.02 * i), at(x, 5.45, 0.46 - 0.02 * i), 0.009);
    }
    for (const i of [0, 1]) k.mover(i, (b, _, mv) => {
        b.block(gilt, [0, 0.055, 0], [mv.len * 2, 0.11, 0.08]);
        for (let j = -4; j <= 4; j++) b.block(ink, [j * 0.13, 0.055, 0], [0.05, 0.1, 0.084], [0, 0, -0.42]);
    }, (g, _, n) => {
        const p = n.on('books');
        g.scale.y = T.MathUtils.clamp((land - p) * 8, 0.001, 1);
        g.visible = p < land;
    });
    k.mover(2, b => {
        b.block(ink, [0, 0.045, 0], [0.31, 0.04, 0.13]);
        for (const side of [-1, 1]) {
            b.block(honey, [0.14 * side, 0.15, 0], [0.025, 0.22, 0.14]);
            for (const z of [-0.05, 0.05]) b.add(new T.CylinderGeometry(0.038, 0.038, 0.03, 12).rotateX(half), ink, [side * 0.105, 0.038, z]);
        }
        for (const h of [0.073, 0.208]) b.block(gilt, [0, h, 0], [0.33, 0.026, 0.14]);
        for (let i = 0; i < 5; i++) b.block(jackets[i]!, [0.05 * i - 0.1, 0.27, 0], [0.045, 0.1, 0.105]);
        b.block('#28bfa9', [0, 0.139, 0], [0.22, 0.1, 0.12]);
    });
}

function reading(k: Kit) {
    const { still: m, at } = k, land = landing(k);
    // The reading light hangs from a brass crook on the side of the shelf.
    m.add(new T.CylinderGeometry(0.18, 0.24, 0.57, 16), oak, at(-2.04, 6.35, 0.185));
    m.stick(gilt, at(-2.04, 6.35, 0.44), at(-2.04, 6.35, 1.94), 0.043);
    m.stick(gilt, at(-2.04, 6.35, 1.94), at(-1.63, 6.35, 2.21), 0.043);
    m.stick(gilt, at(-1.63, 6.35, 2.21), at(-1.42, 6.35, 2.21), 0.043);
    for (const [x, h] of [[-2.04, 1.94], [-1.63, 2.21], [-1.42, 2.21]] as const) m.oval(gilt, at(x, 6.35, h), [0.076, 0.076, 0.076]);
    const lamp = k.part((b, light) => {
        b.stick(ink, [0, 0, 0], [0, -0.25, 0], 0.023);
        b.add(new T.CylinderGeometry(0.13, 0.41, 0.265, 24), '#0b8978', [0, -0.36, 0]);
        b.add(new T.CylinderGeometry(0.418, 0.418, 0.04, 24), gilt, [0, -0.49, 0]);
        light.oval('#fff099', [0, -0.5, 0], [0.29, 0.245, 0.29], undefined, 1);
    }, at(-1.42, 6.35, 2.21));
    k.bulbs([at(-1.42, 6.35, 1.58)], { colours: ['#ffda71'], size: 0.8 });
    k.pool(...k.hole.cup, 0.81, '#ffcb62', 'shelf');
    // The owl's notice is tucked behind its folded wing.
    const x = 0.22, y = 4.82;
    for (let i = 0; i < 6; i++) {
        const a = Math.sin(i * 3.8) * 0.17;
        m.block(jackets[i]!, at(x, y, i * 0.12 - 0.04), [0.6, 0.12, 0.72], [0, a, 0]);
        m.block(paper, at(x, y - 0.005, i * 0.12 - 0.04), [0.56, 0.087, 0.73], [0, a, 0]);
    }
    m.oval('#b65b39', at(x, y, 0.88), [0.32, 0.35, 0.26], undefined, 1);
    for (const side of [-1, 1]) m.oval(gilt, at(x + side * 0.14, y - 0.12, 0.65), [0.09, 0.06, 0.1]);
    m.block(oak, at(x, y - 0.25, 0.87), [0.64, 0.25, 0.05]);
    k.sign(x, y - 0.28, 0.76, 0.61, 0.22, 'Schhh!', { bg: ink, fg: paper });
    const wing = k.part(b => {
        b.block(honey, [0, 0, 0], [0.65, 0.25, 0.04]);
        for (let i = -2; i <= 2; i++) b.oval(oak, [i * 0.115, 0, 0.03], [0.062, 0.11, 0.04]);
    }, at(x, y - 0.31, 0.87));
    const head = k.part(b => {
        b.oval(oak, [0, 0, 0], [0.36, 0.275, 0.28], undefined, 1);
        for (const side of [-1, 1]) {
            b.add(new T.ConeGeometry(0.114, 0.24, 6), oak, [0.218 * side, 0.17, 0], undefined, [0, 0, -side * 0.44]);
            b.oval(paper, [side * 0.145, 0, 0.185], [0.165, 0.17, 0.1], undefined, 1);
        }
        b.add(new T.ConeGeometry(0.074, 0.14, 5).rotateX(Math.PI), gilt, [0, -0.098, 0.284]);
    }, at(x, y, 1.22));
    const eyes = k.part(b => {
        for (const side of [-1, 1]) {
            b.oval(ink, [side * 0.145, 0, 0.277], [0.091, 0.105, 0.033], undefined, 1);
            b.oval('#ffffff', [side * 0.145 - 0.028, 0.032, 0.306], [0.026, 0.026, 0.012]);
        }
    }, at(x, y, 1.22));
    let swing = 0;
    k.when('wall', () => { swing = 1; });
    k.each(n => {
        const u = n.on('books') - land;
        const wake = T.MathUtils.clamp(u * 6, 0, 1);
        swing = Math.max(0, swing - n.dt * 0.5);
        lamp.rotation.z = n.calm ? 0 : 0.33 * swing * Math.sin(swing * 13);
        head.rotation.y = eyes.rotation.y = -0.23 - wake * 0.67;
        eyes.scale.y = 0.08 + 0.92 * wake;
        wing.position.y = 0.87 - 0.27 * wake;
    });
}

export default look({
    colours: { felt: '#154568', wall: '#512548', top: '#ffcb75', flag: '#ff483c', sign: '#31234c', accent: '#fdab39', sky: '#25205d' },
    decks: { atlas: { felt: '#68ac85' }, bridge: { felt: '#ffe6ad', wall: '#913355' }, shelf: { felt: '#175850' } },
    cuts: [
        { on: 'books', for: 1.53, eye: [-2.86, 3.42, 2.7], at: [-1.94, 4.13, 0.46] },
        { on: 'books', after: 1.53, for: 2.1, eye: [0.25, -0.55, 3.26], at: [-0.84, 3.48, 0.1] },
    ],
    build(k) {
        library(k);
        cascade(k);
        reading(k);
    },
});
