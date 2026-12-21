import { CanvasTexture, EquirectangularReflectionMapping, SRGBColorSpace } from 'three';
import type { TableDef } from '../games/flipper.ts';
import { RAMPS } from '../games/ramp.ts';
import { rng } from '../games/kit.ts';
import { disc } from '../games/pinballArt.ts';

type G = CanvasRenderingContext2D;
export function print(w: number, h: number, draw: (g: G) => void) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    draw(canvas.getContext('2d')!);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

export const palette = {
    lighthouse: { light: '#35efff', trim: '#ffac48', sky: '#462c70', ink: '#073857', name: 'MÖCKELN', sub: 'BY NIGHT' },
    steam: { light: '#ff7838', trim: '#ffdc72', sky: '#702433', ink: '#5c2335', name: 'ÅNGA!', sub: 'LOKSTALLARNA' },
    multiball: { light: '#56aaff', trim: '#ffcd31', sky: '#143998', ink: '#103d80', name: 'PLATTA', sub: 'PAKET' },
};

export function playfield(table: TableDef) {
    const p = palette[table.reward];
    return print(1536, 2048, g => {
        g.scale(6.4, 6.4);
        table.art(g);
        g.fillStyle = '#0109278a'; g.fillRect(0, 0, 240, 320);
        const grad = g.createLinearGradient(0, 0, 0, 320);
        grad.addColorStop(0, p.ink); grad.addColorStop(.4, '#09153400');
        grad.addColorStop(.64, p.ink + 'a0'); grad.addColorStop(1, '#04091d');
        g.fillStyle = grad; g.fillRect(0, 0, 240, 320);
        if (table.route === 'harbor') compass(g, p);
        else if (table.route === 'express') express(g);
        else dispatch(g);
        g.textAlign = 'center';
        g.lineJoin = 'round';
        g.save();
        if (table.route === 'dispatch') {
            g.translate(111, 208);
            g.fillStyle = '#ffcb2e'; g.fillRect(-41, -16, 82, 31);
            g.fillStyle = '#142353'; g.font = '1000 17px Arial Black, sans-serif';
            g.fillText('PLATTA', 0, -1, 76);
            g.font = '900 10px monospace'; g.fillText('P A K E T', 0, 10);
        } else {
            g.translate(111, 179);
            g.rotate(table.route === 'express' ? 0 : -.08);
            g.font = table.route === 'express' ? '900 25px Georgia, serif' : 'italic 1000 26px Impact, Arial Black, sans-serif';
            g.strokeStyle = '#03071a'; g.lineWidth = 6;
            g.strokeText(p.name, 0, 3, 137);
            g.fillStyle = '#de4158'; g.fillText(p.name, 0, 3, 137);
            g.fillStyle = p.trim; g.fillText(p.name, 0, 1.5, 137);
            g.fillStyle = '#fffae7'; g.fillText(p.name, 0, 0, 137);
            g.font = '900 7px Arial';
            const subtitle = [...p.sub].join(' ');
            g.strokeText(subtitle, 0, 11); g.fillStyle = p.light; g.fillText(subtitle, 0, 11);
        }
        g.restore();
        if (table.route === 'harbor') for (let j = 0; j < 2; j++) {
            g.save();
            if (j) { g.translate(222, 0); g.scale(-1, 1); }
            for (let i = 0; i < 3; i++) {
                g.lineWidth = i === 1 ? 1.2 : .5;
                g.strokeStyle = i === 1 ? p.trim : p.light;
                const x = 56 + i * 3;
                g.stroke(new Path2D(`M${x} 82C${x - 37} 209 ${x + 23} 252 92 278`));
            }
            for (let y = 206; y < 246; y += 9) {
                g.fillStyle = p.trim;
                g.fill(new Path2D(`M${y - 147} ${y}l-1 7l3 -4l5 -1Z`));
            }
            g.restore();
        }
        for (const [i, label] of ['2×', '3×', '4×', '5×'].entries()) {
            const x = 87 + i * 16;
            disc(g, x, 249, 7, p.trim); disc(g, x, 249, 6.3, '#06132b');
            g.font = '900 6px Arial'; g.fillStyle = 'white'; g.fillText(label, x, 251);
        }
        g.fillStyle = p.trim; g.font = 'bold 5px Arial';
        g.fillText('★   E L M H O O D   ★', 111, 267);
        if (table.route !== 'dispatch') g.fillText('750', RAMPS[table.route][0]!.x, 181);
        const rand = rng(241);
        for (let i = 0; i < 35000; i++) {
            g.fillStyle = i % 2 ? '#ffffff12' : '#0002';
            g.fillRect(rand() * 240, rand() * 320, .18, .18);
        }
    });
}

// A studio panorama with long strip lights for readable reflections on curved metal.
export function reflections(light: string) {
    const map = print(1024, 512, g => {
        const sky = g.createLinearGradient(0, 0, 0, 512);
        ['#687ea1', '#243159', '#071024', '#253563', '#010511'].forEach((c, i) => sky.addColorStop(i / 4, c));
        g.fillStyle = sky; g.fillRect(0, 0, 1024, 512);
        for (let i = 0; i < 8; i++) {
            g.fillStyle = i % 3 ? '#ffffff' : light;
            g.fillRect(i * 128, 80 + (i % 2) * 90, 94, 29);
            g.fillRect(i * 128, 210, 8, 92);
            g.fillStyle = '#ffbf78'; g.fillRect(i * 128, 304, 70, 5);
        }
    });
    map.mapping = EquirectangularReflectionMapping;
    return map;
}

export function halo() {
    return print(128, 128, g => {
        const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        fade.addColorStop(0, '#fff'); fade.addColorStop(.15, '#ffffff94');
        fade.addColorStop(.5, '#ffffff25'); fade.addColorStop(1, '#ffffff00');
        g.fillStyle = fade; g.fillRect(0, 0, 128, 128);
    });
}

function compass(g: G, p: typeof palette.lighthouse) {
    // Nautical compass, fine ticks, foil trim and award ladder.
    g.save();
    g.translate(111, 178);
    for (const r of [45, 50, 51, 56, 83, 85]) {
        g.beginPath(); g.arc(0, 0, r, 0, 2 * Math.PI);
        g.strokeStyle = r === 51 ? p.trim : p.light + '99';
        g.lineWidth = r === 51 ? .8 : .3; g.stroke();
    }
    for (let i = 0; i < 120; i++) {
        g.rotate(Math.PI / 60);
        g.fillStyle = i % 10 ? p.light : p.trim;
        g.fillRect(0, 52, .45, i % 10 ? 2 : 7);
        if (i % 15 === 0) {
            g.fillStyle = p.trim + 'a0';
            g.fill(new Path2D('M0 67L-5 25L0 33Z'));
            g.fillStyle = p.light + '88';
            g.fill(new Path2D('M0 67L5 25L0 33Z'));
        }
    }
    g.restore();
}

function express(g: G) {
    // Brass station badge and twin rails converging at the engine.
    for (const side of [-1, 1]) {
        g.save();
        g.translate(111, 172); g.scale(side, 1);
        for (let i = 0; i < 10; i++) {
            g.fillStyle = '#c7773c';
            g.fillRect(22 + i * 4, 24 + i * 6, 21, 2);
        }
        for (const x of [25, 38]) {
            g.strokeStyle = '#ffd483'; g.lineWidth = 1.8;
            g.stroke(new Path2D(`M${x} 23l44 66`));
        }
        for (let i = 0; i < 4; i++) {
            g.fillStyle = '#ffc66a';
            g.fillRect(48, -9 + i * 6, 29 - i * 5, 3);
        }
        g.restore();
    }
    g.fillStyle = '#ffbe5b'; g.fillRect(61, 152, 100, 44);
    g.fillStyle = '#400e19'; g.fillRect(63, 154, 96, 40);
    for (const x of [66, 156]) for (const y of [157, 191]) disc(g, x, y, 1.2, '#fff3ae');
}

function dispatch(g: G) {
    g.save();
    for (const x of [43, 171]) {
        g.fillStyle = '#031530'; g.fillRect(x, 177, 8, 56);
        for (let i = 0; i < 6; i++) {
            g.fillStyle = '#fabc2b';
            g.fill(new Path2D(`M${x} ${180 + i * 9}l8 -3v4l-8 3Z`));
        }
    }
    g.strokeStyle = '#b7eaff9a'; g.lineWidth = .7;
    g.setLineDash([3, 3]);
    g.strokeRect(65, 187, 92, 40);
    g.restore();
    for (let i = 0; i < 34; i++) {
        g.fillStyle = '#cdeeff';
        g.fillRect(77 + i * 2, 231, .5 + i * 7 % 5 * .25, 6);
    }
}
