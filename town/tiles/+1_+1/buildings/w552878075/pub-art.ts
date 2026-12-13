// What hangs on Two Guys' walls, drawn for the game: the pub's own name and round mark, the menus on
// blackboards, and posters in the manner of the place (none is a copy of a real one).
import type { CanvasTexture } from 'three';
import { paintArt, type ArtSheet } from '../../../../../apps/client/src/hall/pictures.ts';

const AT = {
    sign: [0, 0, 768, 100], mark: [768, 0, 256, 256], menu: [0, 104, 300, 400], beer: [304, 104, 300, 400], way: [608, 104, 152, 100],
    eight: [0, 508, 200, 260], puck: [204, 508, 200, 260], arrow: [408, 508, 200, 260], duo: [612, 508, 200, 260], ale: [816, 260, 200, 260],
    garage: [0, 772, 500, 252], neon: [504, 772, 252, 252],
} as const;
export type ArtName = keyof typeof AT;
export const ART: ArtSheet<ArtName> = { w: 1024, h: 1024, at: AT };

export function pubArt(): CanvasTexture {
    type G = CanvasRenderingContext2D;
    const fill = (g: G, col: string, x: number, y: number, w: number, h: number) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const dot = (g: G, x: number, y: number, r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
    const ring = (g: G, x: number, y: number, r: number, w: number, col: string) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); };
    const text = (g: G, t: string, x: number, y: number, font: string, col: string, align: CanvasTextAlign = 'center') => { g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.font = font; g.fillText(t, x, y); };
    const SERIF = 'Georgia, serif', HAND = '"Chalkboard SE", "Comic Sans MS", cursive', BOLD = 'Impact, "Arial Narrow Bold", sans-serif';
    const frame = (g: G, w: number, h: number, col: string, t = 8) => { g.strokeStyle = col; g.lineWidth = t; g.strokeRect(t / 2, t / 2, w - t, h - t); };
    const mark = (g: G, x: number, y: number, r: number, col: string) => { ring(g, x, y, r, r * 0.06, col); text(g, 'TG', x, y + r * 0.04, `bold ${Math.round(r)}px ${SERIF}`, col); };
    const board = (title: string, lines: string[]) => (g: G, w: number, h: number) => {
        fill(g, '#22282a', 0, 0, w, h); text(g, title, w / 2, 48, `44px ${SERIF}`, '#f3eee0');
        for (const [i, l] of lines.entries()) text(g, l, 34, 112 + i * 46, `27px ${HAND}`, '#e6e0d0', 'left');
        frame(g, w, h, '#7a5833', 12);
    };
    const poster = (bg: string, line: string, col: string, draw: (g: G, w: number) => void) => (g: G, w: number, h: number) => { fill(g, bg, 0, 0, w, h); draw(g, w); text(g, line, w / 2, h - 30, `30px ${BOLD}`, col); frame(g, w, h, '#141312'); };
    return paintArt(ART, {
        sign: (g, w, h) => { fill(g, '#17181a', 0, 0, w, h); mark(g, 70, h / 2, 36, '#f8f2e2'); text(g, 'Two Guys', w / 2 + 40, h / 2 + 2, `64px ${SERIF}`, '#fff7e4'); },
        mark: (g, w, h) => { fill(g, '#171516', 0, 0, w, h); mark(g, w / 2, h / 2, 100, '#f3e8d2'); },
        neon: (g, w, h) => { fill(g, '#1b1516', 0, 0, w, h); g.shadowColor = '#ff3b30'; g.shadowBlur = 26; mark(g, w / 2, h / 2, 92, '#ff6a5c'); mark(g, w / 2, h / 2, 92, '#ffd0c8'); },
        menu: board('Köket', ['Plankor att dela', 'Något från grillen', 'Dagens soppa', 'Pommes och dipp', 'Något sött']),
        beer: board('Kranarna', ['Ljus lager', 'Brun ale', 'Humlig ipa', 'Svart stout', 'Cider', 'Alkoholfritt']),
        way: (g, w, h) => { fill(g, '#1c4fa0', 0, 0, w, h); text(g, 'PUB', w / 2, 34, `34px ${BOLD}`, '#eaf2ff'); text(g, '↓', w / 2, 74, '40px sans-serif', '#eaf2ff'); },
        eight: poster('#d8b23f', 'SISTA KLOTET', '#1a1817', (g, w) => { dot(g, w / 2, 116, 78, '#181617'); dot(g, w / 2, 108, 34, '#f4efe2'); text(g, '8', w / 2, 111, `bold 50px ${SERIF}`, '#181617'); }),
        puck: poster('#274b5c', 'LUGN HAND', '#f2e6c8', (g, w) => { fill(g, '#c99d62', 60, 20, 80, 190); for (const [y, c] of [[60, '#c8322f'], [104, '#2f6fc8'], [160, '#c8322f']] as const) { dot(g, w / 2 + (y % 3) * 12 - 10, y, 17, '#d7dadd'); dot(g, w / 2 + (y % 3) * 12 - 10, y, 11, c); } }),
        arrow: poster('#efe4cc', 'TRE PILAR', '#1a1817', (g, w) => { for (const [r, c] of [[84, '#181617'], [70, '#e7d9b4'], [56, '#b5332f'], [42, '#e7d9b4'], [28, '#2f6b43'], [12, '#b5332f']] as const) dot(g, w / 2, 112, r, c); }),
        duo: poster('#8e2f2c', 'TVÅ ÄR BÄST', '#f6e7c1', (g, w) => { for (const x of [-34, 34]) { g.fillStyle = '#f0c766'; g.beginPath(); g.roundRect(w / 2 + x - 24, 64, 48, 116, 8); g.fill(); dot(g, w / 2 + x - 12, 62, 16, '#fbf6ea'); dot(g, w / 2 + x + 10, 58, 18, '#fbf6ea'); } }),
        ale: poster('#3b5a3a', 'FRÅN FAT', '#f6e7c1', (g, w) => { g.fillStyle = '#9a6a3c'; g.beginPath(); g.ellipse(w / 2, 116, 62, 82, 0, 0, Math.PI * 2); g.fill(); for (const y of [66, 98, 134, 166]) fill(g, '#2a2828', w / 2 - 62, y, 124, 8); }),
        // the old garage doors' windows on the yard's side, painted over
        garage: (g, w, h) => { fill(g, '#3a3532', 0, 0, w, h); for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) fill(g, (i + j) % 2 ? '#59656a' : '#515c62', 14 + i * 80, 14 + j * 78, 70, 68); },
    });
}
