// Three little screen prints, with the nose up. The last column is grip, the white
// gutter at the bottom lets the coloured hardware share the same draw.
import { print } from '../games/table/print.ts';

import { PRINTS } from './finishes.ts';

export function artwork() {
    return print(1024, 1024, g => {
        g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 1024);
        for (let i = 0; i < 4; i++) {
            g.save();
            g.translate(i * 256, 0);
            g.beginPath(); g.rect(0, 0, 256, 960); g.clip();
            const { paint, ink, light } = PRINTS[i % 3], cream = '#fff2ce';
            const disc = (x: number, y: number, r: number, colour: string) => {
                g.fillStyle = colour; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
            };
            const path = (d: string, c: string) => { g.fillStyle = c; g.fill(new Path2D(d)); };
            const pine = (x: number, y: number, h: number, c: string) => {
                g.save(); g.translate(x, y); g.scale(h / 100, h / 100);
                path('M0 0 L-14 40 -7 37 -23 66 -11 61 -30 95 -3 87 -3 100 3 100 3 87 30 95 11 61 23 66 7 37 14 40Z', c); g.restore();
            };
            g.fillStyle = i === 3 ? '#20232c' : i === 2 ? ink : paint;
            g.fillRect(0, 0, 256, 960);
            if (i === 0) {
                disc(128, 405, 146, light);
                for (let j = 0; j < 11; j++) pine(j * 27, 530 + Math.sin(j * 4) * 47, 150, '#bd3b2b');
                for (const sign of [-1, 1]) {
                    g.save(); g.translate(128, 0); g.scale(sign, 1);
                    path('M7 424 Q9 388 45 365 C20 357 10 324 15 287 Q29 318 37 310 L30 258 Q44 264 51 292 Q62 294 60 241 Q74 245 75 281 Q87 276 96 233 Q109 245 99 289 Q108 294 117 265 C125 314 102 358 65 372 Q24 388 20 427Z', ink);
                    path('M4 424 Q33 391 84 402 Q60 450 27 437 L0 541Z', ink);
                    path('M2 464 L31 440 17 481Z', cream); g.restore();
                }
                path('M76 427 Q128 378 180 427 L164 495 C211 575 180 599 150 596 L128 624 Q42 600 92 495 Z', ink);
                path('M78 546 Q128 509 178 546 C195 590 158 594 128 580 C98 594 61 590 78 546', paint);
                for (const x of [98, 158]) disc(x, 555, 9, ink);
                for (let j = 0; j <= 6; j++) pine(j * 43, 592 + Math.cos(j) * 41, 136, ink);
                g.fillStyle = ink; g.fillRect(0, 694, 256, 266);
            } else if (i === 1) {
                g.fillStyle = '#f39961'; g.fillRect(0, 0, 256, 458);
                disc(132, 361, 92, cream);
                for (let j = 0; j < 20; j++) {
                    const h = 60 + 33 * Math.sin(j) + Math.abs(j - 10) * 14;
                    pine(j * 14, 477 - h, h, j % 3 ? ink : '#176371');
                }
                path('M0 419 Q53 413 112 428 Q185 420 256 406 V457 H0Z', ink);
                for (let j = 0; j < 21; j++) {
                    g.fillStyle = [ink, '#58d5be', cream, '#177b8c'][j % 4];
                    g.fillRect((j * 79) % 310 - 67, 475 + j * 10, 58 + 40 * Math.sin(j), 4);
                }
                path('M-8 615 L35 558 68 575 81 613 164 636 195 587 233 557 275 570 275 970 -8 970Z', ink);
                path('M-8 615 L35 558 68 575 26 578ZM164 636 L195 587 233 557 206 597Z', '#51677e');
                for (const y of [228, 258]) path('M80 '+y+'q18 -8 32 6 q20 -20 36 -11 q-21 2 -35 24 q-16 -18 -33 -19', ink);
            } else if (i === 2) {
                for (let n = 0; n < 3; n++) {
                    g.save(); g.translate(128, 266 + n * 169);
                    for (let j = 0; j < 8; j++) {
                        g.rotate(Math.PI / 4);
                        path('M0 0 Q-44 -52 0 -75 Q44 -52 0 0', n === 1 ? paint : light);
                        path('M0 -89 Q-43 -106 -34 -64 Q-19 -67 0 -89', '#74b692');
                        disc(0, -50, 5, cream);
                    }
                    disc(0, 0, 23, cream); disc(0, 0, 13, paint); g.restore();
                }
            } else {
                for (let j = 0; j < 13000; j++) {
                    g.fillStyle = j % 2 ? '#f5ffff35' : '#00000066';
                    g.fillRect((j * 73.621) % 256, (j * 37.73) % 960, 1.7, 2);
                }
                path('M0 710 L256 655 256 676 0 731', cream);
                path('M0 740 L256 685 256 692 0 747', paint);
                pine(128, 241, 97, cream);
            }
            if (i !== 3) {
                for (const y of [90, 862]) {
                    g.fillStyle = light; g.fillRect(0, y, 256, 9); g.fillRect(0, y + 15, 256, 4);
                }
                g.translate(128, 725); g.textAlign = 'center'; g.fillStyle = cream; g.font = '900 35px sans-serif'; g.fillText('ÄLMHULT', 0, 0, 173);
                g.font = 'bold 16px sans-serif'; g.fillText('S M Å L A N D', 0, 23);
            }
            g.restore();
        }
    });
}
