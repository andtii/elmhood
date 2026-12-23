import { text } from './kit.ts';
import type { PadKeys } from './types.ts';

export const SPARVAXEL_CARD = {
    id: 'sparvaxel', title: 'Spårväxel', tag: '4P', colour: '#ff673b', seats: 4,
    blurb: 'Fyra lok lägger spår. Sist kvar vinner!',
    howto: '← → sväng · mellanslag hoppa · samla guldbiljetter för fler hopp',
    padHow: (k: PadKeys) => `${k.go} svänger · ${k.a} hoppar · samla guldbiljetter för fler hopp`,
    preview(g: CanvasRenderingContext2D, t: number) {
        g.fillStyle = '#083f49'; g.fillRect(0, 0, 240, 320);
        for (let i = 0; i < 4; i++) {
            g.save(); g.translate(120, 166); g.rotate(i * Math.PI / 2);
            g.fillStyle = LIVERY[i]!;
            const x = Math.floor(t * 44) % 70;
            g.fillRect(-94, -83, 150, 6); g.fillRect(50, -83, 6, 90);
            g.fillRect(50 - x, 1, x, 6); g.fillStyle = 'white'; g.fillRect(42 - x, -2, 12, 12);
            g.restore();
        }
        text(g, 'SPÅRVÄXEL', 120, 42, 34, '#fff2cd');
        text(g, '1 – 4 LOK', 120, 262, 15, '#ffba42');
    },
};
export const LIVERY = ['#fa4026', '#1987ff', '#ffbc12', '#923be7'];
