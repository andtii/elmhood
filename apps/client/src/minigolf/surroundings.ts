// What stands round the table of a hole made anew: an evening by the lake, painted on a round wall behind it (Möckeln, woods,
// a village with its lamps lit), the ground of a clearing, a wood of three kinds of tree, stones, and strings of lamps along the
// table. Four draw calls. Its colour is the hole's own `sky`, so each hole has an evening of its own.
import * as T from 'three';
import { halo, print } from '../games/table/print.ts';
import { Model, pine } from '../world/model.ts';

/** The one switch: false, and every new hole stands in the cellar's little wood of the first course again (`bench.ts`). */
export const EVENING = true;

/** The middle of the table, how far off the painted wall stands, and how high the ground of the clearing is. */
const MID = -3.7, FAR = 17, GROUND = -0.72;
/** Always the same number for the same place. */
const chance = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

const mix = (a: string | T.Color, b: string, k: number) => new T.Color(a).lerp(new T.Color(b), k);
const css = (c: T.Color) => `#${c.getHexString()}`;

/** The evening on the wall, once round. */
function evening(sky: string) {
    const W = 2048, H = 512, shore = 372;
    return print(W, H, (g) => {
        const up = g.createLinearGradient(0, 0, 0, shore);
        up.addColorStop(0, css(mix(sky, '#0b1c3a', 0.45)));
        up.addColorStop(0.45, css(mix(sky, '#3f7f9c', 0.4)));
        up.addColorStop(0.78, css(mix(sky, '#e79a6a', 0.6)));
        up.addColorStop(1, css(mix(sky, '#ffd08a', 0.82)));
        g.fillStyle = up; g.fillRect(0, 0, W, shore);
        for (let i = 0; i < 170; i++) {
            g.fillStyle = `rgba(255,248,220,${0.25 + 0.6 * chance(i + 900)})`;
            const r = 0.8 + chance(i + 300) * 1.1;
            g.fillRect(chance(i) * W, chance(i + 50) ** 1.6 * 210, r, r);
        }
        // long thin clouds, lit from below
        for (let i = 0; i < 16; i++) {
            const x = chance(i + 20) * W, y = 130 + chance(i + 40) * 170, w = 120 + chance(i + 60) * 260;
            for (const at of [x, x - W]) {
                const c = g.createLinearGradient(at, 0, at + w, 0);
                c.addColorStop(0, '#ffd3a000'); c.addColorStop(0.5, '#ffd3a058'); c.addColorStop(1, '#ffd3a000');
                g.fillStyle = c;
                g.beginPath(); g.ellipse(at + w / 2, y, w / 2, 3 + chance(i) * 6, 0, 0, 7); g.fill();
            }
        }
        // the lake, with the sky in it
        const lake = g.createLinearGradient(0, shore - 26, 0, H);
        lake.addColorStop(0, css(mix(sky, '#ffcf92', 0.7)));
        lake.addColorStop(0.35, css(mix(sky, '#6fa3ab', 0.45)));
        lake.addColorStop(1, css(mix(sky, '#1d4a4c', 0.5)));
        // three ridges of wood, the nearer the darker; each closes on itself round the wall
        const ridge = (y: number, tall: number, k: number, colour: string, points: number) => {
            g.fillStyle = colour; g.beginPath(); g.moveTo(0, H);
            for (let x = 0; x <= W; x += 4) {
                const a = (x / W) * Math.PI * 2;
                let h = y - tall * (0.5 + 0.3 * Math.sin(a * k) + 0.2 * Math.sin(a * (k * 2 + 1) + 1));
                if (points) h -= points * (0.35 + 0.65 * chance(Math.floor(x / 12) % (W >> 2))) * (1 - Math.abs(((x % 12) - 6) / 6));
                g.lineTo(x, h);
            }
            g.lineTo(W, H); g.fill();
        };
        ridge(shore, 66, 3, css(mix(sky, '#b98f86', 0.45)), 0);
        ridge(shore, 40, 5, css(mix(sky, '#51717a', 0.5)), 7);
        g.fillStyle = lake; g.fillRect(0, shore - 4, W, H);
        // a village on the far shore: gables with lit windows, and their light on the water
        for (let v = 0; v < 5; v++) for (let i = 0; i < 9; i++) {
            const x = ((v + 0.25) * W) / 5 + i * 21 + chance(v * 20 + i) * 9, w = 12 + chance(i + v) * 7, h = 9 + chance(i * 3 + v) * 5;
            g.fillStyle = ['#8d3b30', '#a9503a', '#cfb07c', '#6f5b57'][Math.floor(chance(i + v * 7) * 4)]!;
            g.fillRect(x, shore - 3 - h, w, h);
            g.fillStyle = '#392f3b'; g.beginPath(); g.moveTo(x - 2, shore - 3 - h); g.lineTo(x + w / 2, shore - 10 - h); g.lineTo(x + w + 2, shore - 3 - h); g.fill();
            g.fillStyle = '#ffdf8c'; g.fillRect(x + 2, shore - h, 3, 4); g.fillRect(x + w - 5, shore - h, 3, 4);
            for (let q = 0; q < 6; q++) { g.fillStyle = `rgba(255,214,130,${0.5 - q * 0.07})`; g.fillRect(x + 1 + chance(q + i) * 4, shore + 3 + q * 5, w * 0.6, 1.6); }
        }
        for (let i = 0; i < 260; i++) { g.fillStyle = i % 2 ? '#fff0c826' : '#0a2c3a20'; g.fillRect(chance(i + 5) * W, shore + 3 + chance(i + 77) * 90, 12 + chance(i + 9) * 60, 1.3); }
        ridge(H + 6, 46, 4, css(mix(sky, '#17392f', 0.7)), 34);
    });
}

/** The clearing: grass, lighter by the table, gone into the wood's dark at the wall. */
function clearing(sky: string) {
    return print(1024, 1024, (g) => {
        const c = g.createRadialGradient(512, 512, 90, 512, 512, 512);
        c.addColorStop(0, css(mix('#5d8f43', sky, 0.12))); c.addColorStop(0.35, css(mix('#3f7440', sky, 0.25))); c.addColorStop(1, css(mix('#1d4335', sky, 0.4)));
        g.fillStyle = c; g.fillRect(0, 0, 1024, 1024);
        for (let i = 0; i < 9000; i++) {
            g.fillStyle = ['#8fbf5a2e', '#16382a38', '#c6d36f20', '#2c5f3440'][i % 4]!;
            g.fillRect(chance(i) * 1024, chance(i + 0.5) * 1024, 1.6, 3 + chance(i + 2) * 5);
        }
    });
}

function leafy(m: Model, x: number, z: number, h: number, birch: boolean, n: number) {
    const crown = birch ? ['#a9b94c', '#8aa844', '#c9c65a'] : ['#4f8a45', '#3d7540', '#6fa24a'];
    m.add(new T.CylinderGeometry(0.03, 0.05, h * 0.62, 6), birch ? '#efe9dc' : '#6b4a35', [x, GROUND + h * 0.31, z]);
    if (birch) for (let i = 0; i < 4; i++) m.block('#3b3a38', [x, GROUND + h * (0.12 + i * 0.12), z + 0.035], [0.05, 0.012, 0.03]);
    for (let i = 0; i < 5; i++) {
        const a = i * 2.4 + n, r = i ? h * 0.15 : 0;
        m.oval(crown[i % 3]!, [x + Math.cos(a) * r, GROUND + h * (0.66 + 0.09 * ((i * 2) % 5) * 0.8), z + Math.sin(a) * r], [h * 0.19, h * 0.17, h * 0.19], [n, a, 0]);
    }
}

export function surroundings(sky: string) {
    const all = new T.Group();
    all.name = 'surroundings';
    const wall = new T.Mesh(new T.CylinderGeometry(FAR, FAR, 13, 48, 1, true), new T.MeshBasicMaterial({ map: evening(sky), side: T.BackSide, fog: false }));
    wall.name = 'wall';
    wall.position.set(0, GROUND + 4.1, MID);
    const floor = new T.Mesh(new T.CircleGeometry(FAR, 40), new T.MeshLambertMaterial({ map: clearing(sky) }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, GROUND, MID);

    const m = new Model();
    // the wood: two loose rows, lower towards the lake so that it is seen between them
    for (let i = 0; i < 64; i++) {
        const a = (i / 64) * Math.PI * 2, out = chance(i + 3), ahead = -Math.cos(a);
        const rx = 4.4 + out * 4.2, rz = 7.4 + out * 4.6;
        const x = Math.sin(a) * rx, z = MID - ahead * -rz, h = (1.5 + chance(i + 8) * 1.5) * (Math.abs(x) < 3 && z < MID ? 0.62 : 1);
        const kind = chance(i + 31);
        if (kind < 0.5) pine(m, x, GROUND, z, h * 1.1, 0);
        else leafy(m, x, z, h, kind > 0.76, i);
        if (i % 3 === 0) m.oval('#7d8684', [x * 0.86, GROUND + 0.04, z * 0.97], [0.2 + out * 0.16, 0.13, 0.17], [0, i, 0]);
        if (i % 2 === 0) m.oval(i % 4 ? '#3f7a40' : '#5b8f42', [x * 0.9 + 0.3, GROUND + 0.1, z + 0.2], [0.27, 0.2, 0.25], [0, i, 0]);
    }
    // posts with strings of lamps between them, along both sides of the table
    const lamps: [number, number, number][] = [], posts = [1.1, -2.1, -5.3, -8.5];
    for (const side of [-1, 1]) {
        const x = side * 2.95;
        posts.forEach((z, i) => {
            m.stick('#5a3d2c', [x, GROUND, z], [x, 1.55, z], 0.035);
            const next = posts[i + 1];
            if (next === undefined) return;
            let last: [number, number, number] = [x, 1.5, z];
            for (let j = 1; j <= 8; j++) {
                const k = j / 8, at: [number, number, number] = [x, 1.5 - 0.42 * 4 * k * (1 - k), z + (next - z) * k];
                m.stick('#2b2a2c', last, at, 0.006);
                if (j < 8) lamps.push([at[0], at[1] - 0.05, at[2]]);
                last = at;
            }
        });
    }
    const wood = m.mesh();
    wood.name = 'wood';
    const glow = new T.Points(
        new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(lamps.flat(), 3)),
        new T.PointsMaterial({ map: halo(), color: '#ffae4a', size: 0.62, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }),
    );
    all.add(wall, floor, wood, glow);
    return all;
}
