import { clamp, clear, NEON } from './kit.ts';
import { GH, GW } from './types.ts';
import type { Ralsrusch } from './ralsrusch.ts';
import type { PadKeys } from './types.ts';

export const railCard = {
    id: 'ralsrusch', title: 'Rälsrusch', tag: '1P', colour: NEON.amber,
    blurb: 'I full fart över Möckeln',
    howto: '← → Byt spår · A Hoppa · B Turbo efter fem lyktor',
    padHow: (k: PadKeys) => `${k.go} byter spår · ${k.a} hoppar · ${k.b} turbo efter fem lyktor`,
    preview: railPicture,
};

const HORIZON = 92, NEAR = GH - 20;
/** Where something `z` ahead (0 at the draisine, 1 at the horizon) is drawn. */
const depth = (z: number) => { const p = 1 - clamp(z, 0, 1); return { y: HORIZON + (NEAR - HORIZON) * p * p, s: 0.08 + 0.92 * p * p }; };
const laneX = (l: number, s: number) => GW / 2 + (l - 1) * 74 * s;

export function railPicture(g: CanvasRenderingContext2D, t: number, run?: Ralsrusch) {
    const dist = (run?.dist ?? t * 20) / 80;
    const things = run?.things ?? [
        { lane: 0, z: 80 - t * 20 % 80, len: 10, k: 'train' },
        { lane: 2, z: 80 - (t * 20 + 40) % 80, len: 1, k: 'lamp' },
    ];
    clear(g, '#05040b');
    // the night sky, a low moon, the far forest
    const sky = g.createLinearGradient(0, 0, 0, HORIZON);
    sky.addColorStop(0, '#0b0820'); sky.addColorStop(1, '#2a1240');
    g.fillStyle = sky; g.fillRect(0, 0, GW, HORIZON);
    g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(186, 40, 12, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0d1a14';
    for (let i = 0; i < 24; i++) { const x = i * 11 - ((dist * 40) % 11); g.beginPath(); g.moveTo(x, HORIZON); g.lineTo(x + 5, HORIZON - 10 - ((i * 7) % 9)); g.lineTo(x + 10, HORIZON); g.fill(); }
    // the sleepers rushing at us, the rails
    for (let i = 0; i < 14; i++) {
        const z = 1 - ((i / 14 + dist * 3) % 1);
        const d = depth(z);
        g.fillStyle = '#2a2033';
        g.fillRect(GW / 2 - 120 * d.s, d.y, 240 * d.s, Math.max(1, 5 * d.s));
    }
    g.strokeStyle = NEON.cyan; g.lineWidth = 1.5;
    for (let l = 0; l < 3; l++) for (const s of [-1, 1]) {
        const a = depth(1), b = depth(0);
        g.beginPath(); g.moveTo(laneX(l, a.s) + s * 18 * a.s, a.y); g.lineTo(laneX(l, b.s) + s * 18 * b.s, b.y); g.stroke();
    }
    // what comes, far first
    for (const th of [...things].sort((p, q) => q.z - p.z)) {
        const a = depth((th.z + th.len) / 80), b = depth(th.z / 80);
        if (th.k === 'train') {
            const x0 = laneX(th.lane, b.s), w = 30 * b.s, h = 46 * b.s;
            g.fillStyle = '#3a1830'; g.fillRect(laneX(th.lane, a.s) - 30 * a.s, a.y - 46 * a.s, 60 * a.s, 46 * a.s);
            g.fillStyle = NEON.pink; g.fillRect(x0 - w, b.y - h, 2 * w, h);
            g.fillStyle = '#ffe9b0'; g.fillRect(x0 - w * 0.7, b.y - h * 0.3, w * 0.35, h * 0.12); g.fillRect(x0 + w * 0.35, b.y - h * 0.3, w * 0.35, h * 0.12);
        } else if (th.k === 'bar') {
            const x0 = laneX(th.lane, b.s);
            g.fillStyle = NEON.orange; g.fillRect(x0 - 28 * b.s, b.y - 14 * b.s, 56 * b.s, 6 * b.s);
            g.fillStyle = NEON.white; for (let i = 0; i < 4; i++) g.fillRect(x0 - 28 * b.s + i * 14 * b.s, b.y - 14 * b.s, 7 * b.s, 6 * b.s);
        } else {
            const x0 = laneX(th.lane, b.s);
            if (th.k === 'heart') {
                g.fillStyle = NEON.pink;
                g.font = 'bold 16px sans-serif';
                g.fillText('♥', x0, b.y - 42*b.s);
                continue;
            }
            g.fillStyle = NEON.green; g.beginPath(); g.arc(x0, b.y - 16 * b.s, 7 * b.s, 0, Math.PI * 2); g.fill();
        }
    }
    // the draisine and its pumping handle
    const d = depth(0.02), x = laneX((run?.x ?? 1), d.s), y = d.y - 6 - (run?.jump ?? 0) * 18;
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x - 26, d.y - 4, 52, 6);
    g.fillStyle = NEON.amber; g.fillRect(x - 24, y - 14, 48, 14);
    g.fillStyle = '#1b1824'; g.fillRect(x - 20, y - 2, 10, 6); g.fillRect(x + 10, y - 2, 10, 6);
    const arm = Math.sin(t * 10) * 8;
    g.strokeStyle = NEON.white; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 14, y - 22 - arm); g.lineTo(x + 14, y - 22 + arm); g.stroke();
    g.fillRect(x - 2, y - 24, 4, 12);
}
