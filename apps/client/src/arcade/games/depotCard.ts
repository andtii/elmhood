import { clear, gameOver, hud, NEON, text } from './kit.ts';
import { GW } from './types.ts';
import type { Vandskivan } from './vandskivan.ts';

export const ARRIVE = .82, LEAVE = .85;
export const COLOURS = ['#ff5751', '#48caff', '#ffbc26', '#45e596', '#c58cff'];
export const stallAng = (i: number) => -Math.PI / 2 + (i - 2) * 0.51;
const CX = GW / 2, CY = 236, TR = 46, STALL_R = 150;
export const depotCard = {
    id: 'vandskivan', title: 'Vändskivan', tag: '1P', colour: NEON.amber,
    blurb: 'Vrid bron och kör varje lok till rätt stall',
    preview(g: CanvasRenderingContext2D, t: number) {
        const col = [1, 4, 2, 0, 3][Math.floor(t / 3) % 5]!;
        const time = t % 3;
        const phase = time < ARRIVE ? 'in' : time < 3 - LEAVE ? 'wait' : 'out';
        const k = Math.min(1, Math.max(0, (time - ARRIVE) * 2));
        drawYard(g, t, { order: [0,1,2,3,4], aim: col, ang: stallAng(2 + (col - 2) * k), score: 0, over: false,
            flash: 0, lamps: 3, limit: 2, eng: { col, phase, t: time - (phase === 'in' ? 0 : phase === 'wait' ? ARRIVE : 3 - LEAVE) } });
    },
};

export function drawYard(g: CanvasRenderingContext2D, t: number,
    v: Pick<Vandskivan, 'order' | 'aim' | 'ang' | 'score' | 'over' | 'flash' | 'lamps' | 'limit' | 'eng'>) {
    clear(g, v.flash > 0 && Math.floor(v.flash * 20) % 2 ? '#2a0612' : '#06070e');
    // the stalls in a half ring, each with its colour over the door
    for (let i = 0; i < 5; i++) {
        const a = stallAng(i), x = CX + Math.cos(a) * STALL_R, y = CY + Math.sin(a) * STALL_R;
        g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2);
        g.fillStyle = '#3a1a14'; g.fillRect(-20, -26, 40, 30);
        g.fillStyle = '#0a0a10'; g.fillRect(-13, -14, 26, 18);
        g.fillStyle = COLOURS[v.order[i]!]!; g.fillRect(-16, -24, 32, 6);
        g.restore();
        // the track from the turntable to the stall
        g.strokeStyle = '#3a3350'; g.lineWidth = 2;
        for (const s of [-4, 4]) { const nx = -Math.sin(a) * s, ny = Math.cos(a) * s; g.beginPath(); g.moveTo(CX + Math.cos(a) * TR + nx, CY + Math.sin(a) * TR + ny); g.lineTo(x - Math.cos(a) * 12 + nx, y - Math.sin(a) * 12 + ny); g.stroke(); }
    }
    // the track in from below
    g.strokeStyle = '#3a3350';
    for (const s of [-4, 4]) { g.beginPath(); g.moveTo(CX + s, CY + TR); g.lineTo(CX + s, 330); g.stroke(); }
    // the turntable and its bridge
    g.fillStyle = '#14121c'; g.beginPath(); g.arc(CX, CY, TR, 0, Math.PI * 2); g.fill();
    g.strokeStyle = NEON.cyan; g.lineWidth = 2; g.beginPath(); g.arc(CX, CY, TR, 0, Math.PI * 2); g.stroke();
    g.save(); g.translate(CX, CY); g.rotate(v.ang);
    g.fillStyle = '#4a4560'; g.fillRect(-TR, -7, TR * 2, 14);
    g.fillStyle = NEON.white; g.fillRect(TR - 10, -2, 8, 4);
    g.restore();
    // the engine
    const e = v.eng, col = COLOURS[e.col]!;
    let ex = CX, ey = CY, ea = v.ang;
    if (e.phase === 'in') { ey = CY + (1 - e.t / ARRIVE) * 100; ea = -Math.PI / 2; }
    else if (e.phase === 'out') { const a = stallAng(v.aim), d = (e.t / LEAVE) * (STALL_R - 10); ex = CX + Math.cos(a) * d; ey = CY + Math.sin(a) * d; ea = a; }
    g.save(); g.translate(ex, ey); g.rotate(ea);
    g.fillStyle = col; g.fillRect(-16, -8, 32, 16);
    g.fillStyle = '#0a0a10'; g.fillRect(-14, -5, 9, 10);
    g.fillStyle = NEON.white; g.fillRect(13, -5, 3, 3); g.fillRect(13, 2, 3, 3);
    g.restore();
    // its patience
    if (e.phase === 'wait') {
        const k = Math.max(0, 1 - e.t / v.limit);
        g.fillStyle = '#2a2438'; g.fillRect(CX - 40, CY + TR + 12, 80, 5);
        g.fillStyle = k > 0.35 ? NEON.green : NEON.orange; g.fillRect(CX - 40, CY + TR + 12, 80 * k, 5);
    }
    text(g, 'VÄNDSKIVAN', GW / 2, 300, 12, NEON.amber);
    hud(g, v.score, `${'◆'.repeat(Math.max(0, v.lamps))}`, NEON.amber);
    if (v.over) gameOver(g, v.score, t, 'STALLET STÄNGT');
}
