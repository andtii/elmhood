// The arcade's screens in one texture: a cell per game (its attract loop, played by its own demo
// player) and a wide cell per wall screen show (a game between its title and how to play, or this
// device's best scores). Redrawn a few times a second only while the player is near.
import { CanvasTexture, LinearFilter, SRGBColorSpace } from 'three';
import { GAMES } from './games/index.ts';
import { NEON } from './games/kit.ts';
import { GH, GW, NO_PAD, type Game, type Pad } from './games/types.ts';
import { bestOf } from './top.ts';

const CW = 96, CH = 128, COLS = 4, WW = 192, WH = 108, WCOLS = 2;

export type Cell = { u0: number; v0: number; u1: number; v1: number };

export class Atlas {
    readonly canvas = document.createElement('canvas');
    readonly texture: CanvasTexture;
    private g: CanvasRenderingContext2D;
    private games = new Map<string, { cell: [number, number]; game: Game | null; prev: Pad; seed: number; overFor: number }>();
    private wide = new Map<string, [number, number]>();
    private top: number;
    private t = 0;

    constructor(gameIds: string[], shows: string[]) {
        const ids = [...new Set(gameIds)].filter((id) => GAMES[id]);
        ids.forEach((id, i) => this.games.set(id, { cell: [(i % COLS) * CW, Math.floor(i / COLS) * CH], game: null, prev: NO_PAD, seed: i * 977 + 13, overFor: 0 }));
        this.top = Math.ceil(ids.length / COLS) * CH;
        [...new Set(shows)].forEach((s, i) => this.wide.set(s, [(i % WCOLS) * WW, this.top + Math.floor(i / WCOLS) * WH]));
        this.canvas.width = Math.max(COLS * CW, WCOLS * WW);
        this.canvas.height = this.top + Math.ceil(this.wide.size / WCOLS) * WH;
        this.g = this.canvas.getContext('2d')!;
        this.g.fillStyle = '#000'; this.g.fillRect(0, 0, this.canvas.width, this.canvas.height);
        this.texture = new CanvasTexture(this.canvas);
        this.texture.colorSpace = SRGBColorSpace;
        this.texture.minFilter = LinearFilter;
        this.texture.generateMipmaps = false;
    }

    private uv(x: number, y: number, w: number, h: number): Cell {
        const W = this.canvas.width, H = this.canvas.height;
        return { u0: x / W, u1: (x + w) / W, v0: 1 - (y + h) / H, v1: 1 - y / H };
    }
    /** Where a machine's game is drawn. */
    cellOf(game: string): Cell | null { const c = this.games.get(game)?.cell; return c ? this.uv(c[0], c[1], CW, CH) : null; }
    /** Where a wall screen's show is drawn. */
    wideOf(show: string): Cell | null { const c = this.wide.get(show); return c ? this.uv(c[0], c[1], WW, WH) : null; }

    /** Runs every demo game `dt` seconds on and redraws everything. */
    update(dt: number) {
        this.t += dt;
        const steps = Math.min(30, Math.round(dt * 60));
        const g = this.g;
        for (const [id, s] of this.games) {
            if (!s.game || (s.game.over && (s.overFor += dt) > 3)) { s.game = GAMES[id]!.make(s.seed++); s.overFor = 0; }
            for (let i = 0; i < steps && !s.game.over; i++) {
                const pad = s.game.bot();
                s.game.step(pad, { left: pad.left && !s.prev.left, right: pad.right && !s.prev.right, up: pad.up && !s.prev.up, down: pad.down && !s.prev.down, a: pad.a && !s.prev.a, b: pad.b && !s.prev.b });
                s.prev = pad;
            }
            g.save();
            g.beginPath(); g.rect(s.cell[0], s.cell[1], CW, CH); g.clip();
            g.translate(s.cell[0], s.cell[1]); g.scale(CW / GW, CH / GH);
            s.game.draw(g, this.t);
            // the attract loop's invitation
            if (Math.floor(this.t * 1.5) % 2 === 0) {
                g.fillStyle = 'rgba(7,6,12,0.65)'; g.fillRect(0, GH - 40, GW, 26);
                g.font = 'bold 18px "Courier New", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
                g.fillStyle = NEON.amber; g.fillText('SPELA!', GW / 2, GH - 27);
            }
            g.restore();
        }
        const best: Record<string, { score: number; name: string } | null> = {};
        for (const id of Object.keys(GAMES)) best[id] = bestOf(id);
        for (const [show, [x, y]] of this.wide) {
            g.save();
            g.beginPath(); g.rect(x, y, WW, WH); g.clip();
            g.fillStyle = '#07060c'; g.fillRect(x, y, WW, WH);
            if (show === 'scores') this.scores(x, y, best);
            else {
                const s = this.games.get(show), def = GAMES[show];
                if (s && def) {
                    const h = WH - 8, w = h * GW / GH, cx = x + (WW - w) / 2;
                    g.drawImage(this.canvas, s.cell[0], s.cell[1], CW, CH, cx, y + 4, w, h);
                    g.strokeStyle = def.colour; g.lineWidth = 1.5; g.strokeRect(cx - 1, y + 3, w + 2, h + 2);
                    g.textBaseline = 'middle'; g.textAlign = 'center';
                    const side = (cx - x) / 2;
                    g.save(); g.translate(x + side, y + WH / 2); g.rotate(-Math.PI / 2);
                    g.font = 'bold 13px "Courier New", monospace'; g.fillStyle = def.colour; g.fillText(def.title.toUpperCase(), 0, 0);
                    g.restore();
                    g.font = 'bold 9px "Courier New", monospace'; g.fillStyle = NEON.white;
                    g.fillText(def.tag, x + WW - side, y + 30);
                    const b = best[show];
                    g.fillStyle = NEON.amber; g.fillText('BÄST', x + WW - side, y + 56);
                    g.fillText(b ? String(b.score) : '—', x + WW - side, y + 68);
                }
            }
            g.restore();
        }
        this.texture.needsUpdate = true;
    }

    private scores(x: number, y: number, best: Record<string, { score: number; name: string } | null>) {
        const g = this.g;
        g.textBaseline = 'middle';
        g.font = 'bold 14px "Courier New", monospace'; g.textAlign = 'center';
        const hue = Math.floor(this.t * 2) % 2 ? NEON.pink : NEON.cyan;
        g.fillStyle = hue; g.fillText('TOPPLISTA', x + WW / 2, y + 11);
        g.strokeStyle = hue; g.lineWidth = 1; g.strokeRect(x + 2, y + 2, WW - 4, WH - 4);
        const rows = Object.values(GAMES).map((d) => ({ d, b: best[d.id] }));
        g.font = 'bold 8px "Courier New", monospace';
        rows.slice(0, 10).forEach(({ d, b }, i) => {
            const ry = y + 26 + i * 8;
            g.textAlign = 'left'; g.fillStyle = d.colour; g.fillText(d.title.toUpperCase().slice(0, 14), x + 8, ry);
            g.fillStyle = NEON.white; g.fillText(b ? b.name.toUpperCase().slice(0, 8) : '', x + 100, ry);
            g.textAlign = 'right'; g.fillStyle = NEON.amber; g.fillText(b ? String(b.score) : '—', x + WW - 8, ry);
        });
    }

    dispose() { this.texture.dispose(); }
}
