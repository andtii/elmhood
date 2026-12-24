import { clear, text } from './kit.ts';
import type { PadKeys } from './types.ts';

export const PUCK = {
    id: 'luftpuck', title: 'Luftpuck', tag: '2P', colour: '#38edda', seats: 2,
    blurb: 'Airhockey mot maskinen eller en vän, först till sju',
    howto: 'Pilar / WASD flyttar · Mellanslag rusar · Shift bromsar',
    padHow: (k: PadKeys) => `${k.go} flyttar · ${k.a} rusar · ${k.b} bromsar`,
    preview(g: CanvasRenderingContext2D, t: number) {
        clear(g, '#102842');
        g.fillStyle = '#d1f6fc'; g.fillRect(10, 10, 220, 300);
        g.fillStyle = '#87bdd6'; g.fillRect(10, 158, 220, 4);
        for (const [x, y, r, color] of [
            [120 + 65 * Math.sin(t * 3), 260, 16, PUCK.colour],
            [120 + 65 * Math.sin(t * 3), 60, 16, '#ff5836'],
            [120 + 65 * Math.sin(t * 3), 160 + 76 * Math.sin(t * 5), 9, '#102842'],
        ] as const) {
            g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
            g.fillStyle = color; g.fill(); g.strokeStyle = '#102842'; g.lineWidth = 3; g.stroke();
        }
        text(g, 'LUFTPUCK', 120, 160, 31, '#102842');
    },
};
