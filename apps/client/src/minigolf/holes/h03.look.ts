import * as T from 'three';
import type { Model } from '../../world/model.ts';
import { look, type Kit } from '../look.ts';
import { postsOf } from '../sim.ts';

const ink = '#302039', oak = '#8b4134', honey = '#d37b43', gilt = '#ffbd47', paper = '#fff1be';
const jackets = ['#fa302e', '#12adac', '#ffae20', '#6043ac', '#ed4673', '#1573b6', '#76bd46'];
const half = Math.PI / 2;

function volume(m: Model, colour: string, w: number, h: number, target: boolean) {
    const t = target ? 0.095 : 0.045;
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
    const post = postsOf(k.hole)[0]!;
    const [x, y] = post.at;
    const land = k.hole.decks!.find(d => d.id === 'bridge')!.when!.after!;
    m.block(oak, at(-1.86, 4.325, 0.01), [0.86, 0.22, 2.25]);
    m.block(honey, at(-1.86, 4.325, 0.13), [0.86, 0.04, 2.25]);
    const foot = k.post(0, b => {
        b.add(new T.CylinderGeometry(post.r, post.r, 0.15, 32), jackets[0]!, [0, 0.075, 0]);
        b.add(new T.CylinderGeometry(post.r + 0.004, post.r + 0.004, 0.022, 32), gilt, [0, 0.113, 0]);
    });
    // The last two turn inward to tip the atlas-sized book off its long edge.
    const row = Array.from({ length: 10 }, (_, i) => {
        const h = i ? 0.34 + 0.04 * i : post.tall! - 0.15;
        const a = i === 0 ? -0.5 : i < 7 ? 0 : (i - 6) * Math.PI / 6;
        const cx = i === 0 ? x : i < 8 ? -1.99 : i === 8 ? -1.86 : -1.64;
        const cy = i === 0 ? y : i < 8 ? 3.13 + i * 0.217 : 4.82;
        const book = k.part(b => volume(b, jackets[i % jackets.length]!, i ? 0.32 : 0.43, h, !i), at(cx, cy, 0.15));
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
    const pages = Array.from({ length: 4 }, () => k.part(b => {
        b.block(paper, [0, 0, 0], [0.21, 0.006, 0.27]);
        for (let i = -2; i < 3; i++) b.block(ink, [0, 0.004, i * 0.034], [0.13, 0.002, 0.009]);
    }));
    let rock = 0, last = -1;
    k.when('post', e => { if (e.id === 'books:soft') rock = 0.42; });
    k.each(n => {
        const t = n.on('books');
        rock = Math.max(0, rock - n.dt);
        foot.scale.y = t < 0 ? 1 : Math.max(0.001, 1 - t * 4);
        row.forEach(({ book, cx, cy, a }, i) => {
            const start = i * 0.22;
            const p = T.MathUtils.clamp((t - start) / 0.36, 0, 1);
            const lean = !i && t < 0 ? rock * Math.sin(rock * 22) * 0.4 : p * p * (i === 9 ? 0.35 : 1.17);
            book.rotation.set(-lean, -a, 0, 'YXZ');
            if (!i) book.position.set(x - p * 0.17, 0.15, -y - p * 0.37);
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
        if (last < land && t >= land && t < land + 0.5) {
            sound.tone(108, 0.65, 0.55, 'triangle', 0, 0.25);
            sound.hiss(0.46, 0.48, 540, 2);
            fx.flash(at(-0.5, 4.2, 0.6), '#ffcf74', 2, 0.72);
            fx.shake(0.65);
            for (const u of [3.45, 4.15, 5]) {
                const edge = at(-0.23, u, k.floor(-0.23, u, 'bridge') + 0.06);
                fx.puff(edge, { n: 11, speed: 0.9 });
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
    const { still: m, at } = k;
    // A tall case beyond the flag and a low one at the first corner.
    for (const [x, y, w, rows] of [[0, 7.39, 4.35, 4], [1.01, 1.47, 1.92, 2]] as const) {
        const height = rows * 0.48;
        m.block(ink, at(x, y + 0.16, height / 2 - 0.05), [w, height + 0.1, 0.07]);
        for (const side of [-1, 1]) m.block(oak, at(x + side * w / 2, y, height / 2 - 0.05), [0.09, height + 0.1, 0.4]);
        for (let j = 0; j <= rows; j++) {
            const h = j * 0.48;
            m.block(honey, at(x, y, h - 0.02), [w + 0.16, 0.08, 0.42]);
            m.block(gilt, at(x, y - 0.215, h), [w + 0.15, 0.012, 0.012]);
            if (j === rows) break;
            let a = x - w / 2 + 0.058;
            for (let i = 0; a < x + w / 2 - 0.19; i++) {
                const wide = 0.094 + ((i * 3 + j) % 5) * 0.022;
                const tall = 0.28 + ((i * 7 + j * 3) % 9) * 0.014;
                const c = jackets[(i * 4 + j) % jackets.length]!;
                m.block(c, at(a + wide / 2, y, h + 0.02 + tall / 2), [wide, tall, 0.29]);
                m.block(paper, at(a + wide / 2, y, h + 0.02 + tall), [wide - 0.018, 0.009, 0.25]);
                for (const dy of [0.07, tall - 0.04]) m.block(i % 3 ? gilt : paper, at(a + wide / 2, y - 0.148, h + dy), [wide * 0.94, 0.02, 0.01]);
                a += wide + 0.006;
            }
        }
    }
    for (const [x, y, h, title] of [[1.01, 1.23, 0.62, 'Gröt i 80 dagar'], [1.14, 7.15, 1.48, 'Kurt på hal is']] as const) {
        m.block(gilt, at(x, y + 0.018, h + 0.15), [1.56, 0.36, 0.05]);
        k.sign(x, y - 0.015, h, 1.5, 0.3, title, { fg: paper, bg: ink });
    }
    // Raised page edges and ribbon on the atlas.
    for (const x of [0.594, 2.166]) {
        for (let i = 0; i < 4; i++) m.stick(i ? paper : honey, at(x, 3.8, -0.02 * i), at(x, 5.45, 0.46 - 0.02 * i), 0.009);
    }
    for (const i of [0, 1]) k.mover(i, (b, _, mv) => {
        b.block(gilt, [0, 0.055, 0], [mv.len * 2, 0.11, 0.08]);
        for (let j = -4; j <= 4; j++) b.block(ink, [j * 0.13, 0.055, 0], [0.05, 0.1, 0.084], [0, 0, -0.42]);
    }, (g, _, n) => {
        const p = n.on('books');
        g.scale.y = T.MathUtils.clamp((2.5 - p) * 8, 0.001, 1);
        g.visible = p < 2.5;
    });
    k.mover(2, b => {
        for (const side of [-1, 1]) {
            b.block(honey, [0.14 * side, 0.15, 0], [0.025, 0.22, 0.14]);
            for (const z of [-0.05, 0.05]) b.add(new T.CylinderGeometry(0.038, 0.038, 0.03, 12).rotateX(half), ink, [side * 0.105, 0.038, z]);
        }
        for (const h of [0.073, 0.208]) b.block(gilt, [0, h, 0], [0.33, 0.026, 0.14]);
        for (let i = 0; i < 5; i++) b.block(jackets[i]!, [0.05 * i - 0.1, 0.27, 0], [0.045, 0.1, 0.105]);
        b.block('#28bfa9', [0, 0.139, 0], [0.22, 0.1, 0.12]);
    });
}

export default look({
    colours: { felt: '#237585', wall: '#512548', top: '#ffcb75', flag: '#ff483c', sign: '#31234c', accent: '#fdab39', sky: '#25205d' },
    decks: { atlas: { felt: '#68ac85' }, bridge: { felt: '#ffe6ad', wall: '#913355' }, shelf: { felt: '#337c68' } },
    cuts: [{ on: 'books', for: 3.4, eye: [1, -2, 6], at: [-0.8, 3, 0] }],
    build(k) {
        library(k);
        cascade(k);
    },
});
