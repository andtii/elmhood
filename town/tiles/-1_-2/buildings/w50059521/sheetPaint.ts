// Lokstallarna's neon sign sheet: each line a row of tube-like text. Painted by the sheet worker on an
// OffscreenCanvas (sheet.worker.ts), or on the page a few rows a step where there is none (building.tsx).
// Plain drawing calls, no DOM: the same picture either way.

export type SheetLine = { text: string; colour: string };
/** The sheet's width and the height of a row (px). */
export const SHEET_W = 1024, SHEET_RH = 128;

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Paints rows `from` to `to` (not included) of the sheet. */
export function paintRows(g: Ctx, lines: SheetLine[], from: number, to: number) {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = from; i < Math.min(to, lines.length); i++) {
        const l = lines[i]!, y = i * SHEET_RH + SHEET_RH / 2;
        g.font = `600 92px "Trebuchet MS", "Arial Rounded MT Bold", Verdana, sans-serif`;
        const w = Math.min(SHEET_W - 60, g.measureText(l.text).width);
        // the tube: a soft glow of the colour, a white-hot core
        g.shadowColor = l.colour; g.shadowBlur = 26;
        g.strokeStyle = l.colour; g.lineWidth = 10; g.lineJoin = 'round';
        g.strokeText(l.text, SHEET_W / 2, y, w);
        g.shadowBlur = 8;
        g.strokeText(l.text, SHEET_W / 2, y, w);
        g.shadowBlur = 0;
        g.strokeStyle = '#fff6fb'; g.lineWidth = 3;
        g.strokeText(l.text, SHEET_W / 2, y, w);
    }
}
