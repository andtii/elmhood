import { clear, text } from './kit.ts';
import type { PadKeys } from './types.ts';

export const tegelCard = {
    id: 'tegelkross', title: 'Tegelkross', tag: '1P', colour: '#ff8051',
    blurb: 'Riv murarna över molnen',
    howto: '← → flytta · Mellanslag skjut / parera · Shift eldklot · P paus',
    padHow: (k: PadKeys) => `${k.go} flyttar · ${k.a} skjuter och parerar · ${k.b} eldklot`,
    preview(g: CanvasRenderingContext2D, t: number) {
        clear(g, '#152642');
        text(g, 'TEGELKROSS', 120, 42, 30, '#ffb556');
        for (let i = 0; i < 40; i++) {
            g.fillStyle = ['#fa6752', '#ffbc55', '#55dfce'][Math.floor(i / 8) % 3]!;
            const x = 9 + i % 8 * 28;
            const y = 69 + Math.floor(i / 8) * 15 + Math.sin(t * 3 + i) * 2;
            g.fillRect(x, y, 25, 12);
            g.fillStyle = '#fff7'; g.fillRect(x, y, 25, 2);
        }
        const x = 120 + 86 * Math.sin(t * 2);
        g.fillStyle = '#fff3cf';
        g.fillRect(x - 24, 246, 48, 8);
        g.beginPath(); g.arc(x, 150 + 90 * Math.abs(Math.sin(t * 3)), 5, 0, 7); g.fill();
    },
};
