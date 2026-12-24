// The disc golf courses that start in this tile, as they look (the holes are in games.json, the
// drawing is the client's: apps/client/src/discgolf/course/). Sources and guesses: refs.md.
import type { CourseFile, HoleLook, Thing, XZ } from '../../../apps/client/src/discgolf/course/courses.ts';
import type { MeasuredTree } from '../../../apps/client/src/world/nature/placement.ts';
import games from './games.json';

// ---- the 18-hole course's front nine, as measured in the owner's photos: a tee's mat gives the scale,
// so what stands by it is written from the mat's middle: metres on along the line of play, then to
// the right. When a tee is moved in games.json, all of it goes along.
const holes = games.boards.find((b) => b.id === 'discgolf18')!.holes;
/** The angle of a hole's `leg`th stretch, and the place `on` and `right` of where that begins. */
export const angleOf = (n: number, leg = 0) => { const h = holes[n - 1]!, l = [h.tee, ...h.via ?? [], h.basket], a = l[leg]!, b = l[leg + 1]!; return Math.atan2(b.z - a.z, b.x - a.x); };
export const by = (n: number, on: number, right: number, leg = 0): XZ => {
    const h = holes[n - 1]!, p = [h.tee, ...h.via ?? [], h.basket][leg]!, a = angleOf(n, leg), c = Math.cos(a), s = Math.sin(a), r = (v: number) => Math.round(v * 10) / 10;
    return [r(p.x + on * c - right * s), r(p.z + on * s + right * c)];
};
/** `on` before a hole's basket, seen from where one comes. */
const green = (n: number, on: number, right: number): XZ => { const h = holes[n - 1]!, leg = (h.via ?? []).length, a = [h.tee, ...h.via ?? []][leg]!; return by(n, Math.hypot(h.basket.x - a.x, h.basket.z - a.z) + on, right, leg); };
const tree = (at: XZ, high: number, crown: number, sp: MeasuredTree[4] = 'linden'): MeasuredTree => [...at, high, crown, sp];
const rock = (at: XZ, r: number): Thing => ({ kind: 'rock', at, r });
/** A plate read by who comes along the hole. */
const plate = (n: number, at: XZ, y: number, w: number, h: number, text: string, posts: 0 | 1 | 2 = 0, paper = '#e9e9e4', ink = '#1b1c1c', turn = 0, leg = 0): Thing => ({ kind: 'plate', at, a: angleOf(n, leg) + Math.PI / 2 + turn, y, w, h, text, ink, paper, posts });
/** The short mats of 7 and 9 stand where the played line bends the first time. */
const SHORT = 1;

const near: MeasuredTree[] = [
    // 1: the old oak on its rock and the apple tree: the two the tee was placed by
    [562.5, 664.5, 20, 6, 'oak'], [582.5, 672.5, 8, 3.6, 'maple'],
    // 2
    tree(by(2, 9.3, -2.9), 25, 4.2), tree(by(2, 25.6, 3.9), 26, 3.7),
    // 3
    tree(by(3, -10.9, 1.9), 22, 2.8, 'pine'), tree(by(3, -7.9, -5.1), 22, 3, 'pine'), tree(by(3, -2.8, -4.8), 25, 3.4, 'spruce'), tree(by(3, 4.6, 3.6), 22, 3.4), tree(by(3, 9, -5), 25, 3.7),
    // 4: two beeches close by the mat on its left
    tree(by(4, -0.9, -2.7), 25, 3.4), tree(by(4, 0.5, -2.1), 26, 3.5), tree(by(4, 8, 2.6), 25, 3.2), tree(by(4, 9.1, 7.5), 25, 3.7),
    // 5
    tree(by(5, 4.7, -6.4), 21, 2.8, 'birch'), tree(by(5, 9, -8), 20, 2.4, 'birch'),
    // two old spruces behind its basket on the right, a dead birch in the lane short of it
    tree(green(5, 1.6, 3.2), 27, 3.8, 'spruce'), tree(green(5, 0.5, 8), 26, 3.7, 'spruce'), tree(green(5, -14, -4.5), 9, 1.4, 'birch'),
    // 6
    tree(by(6, 7.5, -3.3), 25, 3.5), tree(by(6, 12.4, -2.4), 22, 2.6), tree(by(6, 20.6, 5.6), 26, 3.7), tree(green(6, 4.5, 3.4), 27, 4),
    // 7: a beech at the deck's edge, and the two trees one has to throw between
    tree(by(7, -2.6, -1.7), 24, 3), tree(by(7, 3.5, 2.9), 25, 3.8),
    tree(by(7, 4.8, -4.5, SHORT), 27, 4.8), tree(by(7, 8.3, 1.9, SHORT), 27, 4.2), tree(by(7, 10.5, -2.4, SHORT), 25, 3.2), tree(by(7, 15.9, -4.4, SHORT), 25, 3.4), tree(by(7, 11.5, 6.1, SHORT), 26, 3.8),
    // 8
    tree(by(8, 1.8, -2.7), 25, 3.5), tree(by(8, 4.9, -2.8), 25, 3.2), tree(by(8, 7.4, -3), 24, 2.7), tree(by(8, 6.8, 6), 26, 3.7), tree(green(8, 3, -4), 25, 3.4), tree(green(8, 1.5, 4.6), 24, 3, 'birch'),
    // 9: the knotty old tree by the wall, another behind it; then those by the short mat
    tree(by(9, 2.6, -1.9), 24, 5.1), tree(by(9, 8.6, -6), 22, 3.5), tree(by(9, 2.2, 1.6), 23, 2.4), tree(by(9, -1.4, 3.2), 11, 1.8, 'birch'),
    tree(by(9, 0.9, -2.9, SHORT), 25, 4), tree(by(9, 3.6, 2.4, SHORT), 21, 2.2),
];

const details: Record<number, HoleLook> = {
    1: { width: 24, sign: [0.8, 2.1] },
    2: { width: 24, sign: [0.1, -2.5] },
    // (a raised deck behind the mat, for a longer throw: no sign there tells how long)
    3: { width: 24, sign: [3.2, -2.6], extra: [{ at: by(3, -9, -0.8), length: 82, sign: false, pad: { l: 2.8, w: 2, deck: 1.8 } }] },
    4: { width: 24, sign: [3.1, 2.5] },
    5: { width: 24, sign: [0.2, -1.9], pad: { l: 3.5, w: 2.2, bare: true } },
    6: { width: 24, sign: [2.9, -2.9] },
    7: { width: 24, sign: [-3.2, -0.3], pad: { l: 3, w: 2, deck: 2.4, flat: true }, extra: [
        { at: by(7, 0, 0, SHORT), length: 64, sign: [2.7, -2.3] },
        { at: green(7, -8, 6), length: 10, drop: true, sign: [0.3, 0.9] },
    ] },
    8: { width: 24, sign: [2.3, 2.3] },
    9: { width: 24, sign: [-2.7, 0.7], pad: { l: 2.8, w: 2, deck: 1.8, flat: true }, extra: [
        { at: by(9, 0, 0, SHORT), length: 84, sign: [1.1, 1.9] },
        { at: by(9, 25, 3.2, SHORT), length: 59, drop: true, sign: [0.4, 0.8] },
    ] },
};

const things: Thing[] = [
    plate(1, by(1, 3.9, 0), 0.24, 1, 0.16, 'Avgift / Greenfee', 2, '#dde4e2', '#33413f'),
    rock([561.4, 665.6], 1), { kind: 'heap', at: [594.5, 655.5], r: 2.4, h: 0.7 },
    // the mound of stones behind basket 1, and the boulder to its left
    { kind: 'heap', at: green(1, 5, 3.4), r: 2.8, h: 0.9 }, rock(green(1, 1, -7.5), 1.2),
    // 2: rubble where the wall ends, a heap and old trunks by the lane
    { kind: 'heap', at: by(2, 14, -3.4), r: 1.3, h: 0.45 }, { kind: 'heap', at: by(2, 3, -4, 1), r: 1.6, h: 0.5 }, { kind: 'log', at: by(2, 0, -6, 1), a: angleOf(2) + 0.3, l: 3.2, r: 0.17 },
    rock(by(2, 9, 2.8, 1), 0.35), rock(by(2, 6, -1.8, 2), 0.3), rock(by(2, 10, 3, 2), 0.3), { kind: 'stump', at: green(2, 4, -3), r: 0.24, h: 0.7 }, { kind: 'heap', at: green(2, -7.5, -7.2), r: 1.6, h: 0.5 }, rock(green(2, -5.5, 2.4), 0.45),
    // 3
    { kind: 'stump', at: by(3, -6.3, 4.1), r: 0.3, h: 0.5 }, rock(by(3, 6, -3.4), 0.4), rock(by(3, 13, 2.8), 0.35), rock(by(3, 4, 3.4, 1), 0.4), { kind: 'heap', at: green(3, -9, -4.4), r: 1.5, h: 0.45 }, rock(green(3, -5, -3.5), 0.4), { kind: 'heap', at: green(3, -9.5, 9.6), r: 1.3, h: 0.4 }, rock(by(3, 1.6, 2.4), 0.4),
    // 4
    { kind: 'table', at: by(4, 3.6, -6.4), a: angleOf(4) + 0.5 }, rock(by(4, 1.3, 2.4), 0.55), rock(by(4, 2.4, -3.4), 0.75), { kind: 'heap', at: by(4, 5.5, 5.4), r: 1.4, h: 0.5 },
    plate(4, green(4, 7.5, 3), 0.75, 0.42, 0.34, 'NEXT\nTEE ↑', 1, '#2c2f30', '#f1f1ec', 0.9, 2),
    // 5: the burnt stump by the mat; at the other end a fallen trunk across the lane, another beside it
    { kind: 'stump', at: by(5, 2.8, 2.1), r: 0.32, h: 0.95 }, { kind: 'log', at: green(5, -12.5, 1.5), a: angleOf(5, 2) + 1.45, l: 9, r: 0.27 }, { kind: 'log', at: green(5, -6, -4), a: angleOf(5, 2) + 0.15, l: 7, r: 0.24 }, { kind: 'stump', at: green(5, -1.5, -4.6), r: 0.4, h: 2.4 },
    // 6
    { kind: 'table', at: by(6, 1.6, -5.2), a: angleOf(6) + 1.45 }, rock(by(6, 3.8, -6.4), 0.75), rock(by(6, 3.6, -0.9), 0.25), { kind: 'heap', at: by(6, 17, 7), r: 2, h: 0.55 }, rock(by(6, 22, 2.6), 0.6), rock(green(6, -5, 1.1), 0.6), rock(green(6, -3.6, -2.4), 0.5), rock(green(6, -1.6, -2.2), 0.35),
    // 7
    // (and an old dead trunk without its bark, right of the deck)
    { kind: 'stump', at: by(7, -0.7, 2.9), r: 0.38, h: 7 },
    plate(7, by(7, 4.22, -4.37, SHORT), 1.75, 0.34, 0.26, '➜', 0, undefined, undefined, 0, 1), plate(7, by(7, 7.82, 1.86, SHORT), 1.75, 0.34, 0.26, '⬅', 0, undefined, undefined, 0, 1),
    rock(by(7, 1.9, -2, SHORT), 0.45), rock(by(7, 8.3, 4.1, SHORT), 0.55), { kind: 'heap', at: green(7, -17, -4), r: 1.6, h: 0.5 }, { kind: 'stump', at: green(7, -18, -7), r: 0.35, h: 0.6 },
    rock(green(7, -11, 4), 0.6), rock(green(7, -9, 2.6), 0.45), rock(green(7, -10, -3.5), 0.75), rock(green(7, 3, 3.5), 0.4), rock(green(7, 6, -4), 0.4),
    // 8
    { kind: 'table', at: by(8, -4.4, 4.2), a: angleOf(8) + 0.4 }, rock(by(8, 3.2, -1.3), 0.38), rock(by(8, 3.1, 1.1), 0.3), rock(by(8, 1.4, -2.0), 0.3), { kind: 'heap', at: by(8, 27, 4.6), r: 1.9, h: 0.65 },
    rock(by(8, 8, 3.4, 1), 0.45), { kind: 'log', at: by(8, 8, 6, 2), a: angleOf(8) + 1, l: 7, r: 0.26 }, rock(by(8, 5, -3.2, 2), 0.4), { kind: 'log', at: green(8, 8.5, 5), a: angleOf(8) + 1.4, l: 5, r: 0.24 }, { kind: 'log', at: green(8, 9.4, 4.4), a: angleOf(8) + 1.6, l: 4, r: 0.2 },
    plate(8, green(8, 6.4, -4.6), 2.1, 1.1, 0.22, 'HÅL 9  50 M  →', 0, '#5d564e', '#eeeae0', -0.6, 2),
    // 9
    { kind: 'table', at: by(9, -4, -4, SHORT), a: angleOf(9, 1) + 1.3 }, { kind: 'heap', at: green(9, 4, 5), r: 1.5, h: 0.4 },
    rock(by(9, 14, -3.4, SHORT), 0.45), rock(by(9, 22, -3.6, SHORT), 0.5), rock(green(9, -9.4, -0.7), 0.6), rock(green(9, -6, -3), 0.45), rock(green(9, -4, 2.4), 0.5), rock(green(9, 2.6, -3), 0.55), { kind: 'stump', at: green(9, -26, -6), r: 0.5, h: 0.5 }, { kind: 'log', at: green(9, -10, -8), a: angleOf(9, 2) + 1.2, l: 4, r: 0.2 },
];

// The other trees along the front nine's lanes: tops of the crowns in Laserdata skog (© Lantmäteriet,
// processed, CC BY 4.0): x, z, height; a trunk may stand a metre or two from its top. Kinds and
// crowns are estimated: beech is drawn as linden, narrow as it grows in a wood.
const measured: MeasuredTree[] = [
            // by hole 1
            [571.5, 680.5, 20, 2, 'linden'], [590.5, 658.5, 23, 2.3, 'linden'], [610.5, 657.5, 22, 2.2, 'linden'], [625.5, 655.5, 24, 4.9, 'oak'], [632.5, 668.5, 20, 4.0, 'oak'],
            [632.5, 673.5, 20, 4.0, 'oak'], [667.5, 649.5, 24, 2.4, 'linden'],
            // by hole 2
            [618.5, 703.5, 29, 3.4, 'linden'], [622.5, 703.5, 30, 3.1, 'linden'], [635.5, 703.5, 27, 3.2, 'linden'], [643.5, 697.5, 28, 3.3, 'linden'], [657.5, 698.5, 27, 3.2, 'linden'],
            [666.5, 721.5, 27, 3.2, 'linden'], [667.5, 714.5, 28, 3.3, 'linden'], [675.5, 726.5, 24, 2.9, 'linden'], [690.5, 721.5, 26, 2.7, 'linden'],
            // by hole 3
            [685.5, 746.5, 25, 2.6, 'linden'], [689.5, 740.5, 25, 3, 'linden'], [692.5, 756.5, 24, 2.9, 'linden'], [695.5, 731.5, 26, 3.1, 'linden'], [705.5, 700.5, 28, 2.8, 'linden'],
            [705.5, 754.5, 22, 2.2, 'linden'], [709.5, 705.5, 29, 3.4, 'linden'], [713.5, 685.5, 24, 2.9, 'linden'], [713.5, 717.5, 26, 2.7, 'linden'], [714.5, 728.5, 27, 3.2, 'linden'],
            [716.5, 696.5, 26, 2.7, 'linden'], [717.5, 685.5, 24, 2.9, 'linden'], [719.5, 673.5, 22, 2.2, 'linden'], [720.5, 711.5, 30, 3.5, 'linden'], [721.5, 707.5, 29, 3.4, 'linden'],
            [731.5, 701.5, 30, 3.5, 'linden'],
            // by hole 4
            [654.5, 749.5, 23, 2.4, 'linden'], [654.5, 763.5, 23, 2.7, 'linden'], [659.5, 768.5, 25, 2.5, 'linden'], [669.5, 751.5, 22, 2.2, 'linden'], [671.5, 775.5, 19, 2.2, 'linden'],
            [674.5, 750.5, 22, 2.7, 'linden'], [674.5, 767.5, 22, 2.2, 'linden'], [679.5, 760.5, 24, 2.8, 'linden'], [684.5, 758.5, 25, 2.9, 'linden'], [690.5, 776.5, 19, 2.2, 'linden'],
            [692.5, 784.5, 25, 2.5, 'linden'], [697.5, 781.5, 25, 2.9, 'linden'], [698.5, 763.5, 24, 2.4, 'linden'], [701.5, 770.5, 24, 2.8, 'linden'], [701.5, 786.5, 20, 2, 'linden'],
            [704.5, 780.5, 20, 2, 'linden'], [708.5, 766.5, 23, 2.3, 'linden'], [711.5, 785.5, 19, 2, 'linden'], [712.5, 772.5, 23, 2.8, 'linden'], [718.5, 772.5, 22, 2.8, 'spruce'],
            [733.5, 797.5, 21, 2.9, 'pine'], [740.5, 776.5, 15, 2.1, 'pine'], [742.5, 786.5, 18, 1.9, 'linden'], [750.5, 798.5, 24, 3.1, 'spruce'], [778.5, 786.5, 25, 3.5, 'pine'],
            [779.5, 791.5, 23, 2.7, 'linden'],
            // by hole 5
            [617.5, 791.5, 20, 2.8, 'pine'], [628.5, 781.5, 25, 3.5, 'pine'], [628.5, 805.5, 25, 2.5, 'linden'], [635.5, 787.5, 21, 2.7, 'spruce'],
            [635.5, 812.5, 25, 3.3, 'spruce'], [648.5, 804.5, 26, 3.4, 'spruce'], [648.5, 819.5, 18, 2.5, 'pine'], [658.5, 825.5, 21, 2.9, 'pine'], [663.5, 823.5, 22, 2.6, 'birch'],
            [665.5, 808.5, 22, 2.8, 'spruce'], [673.5, 822.5, 17, 2.2, 'spruce'], [675.5, 804.5, 16, 1.9, 'birch'], [678.5, 811.5, 20, 2.1, 'linden'], [679.5, 819.5, 20, 2.8, 'pine'],
            [686.5, 810.5, 19, 2.7, 'pine'], [695.5, 827.5, 24, 2.4, 'linden'], [697.5, 807.5, 15, 1.8, 'birch'], [707.5, 821.5, 22, 2.6, 'birch'], [713.5, 806.5, 19, 2.6, 'pine'],
            [714.5, 829.5, 19, 2.2, 'birch'], [720.5, 808.5, 24, 2.9, 'linden'], [721.5, 824.5, 26, 3.1, 'linden'], [724.5, 811.5, 24, 3.4, 'pine'], [727.5, 816.5, 24, 2.9, 'birch'],
            [734.5, 811.5, 20, 2.7, 'spruce'], [736.5, 825.5, 24, 2.9, 'birch'], [742.5, 814.5, 11, 1.5, 'pine'], [753.5, 814.5, 21, 2.2, 'linden'], [753.5, 831.5, 18, 2.5, 'pine'],
            [760.5, 833.5, 22, 3.1, 'pine'], [761.5, 809.5, 15, 2.0, 'spruce'], [779.5, 818.5, 21, 2.7, 'spruce'],
            // by hole 6
            [575.5, 747.5, 23, 2.3, 'linden'], [579.5, 748.5, 22, 2.7, 'linden'], [587.5, 750.5, 21, 2.2, 'linden'], [589.5, 733.5, 27, 2.7, 'linden'], [594.5, 738.5, 24, 2.2, 'linden'],
            [603.5, 746.5, 26, 2.7, 'linden'], [615.5, 770.5, 25, 2.5, 'linden'], [616.5, 743.5, 27, 2.7, 'linden'], [619.5, 768.5, 26, 2.3, 'linden'], [626.5, 760.5, 23, 2.4, 'linden'],
            [656.5, 793.5, 21, 2.5, 'linden'], [661.5, 778.5, 20, 2, 'linden'], [663.5, 785.5, 20, 2.4, 'linden'],
            // by hole 7
            [553.5, 725.5, 15, 1.8, 'linden'], [563.5, 737.5, 23, 2.3, 'linden'], [584.5, 718.5, 30, 3.6, 'linden'], [591.5, 719.5, 32, 3.2, 'linden'], [602.5, 717.5, 30, 3.6, 'linden'],
            [612.5, 733.5, 26, 2.7, 'linden'], [621.5, 729.5, 27, 3.1, 'linden'], [626.5, 734.5, 29, 3.4, 'linden'], [631.5, 718.5, 28, 2.8, 'linden'], [640.5, 716.5, 26, 2.6, 'linden'],
            // by hole 8
            [628.5, 740.5, 27, 2.8, 'linden'], [644.5, 736.5, 24, 2.9, 'linden'], [645.5, 722.5, 25, 2.6, 'linden'], [649.5, 715.5, 26, 2.7, 'linden'], [651.5, 725.5, 25, 2.5, 'linden'],
            [658.5, 725.5, 25, 2.5, 'linden'], [670.5, 693.5, 23, 2.3, 'linden'], [683.5, 702.5, 29, 2.9, 'linden'], [691.5, 689.5, 26, 3.1, 'linden'], [697.5, 658.5, 21, 2.1, 'linden'],
            [699.5, 662.5, 21, 2.1, 'linden'], [702.5, 673.5, 26, 2.6, 'linden'], [702.5, 681.5, 25, 2.5, 'linden'], [707.5, 666.5, 24, 2.4, 'linden'], [709.5, 675.5, 24, 2.4, 'linden'],
            [714.5, 652.5, 23, 2.7, 'linden'],
            // by hole 9
            [724.5, 592.5, 24, 2.9, 'linden'], [725.5, 586.5, 25, 3, 'linden'], [729.5, 573.5, 24, 2.4, 'linden'], [730.5, 605.5, 16, 2, 'linden'], [737.5, 574.5, 19, 2.2, 'linden'],
            [739.5, 554.5, 17, 1.8, 'linden'], [739.5, 563.5, 22, 2.7, 'linden'], [745.5, 540.5, 28, 3.3, 'linden'], [751.5, 532.5, 26, 2.4, 'linden'], [754.5, 496.5, 24, 2.4, 'linden'],
            [756.5, 507.5, 18, 1.8, 'linden'], [758.5, 530.5, 27, 3.1, 'linden'], [758.5, 554.5, 28, 2.8, 'linden'], [761.5, 537.5, 28, 2.5, 'linden'], [762.5, 493.5, 24, 2.9, 'linden'],
            [762.5, 516.5, 26, 3.1, 'linden'], [762.5, 558.5, 27, 2.5, 'linden'], [763.5, 549.5, 29, 3.4, 'linden'], [764.5, 527.5, 28, 2.9, 'linden'], [764.5, 542.5, 27, 2.5, 'linden'],
            [766.5, 498.5, 22, 2, 'linden'],
];

const ob = 'Om du kastar OB tas discen in där den passerade OB-gränsen. Ett pliktkast påförs hålresultatet. OB-gränsen definieras av stolpar.';

export const courses: CourseFile['courses'] = [
    {
        // the 9-hole course (2021); its board beside tee 1, west of the path (the club map's i)
        board: 'discgolf9', title: 'Älmhult Discgolfpark', sign: ['Älmhult Junior', 'DiscGolfPark'],
        at: [537.4, 687.1], map: { x0: 445, x1: 685, z0: 620, z1: 980 },
        parking: [524.7, 906.1],                          // "Parkering finns vid hål 5"
    },
    {
        // the 18-hole course (2007); its board beside the club's information board, by tee 1
        board: 'discgolf18', title: 'Älmhult Discgolfpark', sign: ['Älmhult', 'Discgolfpark'],
        at: by(1, -4.2, 3.2), map: { x0: 440, x1: 950, z0: 94, z1: 849 },
        floor: true, pipe: '#3aa655', details, things, trees: [...near, ...measured],
        beech: [[530, 601], [642, 601], [700, 556], [735, 420], [850, 420], [815, 850], [560, 850], [530, 705]],
        benches: [
            { id: 'dg3', p: by(3, 2, -2.3), a: Math.PI / 2 - (angleOf(3) + Math.PI / 2) },
            { id: 'dg7', p: by(7, -3, 2.6, SHORT), a: Math.PI / 2 - (angleOf(7, 1) - Math.PI / 2) },
            { id: 'dg9', p: by(9, -4, -4.4), a: Math.PI / 2 - (angleOf(9) + Math.PI / 2) },
        ],
        // Warnings on the real signs. The game does not referee mandatories or these OB lines.
        notes: {
            1: 'Visa hänsyn till andra i parken', 2: 'Korsande fairway! Vänta tills den är fri',
            3: 'Var varsam med naturen och andra parkbesökare.',
            4: ob,
            7: 'Missad mandatory: DZ 1, ett pliktkast. OB från tee eller DZ 1: DZ 2, ett pliktkast. Sedan vanliga OB-regler.',
            8: ob,
            9: 'Vid missat mandatory spelas nästa kast från DZ. Ett pliktkast påförs hålresultatet.',
            16: 'Var varsam med naturen', 18: 'Välkommen åter!',
        },
    },
];

/** Lamps along the paths of the park round the courses: the main dirt path both are laid along, the
 *  footway from the east, and the paths between them. */
export const lit = ['w299120688', 'w553030145', 'w395180058', 'w395180051', 'w395180042', 'w802866052'];
