// "Världens hem": the road signs from all over the world on the roundabout's island, nine grey posts
// full of them, one behind the other so there is something to read from every way in. See refs.md.
import { Color } from 'three';
import { LocalFrame, cylinder, frameBox, leaves, placeChance, spot, type Yard } from '@elmhood/town-kit';
import { BoardSheet, INK, lines, plate, word, type Board, type Ctx } from './boards.ts';

const STEEL = new Color('#8d9397'), FOOT = new Color('#777d80');
const { blue, green, yellow, white, orange, black, red } = INK;

// ---- the signs

/** A compass letter in its own field, then the word for it. */
const compass = (letter: string, name: string): Board => ({
    w: 0.75, h: 0.28, paint: (g, w, h) => {
        plate(g, w, h, green, white);
        g.fillStyle = white; g.fillRect(w * 0.31, h * 0.08, w * 0.012, h * 0.84);
        word(g, letter, w * 0.16, h / 2, h * 0.66, white, w * 0.25, 700);
        word(g, name, w * 0.65, h / 2, h * 0.6, white, w * 0.56);
    },
});

/** A white disc with a red rim: a speed. */
const limit = (s: string): Board => ({
    w: 0.64, h: 0.64, disc: true, paint: (g, w) => {
        const c = w / 2;
        for (const [r, col] of [[c, white], [c * 0.96, red], [c * 0.8, white]] as const) { g.fillStyle = col; g.beginPath(); g.arc(c, c, r, 0, 7); g.fill(); }
        word(g, s, c, c, w * 0.42, black, w * 0.62, 700);
    },
});

/** Riyadh's road 425, east: its number under an onion arch, the palm and swords above. */
const road425: Board = {
    w: 0.94, h: 0.98, paint: (g, w, h) => {
        plate(g, w, h, green, white);
        g.fillStyle = white; g.beginPath();
        g.moveTo(w * 0.06, h * 0.95); g.lineTo(w * 0.06, h * 0.5);
        g.bezierCurveTo(w * 0.1, h * 0.4, w * 0.2, h * 0.42, w * 0.22, h * 0.36);
        g.bezierCurveTo(w * 0.24, h * 0.2, w * 0.44, h * 0.2, w * 0.5, h * 0.06);
        g.bezierCurveTo(w * 0.56, h * 0.2, w * 0.76, h * 0.2, w * 0.78, h * 0.36);
        g.bezierCurveTo(w * 0.8, h * 0.42, w * 0.9, h * 0.4, w * 0.94, h * 0.5);
        g.lineTo(w * 0.94, h * 0.95); g.fill();
        g.fillStyle = green; g.beginPath(); g.arc(w / 2, h * 0.34, w * 0.13, 0, 7); g.fill();
        g.fillStyle = white; g.fillRect(w * 0.492, h * 0.28, w * 0.016, h * 0.11);
        g.strokeStyle = white; g.lineWidth = w * 0.014;
        for (const s of [-1, 1]) { g.beginPath(); g.arc(w * (0.5 + s * 0.035), h * 0.29, w * 0.035, Math.PI, 0); g.stroke(); g.beginPath(); g.moveTo(w * (0.5 - s * 0.07), h * 0.42); g.quadraticCurveTo(w * 0.5, h * 0.41, w * (0.5 + s * 0.08), h * 0.36); g.stroke(); }
        word(g, '٤٢٥', w / 2, h * 0.73, h * 0.46, black, w * 0.74, 800);
    },
};

/** Moscow: the place ends (struck out), Khimki begins. */
const khimki: Board = {
    w: 0.52, h: 0.66, paint: (g, w, h) => {
        plate(g, w, h, white, black);
        word(g, 'МОСКВА', w / 2, h * 0.2, h * 0.16, black, w * 0.84);
        g.strokeStyle = red; g.lineWidth = h * 0.035; g.beginPath(); g.moveTo(w * 0.1, h * 0.36); g.lineTo(w * 0.9, h * 0.06); g.stroke();
        g.fillStyle = black; g.fillRect(w * 0.06, h * 0.4, w * 0.88, h * 0.015);
        word(g, 'Городской округ', w / 2, h * 0.53, h * 0.1, black, w * 0.84);
        word(g, 'ХИМКИ', w / 2, h * 0.77, h * 0.22, black, w * 0.8);
    },
};

const moscow: Board = {
    w: 1.05, h: 0.6, paint: (g, w, h) => {
        plate(g, w, h, blue, white);
        word(g, 'МОСКВА', w * 0.34, h * 0.2, h * 0.24, white, w * 0.56, 700);
        word(g, 'MOSKVA', w * 0.34, h * 0.47, h * 0.24, white, w * 0.56, 700);
        g.fillStyle = yellow; g.fillRect(w * 0.06, h * 0.64, w * 0.88, h * 0.27);
        word(g, 'платная дорога', w / 2, h * 0.775, h * 0.2, black, w * 0.82);
    },
};

/** A Russian blue sign: white panel with a word in it. */
const post = (s: string): Board => ({
    w: 0.48, h: 0.76, paint: (g, w, h) => {
        plate(g, w, h, blue, white);
        g.fillStyle = white; g.fillRect(w * 0.14, h * 0.14, w * 0.72, h * 0.5);
        word(g, s, w / 2, h * 0.36, h * 0.2, black, w * 0.6, 800);
    },
});

/** A Japanese passing place. */
const passing: Board = {
    w: 0.66, h: 0.86, paint: (g, w, h) => {
        plate(g, w, h, blue, white);
        g.fillStyle = white; g.beginPath();
        for (const [x, y] of [[0.5, 0.08], [0.72, 0.08], [0.72, 0.72], [0.5, 0.72], [0.5, 0.6], [0.28, 0.52], [0.28, 0.3], [0.5, 0.22]]) g.lineTo(w * x, h * y);
        g.fill();
        word(g, '待避所', w / 2, h * 0.85, h * 0.14, white, w * 0.7);
    },
};

/** No overtaking in Thailand: a yellow pennant. */
const pennant: Board = {
    w: 0.5, h: 0.46, paint: (g, w, h) => {
        const tri = (k: number, col: string) => { g.fillStyle = col; g.beginPath(); g.moveTo(w * k, h * k); g.lineTo(w * (1 - k), h / 2); g.lineTo(w * k, h * (1 - k)); g.fill(); };
        tri(0, black); tri(0.05, yellow);
        word(g, 'ห้ามแซง', w * 0.36, h / 2, h * 0.2, black, w * 0.5);
    },
};

/** Writing from top to bottom, in two columns from the right. */
const column = (w: number, h: number, bg: string, fg: string, cols: string[]): Board => ({
    w, h, paint: (g, W, H) => {
        plate(g, W, H, bg, fg);
        cols.forEach((s, i) => [...s].forEach((ch, k) => word(g, ch, W * (cols.length === 1 ? 0.5 : 0.72 - i * 0.44), H * (0.14 + (k + 0.1) * 0.82 / Math.max(...cols.map((q) => q.length))), Math.min(H * 0.6 / Math.max(...cols.map((q) => q.length)), W * 0.4), fg, W * 0.45)));
    },
});

/** "Look after the road, everyone's duty": Inner Mongolia, with the Mongolian between the lines. */
const care: Board = {
    w: 1.04, h: 0.96, paint: (g, w, h) => {
        plate(g, w, h, blue, white);
        ['爱护公路', '人人有责'].forEach((s, r) => [...s].forEach((ch, i) => {
            const x = w * (0.17 + i * 0.22), y = h * (0.36 + r * 0.45);
            word(g, ch, x, y, h * 0.19, white, w * 0.2, 700);
            g.strokeStyle = white; g.lineWidth = h * 0.012; g.beginPath(); g.moveTo(x, y - h * 0.25);
            for (let k = 1; k <= 5; k++) g.lineTo(x + (k % 2 ? 1 : -1) * w * 0.012, y - h * (0.25 - k * 0.022));
            g.stroke();
        }));
    },
};

const distances = (rows: [string, string][]): Board => ({
    w: 0.8, h: 0.5, paint: (g, w, h) => {
        plate(g, w, h, blue, white);
        rows.forEach(([a, b], i) => {
            const y = h * (0.2 + i * 0.3);
            word(g, b, w * 0.84, y, h * 0.2, white, w * 0.2);
            word(g, a, w * 0.4, y, h * 0.2, white, w * 0.6);
        });
    },
});

const keepSpace: Board = {
    w: 1.2, h: 0.9, paint: (g, w, h) => {
        plate(g, w, h, yellow, black);
        word(g, '车距确认', w / 2, h * 0.23, h * 0.24, black, w * 0.8, 700);
        word(g, 'KEEP SPACE', w / 2, h * 0.47, h * 0.13, black, w * 0.64);
        word(g, '前 方', w * 0.3, h * 0.66, h * 0.17, black, w * 0.3, 700);
        word(g, 'AHEAD', w * 0.3, h * 0.83, h * 0.1, black, w * 0.28);
        word(g, '200', w * 0.63, h * 0.74, h * 0.22, black, w * 0.3);
        word(g, 'm', w * 0.8, h * 0.78, h * 0.12, black, w * 0.1);
    },
};

const go: Board = {
    w: 0.5, h: 0.5, disc: true, paint: (g, w) => {
        const c = w / 2;
        for (const [r, col] of [[c, white], [c * 0.94, green]] as const) { g.fillStyle = col; g.beginPath(); g.arc(c, c, r, 0, 7); g.fill(); }
        word(g, '去', c, c, w * 0.6, white, w * 0.7, 700);
    },
};

const expressway: Board = {
    w: 0.66, h: 0.44, paint: (g: Ctx, w, h) => {
        plate(g, w, h, white, blue);
        word(g, '5km先', w * 0.4, h * 0.22, h * 0.24, red, w * 0.56, 700);
        g.fillStyle = blue; g.beginPath(); g.arc(w * 0.82, h * 0.24, h * 0.13, 0, 7); g.fill();
        word(g, '自動車専用道路', w / 2, h * 0.53, h * 0.19, blue, w * 0.84);
        g.strokeStyle = red; g.lineWidth = h * 0.03;
        for (const x of [0.28, 0.5, 0.72]) g.strokeRect(w * (x - 0.07), h * 0.7, w * 0.14, h * 0.18);
    },
};

// ---- the posts

/** A board on a post: how high its lower edge hangs, how it is turned off the post's way, whether only
 *  one side has it. */
type Hung = { y: number; b: Board; turn?: number; one?: true };
/** A post: where, how tall, which way its boards face (yaw from south towards east). */
type Post = { p: [number, number]; h: number; a: number; signs: Hung[] };

export const POSTS: Post[] = [
    { p: [-377.2, -14.2], h: 4.85, a: 2.3, signs: [
        { y: 4.5, b: lines(1.15, 0.33, white, black, ['ШЕЛТОЗЕРО']) },
        { y: 4.18, b: lines(1.15, 0.27, yellow, black, ["Šoutjärv'"]), turn: -0.2 },
        { y: 3.28, b: passing, turn: 0.45 },
        { y: 2.58, b: lines(0.84, 0.62, yellow, black, ['יציאה', 'خروج']) },
        { y: 2.2, b: lines(0.98, 0.33, blue, white, ['ถนนข้าวสาร']), turn: -0.1 },
        { y: 1.8, b: lines(0.42, 0.32, white, blue, [['مرحبا بكم', 1], ['Welcome', 0.9]]) },
        { y: 0.45, b: lines(0.72, 1, green, white, ['อ.เชียงแสน', 'สามเหลี่ยม', 'ทองคำ']), turn: 0.4 },
    ] },
    { p: [-379.5, -13.2], h: 4.95, a: -0.42, signs: [
        { y: 4.3, b: limit('٥٠كم') },
        { y: 3.28, b: care },
        { y: 2.6, b: lines(0.72, 0.64, white, black, ['תל אביב', 'تل ابيب', 'Tel Aviv']), turn: 0.1 },
        { y: 2.22, b: lines(1.5, 0.33, yellow, black, ['خروج فقط']), turn: -0.15 },
        { y: 1.84, b: lines(0.56, 0.3, orange, black, ['道路施工']), turn: 0.2 },
        { y: 0.42, b: lines(1.06, 0.6, white, black, ['التأخر في الوصول', 'خير من عدم الوصول']), one: true, turn: 0.05 },
    ] },
    { p: [-376.3, -16.4], h: 4.95, a: 2.05, signs: [
        { y: 4.66, b: lines(0.56, 0.27, yellow, black, ['СТОП']), turn: 0.3 },
        { y: 3.96, b: lines(1.28, 0.64, blue, white, ['车辆进出口', '过往车辆慢行']) },
        { y: 3.32, b: go, turn: -0.9 },
        { y: 2.9, b: lines(0.76, 0.32, yellow, black, ['خفف سيرك']), turn: 0.25 },
        { y: 2.52, b: compass('E', 'شرق') },
        { y: 1.5, b: road425 },
        { y: 1.08, b: lines(0.82, 0.32, white, black, ['注 意']), turn: 0.06 },
    ] },
    { p: [-382, -13.8], h: 5.1, a: -1.05, signs: [
        { y: 4.75, b: lines(0.46, 0.22, white, black, ['كثبان رملية']) },
        { y: 3.75, b: column(0.4, 0.92, white, blue, ['歩行者', '自転車専用']), turn: 0.3 },
        { y: 3.4, b: compass('S', 'جنوب'), turn: 0.15 },
        { y: 2.46, b: lines(0.86, 0.88, blue, white, ['ܩܪܝܬܐ ܕܐܪܕܢ', 'گوندێ ئەرادنێ', 'قرية ارادن']), turn: -0.05 },
        { y: 2.06, b: lines(0.66, 0.3, white, black, ['ЖИЗНЬ']), turn: 0.5 },
        { y: 1.66, b: lines(0.48, 0.32, white, blue, ['東京駅']), turn: 0.1 },
    ] },
    { p: [-377, -18.9], h: 5.05, a: 2, signs: [
        { y: 4.22, b: lines(0.58, 0.78, green, white, ['大型车辆', '爬坡车道', ['CLIMBING LANE', 0.6]]), turn: -1 },
        { y: 3.8, b: lines(0.64, 0.35, blue, white, ['إنتظر']), turn: 0.3 },
        { y: 3.1, b: limit('٦٠') },
        { y: 2.52, b: distances([['ЗЕЛЕНОГРАД', '23'], ['ТВЕРЬ', '152'], ['С.-ПЕТЕРБУРГ', '673']]), turn: -0.9 },
        { y: 2.16, b: lines(1.08, 0.3, yellow, black, ['快速车道 只准直行']), turn: 0.08 },
        { y: 1.78, b: lines(0.58, 0.31, orange, black, ['объезд']) },
        { y: 0.85, b: post('ГАИ'), turn: 0.1 },
    ] },
    { p: [-383.5, -18.4], h: 4.75, a: -0.95, signs: [
        { y: 4.3, b: lines(0.5, 0.42, green, white, ['出口']), turn: 0.2 },
        { y: 3.52, b: column(0.56, 0.6, white, blue, ['軽車両']), turn: 0.5 },
        { y: 3.14, b: lines(0.98, 0.31, yellow, black, ['Фары и ремни!']), turn: -0.2 },
        { y: 2.3, b: post('ДПС') },
        { y: 1.94, b: compass('W', 'غرب'), turn: 0.15 },
    ] },
    { p: [-378.7, -20.3], h: 4.85, a: 2.1, signs: [
        { y: 4.5, b: compass('N', 'شمال') },
        { y: 3.94, b: pennant, turn: 1.1 },
        { y: 3.6, b: lines(0.84, 0.25, white, black, ['ここまで']), turn: -0.1 },
        { y: 2.86, b: lines(1.36, 0.62, blue, white, ['رافقتكم السلامة', ['PEACE BE WITH YOU', 0.8]]) },
        { y: 2.14, b: khimki, turn: -0.5 },
        { y: 1.16, b: keepSpace, turn: 0.04 },
    ] },
    { p: [-381.4, -20], h: 4.9, a: -0.6, signs: [
        { y: 4.6, b: lines(0.56, 0.25, white, black, ['ЛИПЕЦК']), turn: 0.2 },
        { y: 4.2, b: lines(0.34, 0.34, orange, black, ['งาน', 'ก่อสร้าง']), turn: -0.1 },
        { y: 3.84, b: lines(0.96, 0.29, white, black, ['ここから']), turn: -0.2 },
        { y: 3.4, b: lines(0.56, 0.38, yellow, black, ['خفف', 'السرعة']) },
        { y: 3.12, b: lines(1.06, 0.24, blue, white, ['ВЕСЕЛАЯ ЖИЗНЬ']), turn: 0.2 },
        { y: 1.94, b: lines(0.66, 1.1, green, white, ['اراك', 'قم', 'تهران', 'بروجرد', 'اهواز']) },
        { y: 1.1, b: {
            w: 0.56, h: 0.62, paint: (g, w, h) => { plate(g, w, h, blue, white); g.fillStyle = white; g.fillRect(w * 0.14, h * 0.3, w * 0.72, h * 0.12); word(g, '停止線', w / 2, h * 0.7, h * 0.26, white, w * 0.76, 700); },
        }, turn: -0.5 },
    ] },
    { p: [-383.4, -15.9], h: 5, a: -1, signs: [
        { y: 4.5, b: expressway, turn: -0.3 },
        { y: 3.82, b: moscow, turn: 0.1 },
        { y: 3.5, b: lines(0.66, 0.27, white, black, ['กรุงเทพ  296']), turn: 0.4 },
        { y: 2.92, b: column(0.56, 0.54, blue, white, ['停']), turn: -0.2 },
        { y: 1.82, b: lines(0.86, 0.96, green, white, ['بنغازي', 'البريقة الجديدة']), turn: 0.05 },
        { y: 1.44, b: lines(0.56, 0.3, white, blue, [['合羽橋', 1.2], 'Kappabashi']) },
    ] },
];

/** The island's middle, and how far out the stonecrop grows. */
const C: [number, number] = [-379, -16.2], OUT = 13.4;
const TUFTS = ['#8fae2c', '#a8a02e', '#7f9c33', '#b09a34', '#5f7d34', '#9a4a35'].map((c) => new Color(c));

/** Tufts that stand up out of the stonecrop. */
function tufts(b: Yard) {
    for (let i = 0; i < 170; i++) {
        const a = i * 2.39996, r = OUT * Math.sqrt((i + 0.5) / 170), x = C[0] + Math.cos(a) * r + placeChance(i, 1) - 0.5, z = C[1] + Math.sin(a) * r + placeChance(i, 2) - 0.5;
        const w = 0.14 + 0.3 * placeChance(i, 3) ** 2, f = spot(b, x, z, placeChance(i, 4) * 3);
        leaves(b, f, 0, 0, w, w * (0.6 + 0.4 * placeChance(i, 5)), -0.03, 0.05 + 0.05 * placeChance(i, 6), TUFTS[Math.floor(placeChance(i, 7) * TUFTS.length)], null, 9);
    }
}

/** The posts and their boards. */
export function island(b: Yard, boards: BoardSheet) {
    tufts(b);
    for (const { p: [x, z], h, a, signs } of POSTS) {
        const f = spot(b, x, z, 0);
        cylinder(b.m, f, 0, 0, 0.052, -0.4, h, 0, Math.PI * 2, STEEL, 10);
        frameBox(b.m, f, -0.12, 0.12, -0.12, 0.12, -0.3, 0.05, FOOT);
        frameBox(b.solid, f, -0.07, 0.07, -0.07, 0.07, -0.3, 3, STEEL);
        signs.forEach(({ y, b: board, turn = 0, one }, i) => {
            const yaw = a + turn + (placeChance(x, z, i) - 0.5) * 0.12, splay = 0.07;
            for (const back of one ? [0] : [0, 1]) boards.hang(b.m, new LocalFrame(x, z, -(yaw + back * (Math.PI + splay)), f.base), board, y, 0.1);
        });
    }
}

