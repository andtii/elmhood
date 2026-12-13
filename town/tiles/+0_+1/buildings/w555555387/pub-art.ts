// What hangs on Blackbird's walls, drawn for the game (nothing is copied from the real pictures): the
// large painted board with a black bird among guitars and flowers, the name over the bar, the menu on
// a blackboard, and posters. All on one canvas.
import { CanvasTexture, SRGBColorSpace } from 'three';

const W = 1024, H = 1024;
/** Where each picture is on the canvas (pixels): x, y, w, h. */
export const ART = {
    board: [0, 0, 1024, 384], name: [0, 392, 640, 120], menu: [0, 520, 384, 504], wc: [648, 392, 120, 120],
    record: [392, 520, 200, 248], bolt: [600, 520, 200, 248], mic: [808, 520, 200, 248],
    amp: [392, 776, 200, 248], burger: [600, 776, 200, 248], star: [808, 776, 200, 248],
} as const;
export type ArtName = keyof typeof ART;

/** A picture's corner coordinates on the texture: u0, v0 (its foot), u1, v1. */
export const artUv = (n: ArtName): [number, number, number, number] => { const [x, y, w, h] = ART[n]; return [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H]; };

export function pubArt(): CanvasTexture {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d')!;
    const on = (n: ArtName, bg: string, draw: (w: number, h: number) => void) => {
        const [x, y, w, h] = ART[n];
        g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y);
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        draw(w, h); g.restore();
    };
    const dot = (x: number, y: number, r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
    const text = (t: string, x: number, y: number, px: number, col: string, o: { font?: string; align?: CanvasTextAlign } = {}) => {
        g.fillStyle = col; g.textAlign = o.align ?? 'center'; g.textBaseline = 'middle'; g.font = `${px}px ${o.font ?? 'Impact, "Arial Narrow Bold", sans-serif'}`;
        g.fillText(t, x, y);
    };
    /** A black bird on a perch, looking left; s: its size in pixels. */
    const bird = (x: number, y: number, s: number, col: string) => {
        g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = col; g.beginPath();
        g.moveTo(-0.62, -0.42); g.lineTo(-0.34, -0.5); g.bezierCurveTo(-0.26, -0.72, 0.02, -0.7, 0.08, -0.45);
        g.bezierCurveTo(0.3, -0.35, 0.5, 0, 0.62, 0.3); g.lineTo(0.98, 0.62); g.lineTo(0.86, 0.7); g.lineTo(0.5, 0.5);
        g.bezierCurveTo(0.2, 0.62, -0.12, 0.52, -0.22, 0.22); g.bezierCurveTo(-0.3, 0, -0.28, -0.2, -0.3, -0.34); g.closePath(); g.fill();
        g.lineWidth = 0.035; g.strokeStyle = col; g.beginPath(); g.moveTo(0.05, 0.5); g.lineTo(0.02, 0.78); g.moveTo(0.2, 0.52); g.lineTo(0.19, 0.78); g.stroke();
        g.restore(); dot(x - 0.17 * s, y - 0.52 * s, 0.035 * s, '#f2c14e');
    };
    /** An electric guitar standing at an angle. */
    const guitar = (x: number, y: number, s: number, turn: number, col: string) => {
        g.save(); g.translate(x, y); g.rotate(turn); g.scale(s, s); g.fillStyle = col;
        g.beginPath(); g.ellipse(0, 0.28, 0.27, 0.22, 0, 0, Math.PI * 2); g.ellipse(0, -0.02, 0.2, 0.19, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#241a14'; g.fillRect(-0.035, -1.05, 0.07, 1.05); g.fillRect(-0.07, -1.28, 0.14, 0.24);
        g.fillStyle = '#efe6d0'; g.fillRect(-0.11, 0.06, 0.22, 0.05); g.fillRect(-0.11, 0.2, 0.22, 0.05); g.restore();
    };
    const flower = (x: number, y: number, r: number, col: string, mid: string) => {
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + x; dot(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.62, col); }
        dot(x, y, r * 0.55, mid);
    };
    const leaf = (x: number, y: number, r: number, turn: number, col: string) => { g.save(); g.translate(x, y); g.rotate(turn); g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, r, r * 0.38, 0, 0, Math.PI * 2); g.fill(); g.restore(); };

    on('board', '#1f5f6b', (w, h) => {
        for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#e2793a' : '#f0b640'; g.beginPath(); g.moveTo(w / 2, h * 0.62); const a = Math.PI + (i / 9) * Math.PI, b = Math.PI + ((i + 1) / 9) * Math.PI; g.lineTo(w / 2 + Math.cos(a) * 700, h * 0.62 + Math.sin(a) * 700); g.lineTo(w / 2 + Math.cos(b) * 700, h * 0.62 + Math.sin(b) * 700); g.fill(); }
        dot(w / 2, h * 0.55, 150, '#f6e7c1');
        guitar(190, 225, 165, -0.5, '#c8322f'); guitar(835, 225, 165, 0.5, '#2f7f8f');
        for (let i = 0; i < 15; i++) leaf(40 + i * 68, h - 40 + (i % 3) * 14, 46, i * 1.3, i % 2 ? '#2d6b3c' : '#4a8f45');
        for (let i = 0; i < 11; i++) flower(50 + i * 93, h - 50 - (i % 2) * 34, 25, ['#e8506e', '#f4f0e6', '#f2c14e', '#b35fc9'][i % 4]!, i % 4 === 2 ? '#8a4b1e' : '#f2c14e');
        bird(w / 2 + 10, h * 0.46, 165, '#14120f');
        g.strokeStyle = '#14120f'; g.lineWidth = 16; g.strokeRect(8, 8, w - 16, h - 16);
    });
    on('name', '#17131c', (w, h) => {
        g.shadowColor = '#b06bff'; g.shadowBlur = 22; text('BLACKBIRD', w / 2, h / 2 + 4, 96, '#f3e6ff'); text('BLACKBIRD', w / 2, h / 2 + 4, 96, '#f3e6ff');
    });
    on('menu', '#20262a', (w, h) => {
        const hand = '"Chalkboard SE", "Comic Sans MS", cursive';
        text('BURGARE', w / 2, 48, 58, '#f4f0e6');
        for (const [i, t] of ['Med ost', 'Med bacon', 'Med stark sås', 'Utan kött'].entries()) text(t, 40, 112 + i * 44, 30, '#e9e4d6', { font: hand, align: 'left' });
        text('BÄRS', w / 2, 318, 58, '#f2c14e');
        for (const [i, t] of ['Ljus', 'Mörk', 'Alkoholfri'].entries()) text(t, 40, 378 + i * 42, 30, '#e9e4d6', { font: hand, align: 'left' });
        g.strokeStyle = '#8a6a44'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
    });
    on('wc', '#14120f', (w, h) => text('WC', w / 2, h / 2 + 4, 76, '#f4f0e6'));
    const poster = (n: ArtName, bg: string, line: string, col: string, draw: (w: number, h: number) => void) => on(n, bg, (w, h) => { draw(w, h); text(line, w / 2, h - 26, 30, col); g.strokeStyle = '#0f0e0d'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); });
    poster('record', '#e2a33a', 'VARV 33', '#1d1a17', (w) => { dot(w / 2, 108, 84, '#1b191a'); for (const r of [72, 60, 48]) { g.strokeStyle = '#3b3839'; g.lineWidth = 2; g.beginPath(); g.arc(w / 2, 108, r, 0, 7); g.stroke(); } dot(w / 2, 108, 28, '#c8322f'); dot(w / 2, 108, 5, '#e2a33a'); });
    poster('bolt', '#1d2a4a', 'HÖGT LJUD', '#f2c14e', (w) => { g.fillStyle = '#f2c14e'; g.beginPath(); g.moveTo(w / 2 + 26, 22); g.lineTo(w / 2 - 48, 122); g.lineTo(w / 2 - 6, 122); g.lineTo(w / 2 - 30, 202); g.lineTo(w / 2 + 50, 92); g.lineTo(w / 2 + 6, 92); g.closePath(); g.fill(); });
    poster('mic', '#8e2f2c', 'SCENEN DIN', '#f6e7c1', (w) => { g.save(); g.translate(w / 2, 112); g.rotate(0.5); g.fillStyle = '#22201f'; g.fillRect(-14, 0, 28, 92); g.restore(); dot(w / 2 + 12, 82, 42, '#c9ccd0'); g.strokeStyle = '#7b8085'; g.lineWidth = 3; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(w / 2 + 12 + i * 15, 46); g.lineTo(w / 2 + 12 + i * 15, 118); g.stroke(); } });
    poster('amp', '#c9c2b0', 'ELVA', '#1d1a17', (w) => { g.fillStyle = '#1f1d1e'; g.fillRect(34, 34, w - 68, 164); g.fillStyle = '#b89a5a'; g.fillRect(44, 44, w - 88, 26); for (let i = 0; i < 5; i++) dot(60 + i * 20, 57, 6, '#1f1d1e'); dot(w / 2, 134, 52, '#3a3738'); dot(w / 2, 134, 18, '#1f1d1e'); });
    poster('burger', '#2d6b5c', 'MER OST', '#f6e7c1', (w) => { const b = (y: number, h: number, col: string, r = 14) => { g.fillStyle = col; g.beginPath(); g.roundRect(32, y, w - 64, h, r); g.fill(); }; b(50, 52, '#d08a3c', 40); b(96, 14, '#5fa548', 7); b(110, 12, '#f2c14e', 4); b(122, 26, '#5a3420', 10); b(148, 30, '#c98236', 12); });
    poster('star', '#14120f', 'ROCK N ROLL', '#e8506e', (w) => { bird(w / 2 + 4, 108, 82, '#e8506e'); });
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
    return t;
}
