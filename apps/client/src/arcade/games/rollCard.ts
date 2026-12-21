import { clear, text } from './kit.ts';

export const cups = [
    { x: 0, s: 252, r: 19, value: 30 },
    { x: -45, s: 280, r: 20, value: 20 }, { x: 45, s: 280, r: 20, value: 20 },
    { x: 0, s: 300, r: 18, value: 40 }, { x: 0, s: 345, r: 16, value: 50 },
    { x: -49, s: 357, r: 14, value: 100 }, { x: 49, s: 357, r: 14, value: 100 },
];

export function card(g: CanvasRenderingContext2D, lit: number) {
    clear(g, '#091f2c');
    g.fillStyle = '#b66b35';
    g.fillRect(48, 190, 144, 130);
    for (const [i, c] of cups.entries()) {
        g.beginPath();
        g.arc(120 + c.x, 410 - c.s, c.r, 0, 7);
        g.strokeStyle = i === lit ? '#ffda58' : '#f57556';
        g.lineWidth = 3;
        g.stroke();
        text(g, String(c.value), 120 + c.x, 410 - c.s, 12, '#fff2cd');
    }
}
export const rollCard = {
    id: 'rullboll', title: 'Rullboll', tag: '1P', colour: '#ffb749',
    blurb: 'Nio bollar på tivolit · guld ger dubbelt',
    preview(g: CanvasRenderingContext2D, t: number) {
        card(g, Math.floor(t * 2) % cups.length);
        text(g, 'RULLBOLL', 120, 241, 32, '#fff4cd');
        text(g, '★  TIVOLI  ★', 120, 273, 17, '#311711');
    },
};
