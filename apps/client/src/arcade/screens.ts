// The arcade's screens: each game on a canvas of its own at its full 240 × 320 (its attract loop,
// played by its demo player or drawn as an animated pinball card), redrawn often where a player stands near one of its machines
// and seldom far off; the wall screens' panels round a game (its name, tag and best score) in
// one sharper texture, drawn again only when what they say changes; the top list on a screen
// of its own. All through the picture tube's material (crt.ts).
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace, type MeshBasicMaterial } from 'three';
import { CABINETS } from './games/cabinets.ts';
import { drawPreview } from './games/tablePreview.ts';
import { NEON } from './games/kit.ts';
import { GH, GW, NO_PAD, type Game, type Pad } from './games/types.ts';
import { bestOf } from './top.ts';
import { crtMaterial } from './crt.ts';

/** A wall screen's panel, pixels; where the game sits in it. */
export const PW = 512, PH = 288;
export const INSET = { x0: (PW - ((PH - 16) * GW) / GH) / 2 / PW, x1: 1 - (PW - ((PH - 16) * GW) / GH) / 2 / PW, y0: 8 / PH, y1: 1 - 8 / PH };
const COLS = 2;

export type Cell = { u0: number; v0: number; u1: number; v1: number };
const WHOLE: Cell = { u0: 0, v0: 0, u1: 1, v1: 1 };

type Screen = {
    id: string; canvas: HTMLCanvasElement; g: CanvasRenderingContext2D; tex: CanvasTexture; mat: MeshBasicMaterial;
    game: Game | null; prev: Pad; seed: number; overFor: number;
    /** s since it was last drawn; its game steps by that much when it is */
    since: number;
};

function texOf(canvas: HTMLCanvasElement, mips: boolean) {
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    t.magFilter = LinearFilter;
    t.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter;
    t.generateMipmaps = mips;
    return t;
}
function canvasOf(w: number, h: number) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d')!;
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    return { c, g };
}

export class Screens {
    readonly games = new Map<string, Screen>();
    readonly panels: HTMLCanvasElement;
    readonly panelMat: MeshBasicMaterial;
    readonly scores: HTMLCanvasElement;
    readonly scoreMat: MeshBasicMaterial;
    private pg: CanvasRenderingContext2D;
    private sg: CanvasRenderingContext2D;
    private panelTex: CanvasTexture;
    private scoreTex: CanvasTexture;
    private cells = new Map<string, [number, number]>();
    private said = '';
    private t = 0;
    private scoreIn = 0;

    constructor(gameIds: string[], shows: string[]) {
        const ids = [...new Set(gameIds)].filter((id) => CABINETS[id]);
        ids.forEach((id, i) => {
            const { c, g } = canvasOf(GW, GH), tex = texOf(c, true);
            this.games.set(id, { id, canvas: c, g, tex, mat: crtMaterial(tex, { lines: GH, curve: 0.045, bright: 1.3 }), game: null, prev: NO_PAD, seed: i * 977 + 13, overFor: 0, since: 0.5 });
        });
        const panels = [...new Set(shows)].filter((s) => s !== 'scores' && CABINETS[s]);
        panels.forEach((s, i) => this.cells.set(s, [(i % COLS) * PW, Math.floor(i / COLS) * PH]));
        const p = canvasOf(COLS * PW, Math.max(1, Math.ceil(panels.length / COLS)) * PH), s = canvasOf(PW, PH);
        this.panels = p.c; this.pg = p.g; this.scores = s.c; this.sg = s.g;
        this.panelTex = texOf(p.c, true); this.scoreTex = texOf(s.c, true);
        this.panelMat = crtMaterial(this.panelTex, { lines: 0, curve: 0, bright: 1.15 });
        this.scoreMat = crtMaterial(this.scoreTex, { lines: PH, curve: 0, bright: 1.2 });
    }

    /** Where a wall screen's panel is in the panels' texture. */
    panelOf(show: string): Cell | null {
        const c = this.cells.get(show);
        if (!c) return null;
        const W = this.panels.width, H = this.panels.height;
        return { u0: c[0] / W, u1: (c[0] + PW) / W, v0: 1 - (c[1] + PH) / H, v1: 1 - c[1] / H };
    }
    readonly whole = WHOLE;

    /**
     * Runs on `dt` seconds: each game is drawn again once `every(id)` seconds have gone since it
     * last was (its demo game played on by that much), the top list twice a second, the panels
     * when their best scores change.
     */
    update(dt: number, every: (id: string) => number) {
        this.t += dt;
        for (const s of this.games.values()) {
            s.since += dt;
            if (s.since < every(s.id)) continue;
            this.run(s, s.since);
            s.since = 0;
        }
        if ((this.scoreIn -= dt) <= 0) { this.scoreIn = 0.5; this.drawScores(); }
        const best: Record<string, { score: number; name: string } | null> = {};
        for (const id of this.cells.keys()) best[id] = bestOf(id);
        const said = JSON.stringify(best);
        if (said !== this.said) { this.said = said; this.drawPanels(best); }
    }

    /** Plays a game's attract loop on by `dt` and draws it. */
    private run(s: Screen, dt: number) {
        const g = s.g, def = CABINETS[s.id]!;
        g.save();
        if ('make' in def) {
            const steps = Math.min(60, Math.round(dt * 60));
            if (!s.game || (s.game.over && (s.overFor += dt) > 3)) { s.game = def.make(s.seed++); s.overFor = 0; }
            for (let i = 0; i < steps && !s.game.over; i++) {
                const pad = s.game.bot();
                s.game.step(pad, { left: pad.left && !s.prev.left, right: pad.right && !s.prev.right, up: pad.up && !s.prev.up, down: pad.down && !s.prev.down, a: pad.a && !s.prev.a, b: pad.b && !s.prev.b });
                s.prev = pad;
            }
            s.game.draw(g, this.t);
        } else if ('preview' in def) def.preview(g, this.t); else drawPreview(g, def, this.t);
        // the attract loop's invitation
        if (Math.floor(this.t * 1.5) % 2 === 0) {
            g.fillStyle = 'rgba(7,6,12,0.7)'; g.fillRect(0, GH - 42, GW, 28);
            g.font = 'bold 20px "Courier New", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.shadowColor = NEON.amber; g.shadowBlur = 8;
            g.fillStyle = NEON.amber; g.fillText('SPELA!', GW / 2, GH - 28);
        }
        g.restore();
        s.tex.needsUpdate = true;
    }

    private drawPanels(best: Record<string, { score: number; name: string } | null>) {
        const g = this.pg;
        for (const [show, [x, y]] of this.cells) {
            const def = CABINETS[show]!;
            g.save();
            g.beginPath(); g.rect(x, y, PW, PH); g.clip();
            const bg = g.createLinearGradient(x, y, x, y + PH);
            bg.addColorStop(0, '#120c22'); bg.addColorStop(1, '#05040a');
            g.fillStyle = bg; g.fillRect(x, y, PW, PH);
            // a grid floor fading into the distance, both sides
            g.strokeStyle = def.colour; g.globalAlpha = 0.18; g.lineWidth = 1;
            for (let i = 1; i < 9; i++) { const yy = y + PH - (PH * 0.42) * Math.pow(i / 9, 1.6); g.beginPath(); g.moveTo(x, yy); g.lineTo(x + PW, yy); g.stroke(); }
            for (let i = -6; i <= 6; i++) { g.beginPath(); g.moveTo(x + PW / 2 + i * 22, y + PH * 0.58); g.lineTo(x + PW / 2 + i * 90, y + PH); g.stroke(); }
            g.globalAlpha = 1;
            const gx0 = x + INSET.x0 * PW, gx1 = x + INSET.x1 * PW, side = (gx0 - x) / 2;
            // the game's frame of light
            g.shadowColor = def.colour; g.shadowBlur = 14; g.strokeStyle = def.colour; g.lineWidth = 3;
            g.strokeRect(gx0 - 3, y + 5, gx1 - gx0 + 6, PH - 10);
            g.fillStyle = '#000'; g.fillRect(gx0, y + 8, gx1 - gx0, PH - 16);
            g.textAlign = 'center'; g.textBaseline = 'middle';
            // left: the name, up the side
            g.save(); g.translate(x + side, y + PH / 2); g.rotate(-Math.PI / 2);
            g.font = `bold ${def.title.length > 10 ? 30 : 36}px "Courier New", monospace`; g.fillStyle = def.colour; g.shadowBlur = 18;
            g.fillText(def.title.toUpperCase(), 0, 0);
            g.restore();
            // right: the tag, the best score, an invitation
            const rx = gx1 + side;
            g.shadowColor = NEON.white; g.shadowBlur = 6;
            g.font = 'bold 22px "Courier New", monospace'; g.fillStyle = NEON.white; g.fillText(def.tag, rx, y + 44);
            g.shadowColor = NEON.amber; g.shadowBlur = 10;
            g.font = 'bold 20px "Courier New", monospace'; g.fillStyle = NEON.amber; g.fillText('BÄST', rx, y + 112);
            const b = best[show];
            g.font = 'bold 26px "Courier New", monospace'; g.fillText(b ? String(b.score) : '—', rx, y + 142);
            g.shadowBlur = 4; g.font = 'bold 15px "Courier New", monospace'; g.fillStyle = NEON.white;
            if (b) g.fillText(b.name.toUpperCase().slice(0, 10), rx, y + 170);
            g.shadowColor = NEON.cyan; g.shadowBlur = 10; g.fillStyle = NEON.cyan; g.font = 'bold 16px "Courier New", monospace';
            g.fillText('SPELA', rx, y + PH - 52); g.fillText('HÄR INNE', rx, y + PH - 32);
            g.restore();
        }
        this.panelTex.needsUpdate = true;
    }

    private drawScores() {
        const g = this.sg, W = PW, H = PH;
        g.save();
        const bg = g.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#140a24'); bg.addColorStop(1, '#05040a');
        g.fillStyle = bg; g.fillRect(0, 0, W, H);
        const hue = Math.floor(this.t * 2) % 2 ? NEON.pink : NEON.cyan;
        g.shadowColor = hue; g.shadowBlur = 16; g.strokeStyle = hue; g.lineWidth = 3; g.strokeRect(6, 6, W - 12, H - 12);
        g.textBaseline = 'middle'; g.textAlign = 'center';
        g.font = 'bold 34px "Courier New", monospace'; g.fillStyle = hue; g.fillText('TOPPLISTA', W / 2, 34);
        g.shadowBlur = 6;
        const rows = Object.values(CABINETS).slice(0, 10);
        g.font = 'bold 19px "Courier New", monospace';
        rows.forEach((d, i) => {
            const b = bestOf(d.id), ry = 72 + i * 21.5;
            g.shadowColor = d.colour; g.textAlign = 'left'; g.fillStyle = d.colour; g.fillText(d.title.toUpperCase().slice(0, 14), 22, ry);
            g.shadowColor = NEON.white; g.fillStyle = NEON.white; g.fillText(b ? b.name.toUpperCase().slice(0, 10) : '', 250, ry);
            g.shadowColor = NEON.amber; g.textAlign = 'right'; g.fillStyle = NEON.amber; g.fillText(b ? String(b.score) : '—', W - 22, ry);
        });
        g.restore();
        this.scoreTex.needsUpdate = true;
    }

    /** Every screen's pictures side by side, for a look in dev. */
    sheet(): HTMLCanvasElement {
        const list = [...this.games.values()], { c, g } = canvasOf(Math.max(list.length * GW, this.panels.width), GH + this.panels.height + PH);
        list.forEach((s, i) => g.drawImage(s.canvas, i * GW, 0));
        g.drawImage(this.panels, 0, GH); g.drawImage(this.scores, 0, GH + this.panels.height);
        return c;
    }

    dispose() {
        for (const s of this.games.values()) { s.tex.dispose(); s.mat.dispose(); }
        this.panelTex.dispose(); this.scoreTex.dispose(); this.panelMat.dispose(); this.scoreMat.dispose();
    }
}
