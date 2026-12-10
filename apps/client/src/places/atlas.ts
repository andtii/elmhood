// The picture shop fronts are drawn from: the Öppet and Stängt plates, the names on the signs and
// what shows through a shop's windows. One canvas, 1024 × 1024:
//   rows of 64 px, two cells wide (512 × 64): the names, cells 0..NAMES-1
//   below them: the plates (128 × 64) and a plain patch; the windows (256 × 256)
import { CanvasTexture, SRGBColorSpace } from 'three';

const SIZE = 1024, CELL_W = 512, CELL_H = 64, NAME_ROWS = 11;
export const NAMES = NAME_ROWS * 2;

/** A part of the picture: [u0, v0, u1, v1]. */
export type Uv = readonly [number, number, number, number];
const uv = (x: number, y: number, w: number, h: number, inset = 1): Uv =>
    [(x + inset) / SIZE, 1 - (y + h - inset) / SIZE, (x + w - inset) / SIZE, 1 - (y + inset) / SIZE];

const PLATES = NAME_ROWS * CELL_H, WINDOWS = SIZE - 256;
export const UV = {
    open: uv(0, PLATES, 128, 64),
    closed: uv(128, PLATES, 128, 64),
    plain: uv(264, PLATES + 8, 16, 16),
    inside: uv(0, WINDOWS, 256, 256),
    room: uv(512, WINDOWS, 256, 256),
    blind: uv(256, WINDOWS, 256, 256),
    name: (i: number): Uv => uv((i % 2) * CELL_W, (i >> 1) * CELL_H, CELL_W, CELL_H),
};

const FONT = '600 %px "Gill Sans", "Trebuchet MS", system-ui, sans-serif';

export class ShopAtlas {
    readonly texture: CanvasTexture;
    private g: CanvasRenderingContext2D;

    constructor() {
        const c = document.createElement('canvas');
        c.width = c.height = SIZE;
        this.g = c.getContext('2d')!;
        this.texture = new CanvasTexture(c);
        this.texture.colorSpace = SRGBColorSpace;
        this.texture.anisotropy = 4;
        this.plate(0, 'ÖPPET', '#1d6b36');
        this.plate(128, 'STÄNGT', '#a3231f');
        this.g.fillStyle = '#ffffff';
        this.g.fillRect(256, PLATES, 64, 64);
        this.windows();
    }

    private plate(x: number, text: string, colour: string) {
        const g = this.g;
        g.fillStyle = colour; g.fillRect(x, PLATES, 128, 64);
        g.fillStyle = '#f6f4ec'; g.fillRect(x + 5, PLATES + 5, 118, 54);
        this.line(text, x + 64, PLATES + 33, 106, 36, colour);
    }

    private line(text: string, x: number, y: number, width: number, px: number, colour: string) {
        const g = this.g;
        g.fillStyle = colour;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        do { g.font = FONT.replace('%', String(px)); px -= 2; } while (px > 12 && g.measureText(text).width > width);
        g.fillText(text, x, y);
    }

    /** Cell i's name, on its sign's colour; the sign is `aspect` times as wide as high. */
    name(i: number, text: string, board: string, aspect: number) {
        const x = (i % 2) * CELL_W, y = (i >> 1) * CELL_H;
        this.g.fillStyle = board;
        this.g.fillRect(x, y, CELL_W, CELL_H);
        // the sign squeezes or stretches its cell: draw the name the other way, so it comes out right
        const k = (CELL_W / CELL_H) / aspect, g = this.g;
        g.save();
        g.translate(x + CELL_W / 2, y + CELL_H / 2 + 2);
        g.scale(k, 1);
        this.line(text, 0, 0, (CELL_W - 30) / k, 46, '#fbf7ea');
        g.restore();
    }

    /** The shop seen through its windows (shelves with goods in a warm light), and a drawn blind. */
    private windows() {
        const g = this.g, y = WINDOWS;
        const warm = g.createLinearGradient(0, y, 0, y + 256);
        warm.addColorStop(0, '#fff0cf'); warm.addColorStop(0.5, '#f2d6a2'); warm.addColorStop(1, '#8c6f4c');
        g.fillStyle = warm; g.fillRect(0, y, 256, 256);
        const goods = ['#8f4a3c', '#4d6a55', '#3f5873', '#c29a4b', '#7a5570', '#d9d2c2'];
        let k = 7;                                  // a fixed little pattern, the same for everyone
        const rnd = () => { k = (k * 73 + 41) % 1009; return k / 1009; };
        for (const [sy, h] of [[96, 34], [150, 36], [206, 40]]) {
            for (let x = 14; x < 238;) {
                const w = 8 + rnd() * 16, gh = h * (0.45 + 0.5 * rnd());
                if (rnd() > 0.2) { g.fillStyle = goods[Math.floor(rnd() * goods.length)]; g.fillRect(x, y + sy - gh, w - 2, gh); }
                x += w;
            }
            g.fillStyle = '#6b4f35'; g.fillRect(8, y + sy, 240, 5);
        }
        // the reflection of the street, a band across the glass
        g.fillStyle = 'rgba(255,255,255,0.10)';
        g.beginPath(); g.moveTo(40, y); g.lineTo(110, y); g.lineTo(30, y + 256); g.lineTo(0, y + 256); g.lineTo(0, y + 120); g.fill();
        // a room with lamps over its tables: cafés, restaurants, hairdressers
        g.fillStyle = warm; g.fillRect(512, y, 256, 256);
        for (const lx of [548, 640, 732]) {
            g.fillStyle = '#4a3a2c'; g.fillRect(lx - 1, y, 2, 58);
            g.beginPath(); g.moveTo(lx - 16, y + 74); g.lineTo(lx + 16, y + 74); g.lineTo(lx + 7, y + 56); g.lineTo(lx - 7, y + 56); g.fill();
            g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(lx, y + 77, 8, 0, 7); g.fill();
            g.fillStyle = '#6b4f35'; g.fillRect(lx - 28, y + 186, 56, 7); g.fillRect(lx - 3, y + 190, 6, 66);
            for (const sx of [-38, 24]) { g.fillStyle = '#54402f'; g.fillRect(lx + sx, y + 168, 5, 88); g.fillRect(lx + sx, y + 212, 15, 5); }
        }
        // a roller blind, most of the way down
        g.fillStyle = '#2b3136'; g.fillRect(256, y, 256, 256);
        for (let i = 0; i < 25; i++) { g.fillStyle = i % 2 ? '#b9b5aa' : '#c9c5ba'; g.fillRect(256, y + i * 9, 256, 9); }
        g.fillStyle = '#8d897f'; g.fillRect(256, y + 224, 256, 6);
    }
}
