// Tiny animated attract card for the room's atlas. No simulated balls or WebGL contexts.
import type { TableLayout } from './tables.ts';
import { clear, NEON, text } from './kit.ts';

export function drawPreview(g: CanvasRenderingContext2D, table: TableLayout, t: number) {
    clear(g, '#091028');
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = table.wall;
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(73, 271); g.lineTo(12, 208); g.lineTo(12, 72);
    g.bezierCurveTo(12, -9, 228, -9, 228, 72);
    g.lineTo(228, 208); g.lineTo(167, 271); g.stroke();
    text(g, '★  FLIPPER  ★', 120, 45, 16, NEON.amber);
    for (const [i, [x, y, r]] of table.bumpers.entries()) {
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
        g.fillStyle = i === Math.floor(t * 3) % table.bumpers.length ? NEON.white : table.colour;
        g.fill(); g.stroke();
    }
    g.lineWidth = 8; g.strokeStyle = NEON.white;
    for (const side of [-1, 1]) {
        g.beginPath(); g.moveTo(120 + 47 * side, 271);
        g.lineTo(120 + 13 * side, 279 + 12 * Math.sin(t * 4 + side)); g.stroke();
    }
    g.shadowColor = table.colour; g.shadowBlur = 10;
    text(g, table.title.toUpperCase(), 120, 192, table.title.length > 12 ? 20 : 26, NEON.white);
    text(g, table.rewardWord, 120, 224, 16, table.colour);
}
