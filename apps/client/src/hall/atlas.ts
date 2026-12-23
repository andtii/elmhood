// Drawing notes: each note is a square in one canvas per board (ten in a row, as many rows as there are
// notes for, ten at most), so a whole board of notes is one texture and one draw call. The text is drawn small; the HUD shows it in full.
import { mentionRuns, type Note } from '@elmhood/protocol';
import { newSheet } from './sheet.ts';

export const CELLS = 10;
const SIZE = 2048, CELL = Math.floor(SIZE / CELLS);

/** How many rows `notes` of them take: a sheet for a hundred is 17 MB to send to the graphics card. */
export const rowsFor = (notes: number) => Math.min(CELLS, Math.max(1, Math.ceil(notes / CELLS)));
export const newAtlas = (rows: number) => newSheet(SIZE, rows * CELL, 4);

/** Cell `i`'s uv rectangle in a sheet of `rows`: [u0, v0, u1, v1] (v up, as three.js textures). */
export function cellUv(i: number, rows: number): [number, number, number, number] {
    const cx = i % CELLS, cy = Math.floor(i / CELLS), pad = 2 / SIZE, high = rows * CELL, padV = 2 / high;
    const u0 = (cx * CELL) / SIZE + pad, u1 = ((cx + 1) * CELL) / SIZE - pad;
    const v1 = 1 - (cy * CELL) / high - padV, v0 = 1 - ((cy + 1) * CELL) / high + padV;
    return [u0, v0, u1, v1];
}

type Run = { text: string; mention: boolean };

/** Word-wraps runs to `width` pixels; returns lines of runs. */
function wrap(g: CanvasRenderingContext2D, runs: Run[], width: number): Run[][] {
    const lines: Run[][] = [[]];
    let w = 0;
    for (const r of runs) {
        for (const part of r.text.split(/(\n| )/)) {
            if (part === '\n') { lines.push([]); w = 0; continue; }
            if (!part) continue;
            const pw = g.measureText(part).width;
            if (w + pw > width && part !== ' ' && w > 0) { lines.push([]); w = 0; }
            if (part === ' ' && w === 0) continue;
            lines[lines.length - 1]!.push({ text: part, mention: r.mention });
            w += pw;
        }
    }
    return lines;
}

/** `ticket`: the number of the note's wish (AGENTS.md section 41), in the band at the top. */
export function drawNote(g: CanvasRenderingContext2D, i: number, n: Note, ticket?: number) {
    const x0 = (i % CELLS) * CELL, y0 = Math.floor(i / CELLS) * CELL;
    g.save();
    g.beginPath(); g.rect(x0, y0, CELL, CELL); g.clip();
    g.fillStyle = n.colour; g.fillRect(x0, y0, CELL, CELL);
    // a darker band at the top, where a real sticky note is glued
    g.fillStyle = 'rgba(0,0,0,0.07)'; g.fillRect(x0, y0, CELL, CELL * 0.12);
    const pad = CELL * 0.08;
    if (ticket) {
        g.font = 'bold 18px Fredoka, system-ui, sans-serif'; g.fillStyle = 'rgba(0,0,0,0.6)'; g.textAlign = 'right';
        g.fillText(String(ticket), x0 + CELL - pad * 0.7, y0 + CELL * 0.095);
        g.textAlign = 'left';
    }
    let size = 24;
    const fit = (s: number) => {
        g.font = `${s}px "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive`;
        return wrap(g, mentionRuns(n.text), CELL - pad * 2);
    };
    let lines = fit(size);
    while (lines.length * size * 1.15 > CELL * 0.74 && size > 13) lines = fit(--size);
    let y = y0 + CELL * 0.15 + size;
    for (const line of lines) {
        if (y > y0 + CELL * 0.86) break;
        let x = x0 + pad;
        for (const r of line) {
            g.fillStyle = r.mention ? '#1f4fd6' : '#2b2b2b';
            g.fillText(r.text, x, y);
            x += g.measureText(r.text).width;
        }
        y += size * 1.15;
    }
    g.font = 'bold 15px system-ui, sans-serif';
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillText('– ' + n.author, x0 + pad, y0 + CELL - pad * 0.7, CELL - pad * 2);
    g.restore();
}
