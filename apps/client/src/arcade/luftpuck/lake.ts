import * as T from 'three';
import { Parts, lit, material } from '../../games/table/parts.ts';
import { rng } from '../games/kit.ts';
import { MID } from '../games/luftpuck.ts';

export function lake(p: Parts) {
    const { scene, fixed: f } = p, rand = rng(156);
    scene.background = new T.Color('#6575ad');
    scene.fog = new T.FogExp2('#586cb2', .00083);
    scene.add(new T.HemisphereLight('#e4faff', '#ffc8c2', 1.35));
    const key = p.place(scene, new T.DirectionalLight('#fff0dd', 1.9), -180, 400, 480);
    key.target = p.place(scene, new T.Object3D(), 120, MID, 0);
    key.castShadow = true;
    Object.assign(key.shadow.camera, { left: -290, right: 290, top: 300, bottom: -300, near: 30, far: 960 });
    key.shadow.mapSize.set(1536, 1536);
    key.shadow.normalBias = .28; key.shadow.bias = -.00018;
    const snow = material('#a3bee8'), pine = material('#103754'), wood = material('#602d39');
    const light = lit('#ffe3a2'), lake = material('#225486', .38, .32);
    p.box(f, lake, 120, 0, -31, 3200, 3400, 10);
    for (let i = 0; i < 400; i++) {
        p.box(f, snow, rand() * 1400 - 580, rand() * 1100 - 580, -26, 5 + rand() * 34, rand() * 1.8, .2);
    }
    const plank = material('#543c55');
    for (let i = -16; i <= 16; i++) p.box(f, plank, 120, MID + 11 * i, -24, 308, 10.4, 9);
    // Snowy islands, firs and lamp-lit fishing huts on both shores.
    for (const side of [-1, 1]) {
        for (let j = 0; j < 11; j++) {
            const x = 120 + side * (340 + rand() * 42), z = j * 110 - 580;
            p.drum(f, snow, x, z, -32, 140, 38, 118, 10);
            for (let k = 0; k < 8; k++) {
                const px = x + (rand() - .5) * 162, pz = z + (rand() - .5) * 130;
                if (Math.abs(pz - 105) < 70 && Math.abs(px - 120) < 360) continue;
                const size = .6 + rand() * 1.3;
                p.drum(f, wood, px, pz, 0, 3 * size, 30, 2, 6);
                for (let n = 0; n < 3; n++) {
                    const r = (20 - n * 4) * size, y = (12 + n * 14) * size;
                    p.drum(f, pine, px, pz, y, r, 34 * size, 0, 7);
                    p.drum(f, snow, px, pz, y + 6 * size, r * .93, 30 * size, 0, 7);
                }
            }
        }
        const hx = 120 + side * 306;
        p.box(f, wood, hx, 105, 5, 80, 56, 38);
        for (const d of [-1, 1]) {
            p.box(f, snow, hx, 105 + d * 17, 29, 94, 43, 6).rotation.x = d * .48;
            for (let i = -1; i <= 1; i++) {
                p.box(f, light, hx + 23 * i, 105 + d * 28, 5, 12, 2, 14);
                p.box(f, wood, hx + 23 * i, 105 + d * 29, 5, 1, 2, 14);
                p.flare(f, '#ff9237', hx + 23 * i, 105 + d * 31, 7, 52);
            }
        }
        p.box(f, wood, hx + 24, 106, 40, 11, 12, 31);
        p.place(scene, new T.PointLight('#ff8c43', 14500, 160), hx, 153, 20);
        for (const z of [6, 334]) {
            const x = 120 + side * 151;
            p.drum(f, p.dark, x, z, 17, 2.8, 82, 2);
            p.box(f, p.dark, x, z, 59, 27, 10, 12);
            for (let i = -1; i <= 1; i++) p.box(f, p.white, x + 8 * i, z, 65, 6, 8, 2);
            p.flare(f, '#c6eaff', x, z, 69, 84, .85);
        }
        for (let i = 0; i <= 25; i++) {
            const x = 120 + side * 151, z = 6 + 328 * i / 25, h = 50 - Math.sin(Math.PI * i / 25) * 32;
            p.drum(f, light, x, z, h, 1.8, 4, 1.8, 7);
            if (i % 3 === 0) p.flare(f, '#ffb34e', x, z, h, 27);
        }
        p.pipe(f, p.dark, [6, 88, 170, 252, 334].map(z => new T.Vector3(120 + side * 151, 52 - Math.sin(Math.PI * (z - 6) / 328) * 32, z)), .65);
    }
    // A passing commuter train behind the far goal.
    p.box(f, p.dark, 120, -166, -17, 2000, 39, 19);
    for (const z of [-175, -157]) p.box(f, p.chrome, 120, z, -6, 2000, 2, 3);
    const train = new T.Group(); scene.add(train);
    const red = material('#b32040');
    for (const x of [-110, 0, 110]) {
        p.box(train, red, x, -166, 12, 108, 27, 32, 5);
        p.box(train, snow, x, -166, 27, 101, 24, 5, 2);
        for (let j = -4; j <= 4; j++) p.box(train, light, x + j * 11, -152, 15, 8, 1, 9);
    }
    p.flare(train, '#fff2b0', 165, -166, 13, 74);
    const flakes = new Float32Array(2100);
    for (let i = 0; i < flakes.length; i += 3) {
        flakes[i] = rand() * 1200 - 480;
        flakes[i + 1] = rand() * 260;
        flakes[i + 2] = rand() * 1050 - 620;
    }
    const geo = new T.BufferGeometry();
    const pos = new T.BufferAttribute(flakes, 3);
    geo.setAttribute('position', pos);
    const dust = new T.Points(geo, new T.PointsMaterial({ size: 2, transparent: true, opacity: .58, depthWrite: false }));
    scene.add(dust);
    return (t: number, dt: number) => {
        train.position.x = -760 + (t * 99 + 510) % 1900;
        dust.position.x = 14 * Math.sin(t * .6);
        for (let i = 0; i < pos.count; i++) pos.setY(i, (pos.getY(i) + 260 - dt * (18 + i % 23)) % 260);
        pos.needsUpdate = true;
    };
}
