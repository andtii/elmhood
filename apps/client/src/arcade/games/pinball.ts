import type { Flipper } from './flipper.ts';
import { gameOver, text } from './kit.ts';
import { disc, shape } from './pinballArt.ts';
import { GH, GW } from './types.ts';

type G = CanvasRenderingContext2D;
type Point = [number, number];
const dark = '#090a16', gold = '#ffcb56';
const layers = new WeakMap<Flipper, HTMLCanvasElement>();

function line(g: G, [x, y]: Point, [u, v]: Point, width: number, colour: string | CanvasGradient) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(u, v);
    g.strokeStyle = colour;
    g.lineWidth = width;
    g.stroke();
}
function lens(g: G, x: number, y: number, r: number, ...colours: string[]) {
    const grad = g.createRadialGradient(x - r * .26, y - r * .4, 0, x, y, r);
    colours.forEach((c, i) => grad.addColorStop(i / (colours.length - 1), c));
    disc(g, x, y, r, grad);
}
function steel(g: G, x: number, y: number, r: number) {
    lens(g, x, y, r, '#fff', '#dfedfe', '#889ab6', '#162035', '#445573', '#d2e7fb', '#263245');
}
function bulb(g: G, x: number, y: number, r: number, c: string) {
    lens(g, x, y, r * 3, c + 'aa', c + '00');
    lens(g, x, y, r, '#fff', '#fff6db', c, c + '88');
}

// The wood, artwork and fixed metalwork only change when switching tables or displays.
function build(f: Flipper, width: number, lanes: Point[]) {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = width * GH / GW;
    const g = c.getContext('2d')!;
    g.scale(width / GW, width / GW);
    const tb = f.table;
    tb.art(g);
    g.lineCap = 'round';
    const shade = g.createLinearGradient(0, 0, 222, 0);
    for (const stop of [0, .5, 1]) shade.addColorStop(stop, stop === .5 ? '#08081a11' : '#08081a99');
    g.fillStyle = shade;
    g.fillRect(0, 0, 222, GH);
    shape(g, dark, 'M0 0H120L64 10L24 26L8 60V215L68 276L99 306V320H0ZM240 0H120L176 10L218 26L232 60V320H240ZM214 215L154 276L123 306V320H230V312H214Z');
    shape(g, '#060a18bb', 'M214 100L232 60V312H214Z');
    for (const side of [1, -1]) {
        g.save();
        if (side < 0) { g.translate(222, 0); g.scale(-1, 1); }
        shape(g, '#070817bb', 'M27 191L54 244L34 221Z');
        shape(g, tb.wall, 'M34 209L47 237L36 221Z');
        shape(g, dark, 'M37 217L43 231L37 221Z');
        for (let i = 0; i < 3; i++) {
            const y = 257 + i * 6;
            shape(g, tb.wall, `M7 ${y}h26l5 4H7Z`);
        }
        for (let i = 0; i < 5; i++) {
            const x = 68 + i * 7, y = 226 + i * 8;
            disc(g, x, y, 3.4, dark);
            disc(g, x, y, 2.7, tb.wall);
            disc(g, x, y, 2, '#141528');
        }
        for (const [x, y] of [[5, 7], [6, 246], [6, 314], [86, 313]] as const) {
            steel(g, x, y, 2);
            line(g, [x - 1, y + 1], [x + 1, y - 1], .6, dark);
        }
        g.restore();
    }
    for (const [x, y] of lanes) {
        disc(g, x, y, 6, dark);
        disc(g, x, y, 5, tb.wall);
        disc(g, x, y, 4.4, '#211c32');
        text(g, '★', x, y, 7, '#c0a789');
    }
    for (const w of f.walls) {
        line(g, [w.a[0], w.a[1] + 2], [w.b[0], w.b[1] + 2], 7, '#0007');
        line(g, w.a, w.b, 5, '#141425');
        line(g, w.a, w.b, 3.5, w.kick ? '#ec2845' : tb.wall);
        line(g, w.a, w.b, 1.6, w.kick ? '#ff8798' : '#8596ae');
        line(g, [w.a[0] - .45, w.a[1]], [w.b[0] - .45, w.b[1]], .7, '#fff');
    }
    for (const w of f.walls) if (w.kick) for (const [x, y] of [w.a, w.b]) steel(g, x, y, 3.5);
    for (const k of f.bumpers) {
        disc(g, k.x + 1, k.y + 3, k.r + 2, '#0009');
        steel(g, k.x, k.y, k.r + 1);
        disc(g, k.x, k.y, k.r, dark);
    }
    g.save();
    g.translate(111, 187);
    g.rotate(-.07);
    g.font = 'italic 1000 21px Impact, Helvetica Neue, Arial, sans-serif';
    g.textAlign = 'center';
    g.lineJoin = 'round';
    const title = tb.title.toUpperCase();
    g.strokeStyle = dark;
    g.lineWidth = 5;
    g.strokeText(title, 0, 2, 146);
    g.fillStyle = tb.colour;
    g.fillText(title, 0, 2, 146);
    g.fillStyle = '#fff4d5';
    g.fillText(title, 0, 0, 146);
    g.restore();
    for (let i = 0; i < 15; i++) line(g, [220, 290 - i * 9], [226, 290 - i * 9], 3, '#04060b');
    return c;
}

export function drawTable(g: G, f: Flipper, t: number, lanes: Point[], radius: number, length: number, rubber: number) {
    const width = g.canvas.width;
    let layer = layers.get(f);
    if (!layer || layer.width !== width) {
        layer = build(f, width, lanes);
        layers.set(f, layer);
    }
    g.save();
    g.lineCap = 'round';
    g.drawImage(layer, 0, 0, GW, GH);
    const colour = f.table.colour;
    lanes.forEach(([x, y], i) => {
        if (f.lanes[i]) bulb(g, x, y, 5, gold);
    });
    for (let i = 0; i < 5; i++) {
        const active = f.reward || i === Math.floor(t * 6) % 5;
        if (active) for (const x of [68 + i * 7, 154 - i * 7]) bulb(g, x, 226 + i * 8, 2.4, gold);
    }
    for (const target of f.targets) {
        const { a, b, up, label } = target;
        line(g, a, b, 5, dark);
        if (!up) continue;
        line(g, a, b, 3.8, gold);
        line(g, a, b, 1, '#fff7b2');
        const x = (a[0] + b[0]) / 2 + (a[0] === b[0] ? (a[0] < 111 ? 9 : -9) : 0);
        const y = (a[1] + b[1]) / 2 + (a[1] === b[1] ? 9 : 0);
        disc(g, x, y, 5.3, dark);
        text(g, label, x, y, 9, gold);
    }
    for (const { x, y, r, lit } of f.bumpers) {
        if (lit) lens(g, x, y, r * 2.2, '#fff', colour + '00');
        lens(g, x, y - 1, r - .6, '#fff', colour, dark, colour, '#fff');
        disc(g, x, y - 1, r * .67, lit ? '#fff' : '#171429');
        for (let j = 0; j < 10; j++) {
            const a = j * Math.PI / 5;
            disc(g, x + Math.cos(a) * r * .82, y - 1 + Math.sin(a) * r * .82, .72, '#fff');
        }
        text(g, '100', x, y - .5, r * .57, lit ? dark : '#fff4d7');
    }
    for (const bat of f.flips) {
        g.save();
        g.translate(bat.px, bat.py);
        g.rotate(bat.th);
        line(g, [0, 0], [length, 0], rubber * 2 + 3, '#090917ad');
        line(g, [0, 0], [length, 0], rubber * 2 + 1, '#ed2441');
        line(g, [0, 0], [length, 0], rubber * 2 - 1.6, '#fff3d4');
        line(g, [7, 0], [length - 4, 0], .8, '#d3a888');
        steel(g, 0, 0, rubber);
        g.restore();
    }
    for (let i = 0; i < f.charge * 15; i++) line(g, [220, 290 - i * 9], [226, 290 - i * 9], 2, i > 11 ? '#ff4949' : gold);
    line(g, [223, 314], [223, 320], 5, '#b8bfd5');
    line(g, [219, 313], [227, 313], 3, '#f44943');
    for (const b of f.balls) {
        disc(g, b.x + 1, b.y + 2, radius + .6, '#0009');
        steel(g, b.x, b.y, radius);
        disc(g, b.x - 1.7, b.y - 2, 1.4, '#fff');
    }
    text(g, String(f.score).padStart(7, '0'), 41, 298, 13, gold);
    text(g, '●'.repeat(f.left) + '  ' + f.mult + '×', 177, 298, 11, '#fff2ca');
    const message = f.newsT ? f.news : f.reward ? f.table.rewardWord + ' ' + Math.ceil(f.reward) : '';
    if (message) {
        line(g, [54, 206], [168, 206], 14, dark);
        text(g, message, 111, 207, 10, gold);
    }
    if (f.over) gameOver(g, f.score, t);
    g.restore();
}
