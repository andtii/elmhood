// What stands along the streets by Folkets Hus and Danska vägen: the chain fence round the forecourt,
// parked bicycles, the fences and the shops' sign pylon. World coordinates, ground from heightAt.
import { Color } from 'three';
import { LocalFrame, MeshBuilder, frameBox, type SignSheet, type V3 } from '@elmhood/town-kit';

type HeightAt = (x: number, z: number) => number;
type P2 = readonly [number, number];

const WHITE = new Color('#e9e7e0'), CHAIN = new Color('#55585a'), BROWN = new Color('#5d4938'), YELLOW = new Color('#d9ab4e'), SAND = new Color('#b3a384'), DARK = new Color('#26282a'), TYRE = new Color('#1c1c1d');

/** Steps of at most `step` metres along a line: each one's frame (u along it), and its length. */
function along(a: P2, b: P2, step: number, heightAt: HeightAt, each: (f: LocalFrame, len: number, last: boolean) => void) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / step)), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
        each(new LocalFrame(x, z, ang, heightAt(x, z)), L / n, i === n - 1);
    }
}

/** A rail fence: posts and two boards, following the ground. */
function railFence(m: MeshBuilder, solid: MeshBuilder, heightAt: HeightAt, a: P2, b: P2, colour: Color, h = 0.85) {
    along(a, b, 2.2, heightAt, (f, len, last) => {
        for (const u of last ? [-len / 2, len / 2] : [-len / 2]) frameBox(m, f, u - 0.06, u + 0.06, -0.06, 0.06, -0.3, h, colour);
        for (const y of [h * 0.42, h * 0.82]) frameBox(m, f, -len / 2, len / 2, 0.06, 0.1, y, y + 0.16, colour);
        frameBox(solid, f, -len / 2, len / 2, -0.08, 0.1, -0.2, h, colour);
    });
}

/** Low white posts with a chain hanging between them. */
function chainFence(m: MeshBuilder, solid: MeshBuilder, heightAt: HeightAt, a: P2, b: P2) {
    along(a, b, 2, heightAt, (f, len, last) => {
        for (const u of last ? [-len / 2, len / 2] : [-len / 2]) frameBox(m, f, u - 0.07, u + 0.07, -0.07, 0.07, -0.3, 0.75, WHITE);
        const sag = (t: number) => 0.62 - 0.22 * (1 - (2 * t - 1) ** 2);
        for (let i = 0; i < 4; i++) {
            const u0 = -len / 2 + (len * i) / 4, u1 = u0 + len / 4, y = (sag(i / 4) + sag((i + 1) / 4)) / 2;
            frameBox(m, f, u0, u1, -0.015, 0.015, y - 0.015 - 0.04, y + 0.015, CHAIN);
        }
        frameBox(solid, f, -len / 2, len / 2, -0.06, 0.06, -0.2, 0.75, WHITE);
    });
}

/** A parked bicycle at (x, z), along `angle`: about 150 triangles. */
function bicycle(m: MeshBuilder, heightAt: HeightAt, x: number, z: number, angle: number, colour: Color) {
    const f = new LocalFrame(x, z, angle, heightAt(x, z)), r = 0.34;
    const bar = (u0: number, y0: number, u1: number, y1: number, w: number, c: Color, v = 0) => {
        const l = Math.hypot(u1 - u0, y1 - y0), nu = (-(y1 - y0) / l) * w, ny = ((u1 - u0) / l) * w;
        for (const s of [-1, 1]) m.quad(f.P(u0 + nu, v + s * w, y0 + ny), f.P(u1 + nu, v + s * w, y1 + ny), f.P(u1 - nu, v + s * w, y1 - ny), f.P(u0 - nu, v + s * w, y0 - ny), c, f.N(0, s, 0));
        m.quad(f.P(u0 + nu, v - w, y0 + ny), f.P(u1 + nu, v - w, y1 + ny), f.P(u1 + nu, v + w, y1 + ny), f.P(u0 + nu, v + w, y0 + ny), c, [0, 1, 0]);
    };
    for (const u of [-0.52, 0.52]) for (let i = 0; i < 10; i++) {
        const t0 = (Math.PI * 2 * i) / 10, t1 = (Math.PI * 2 * (i + 1)) / 10;
        bar(u + Math.cos(t0) * r, r + Math.sin(t0) * r, u + Math.cos(t1) * r, r + Math.sin(t1) * r, 0.02, TYRE);
    }
    bar(-0.08, 0.32, -0.2, 0.85, 0.018, colour);
    bar(-0.08, 0.32, 0.36, 0.82, 0.018, colour);
    bar(-0.16, 0.72, 0.36, 0.82, 0.018, colour);
    bar(-0.52, r, -0.08, 0.32, 0.015, colour);
    bar(-0.52, r, -0.17, 0.72, 0.015, colour);
    bar(0.52, r, 0.34, 1.0, 0.018, colour);
    frameBox(m, f, -0.32, -0.08, -0.07, 0.07, 0.86, 0.92, DARK);
    frameBox(m, f, 0.28, 0.33, -0.28, 0.28, 1.0, 1.03, DARK);
}

export function buildStreet(m: MeshBuilder, solid: MeshBuilder, signs: SignSheet, heightAt: HeightAt) {
    // the forecourt of Folkets Hus towards Skolgatan, open in front of the entrance
    chainFence(m, solid, heightAt, [413.1, -725.6], [418.8, -738.4]);
    // its sand, from the steps to the pavement, lying on the ground: s along the front, t out from it
    {
        const at = (s: number, t: number): V3 => { const x = 432.19 + s * 0.386 - t * 0.922, z = -735.12 - s * 0.922 - t * 0.386; return [x, heightAt(x, z) + 0.05, z]; };
        for (let s = -6; s < 6; s++) for (let t = 0.2; t < 13; t++) m.quad(at(s, t), at(s + 1, t), at(s + 1, t + 1), at(s, t + 1), SAND, [0, 1, 0]);
    }
    const bikes = ['#7c2f2c', '#2f5568', '#3c3f41', '#54683f', '#8c8f90'].map((c) => new Color(c));
    const rack = (x: number, z: number, a: number, at: number[]) => {
        for (const [i, d] of at.entries()) bicycle(m, heightAt, x + Math.cos(a) * d, z + Math.sin(a) * d, a + Math.PI / 2 + (i % 2 ? 0.08 : -0.06), bikes[(i * 2 + at.length) % bikes.length]);
    };
    rack(428.3, -729.04, 0.4, [-1.7, -0.85, 0]);
    rack(473.68, -538, 1.166, [-1.1, 0.35]);

    // Danska vägen: Tandvårdshuset's brown fence, the yellow one by the shops, their pylon
    railFence(m, solid, heightAt, [466.7, -500.6], [474.2, -503.9], BROWN);
    railFence(m, solid, heightAt, [488.2, -512], [498, -516.4], YELLOW, 0.7);
    const f = new LocalFrame(486, -511, Math.atan2(0.912, 0.411), heightAt(486, -511));   // u across the street, v facing the traffic
    for (const u of [-0.75, 0.75]) frameBox(m, f, u - 0.06, u + 0.06, -0.06, 0.06, -0.3, 5.2, CHAIN);
    frameBox(solid, f, -0.85, 0.85, -0.1, 0.1, -0.2, 5.2, CHAIN);
    const boards: [number, number, string, string, string[]][] = [
        [4.2, 1.0, '#1b1c1e', '#ececec', ['wellness', 'STUDIO']],
        [3.1, 1.0, '#f3f2ee', '#222222', ['SCANDINAVIAN', 'TRAINING CENTER']],
        [2.0, 1.0, '#1f6b3a', '#f6f2df', ['Indo Asien', 'Livs']],
    ];
    for (const [y, h, bg, fg, lines] of boards) {
        frameBox(m, f, -0.85, 0.85, -0.07, 0.07, y, y + h, new Color(bg));
        for (const [i, text] of lines.entries()) {
            const y0 = y + h * (1 - (i + 1) / lines.length), k = h / lines.length;
            signs.add(f.P(0.85, -0.08, y0), f.P(-0.85, -0.08, y0), k, { bg, fg, text });
            signs.add(f.P(-0.85, 0.08, y0), f.P(0.85, 0.08, y0), k, { bg, fg, text });
        }
    }
}
