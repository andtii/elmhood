import * as T from 'three';
import type { Flipper } from '../games/flipper.ts';
import { harbor, railYard, warehouse } from './scenery.ts';
import { Parts } from './parts.ts';
import { print } from './print.ts';

export function world(p: Parts) {
    const { scene, fixed, colour } = p;

    scene.background = new T.Color(colour.sky);
    scene.fog = new T.FogExp2(colour.sky, .00042);
    scene.add(new T.HemisphereLight('#c3dcff', '#745784', 1.04));
    const key = p.place(scene, new T.DirectionalLight('#fff0e5', 2.3), 5, 285, 290);
    key.target = p.place(scene, new T.Object3D(), 120, 157, 0);
    key.castShadow = true;
    Object.assign(key.shadow.camera, { left: -213, right: 213, top: 224, bottom: -224, near: 20, far: 680 });
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.normalBias = .32;
    key.shadow.bias = -.00022;
    p.place(scene, new T.PointLight(colour.light, 13000, 256), 20, 107, 51);
    p.place(scene, new T.PointLight('#ff4c89', 11000, 270), 205, 233, 50);
    const animate = { harbor, express: railYard, dispatch: warehouse }[p.table.route](p);
    // Upright illuminated backbox, including a live score dot matrix.
    p.box(fixed, p.dark, 120, -13, 23, 258, 16, 77, 4);
    p.box(fixed, p.chrome, 120, -12, 61, 256, 17, 3, 1);
    for (const x of [19, 221]) {
        p.drum(fixed, p.ink, x, -4, 33, 18, 3).rotation.x = Math.PI / 2;
        for (let r = 3; r <= 18; r += 3) p.ring(fixed, r === 18 ? p.neon : p.dark, x, -2, 33, r, .8).rotation.x = 0;
        p.ring(fixed, p.brass, x, -1, 33, 6, 1).rotation.x = 0;
    }
    p.box(fixed, p.brass, 120, -4, 34, 153, 2, 44);
    const map = print(768, 192, () => {});
    const g = map.image.getContext('2d')!;
    p.mesh(fixed, new T.PlaneGeometry(150, 41), new T.MeshBasicMaterial({ map, fog: false }), 120, -2.5, 34);

    let last = '';
    return (t: number, game: Flipper, title: string, subtitle: string) => {
        animate(t, game);
        if (last === title + subtitle) return;
        last = title + subtitle;
        g.fillStyle = '#09060e'; g.fillRect(0, 0, 768, 192);
        g.textAlign = 'center'; g.font = '900 101px monospace'; g.fillStyle = p.table.route === 'dispatch' ? '#95ebff' : '#ffb338';
        g.shadowBlur = 12; g.shadowColor = colour.light; g.fillText(title, 384, 104, 720);
        g.font = 'bold 43px monospace'; g.fillText(subtitle, 384, 162, 716);
        g.shadowBlur = 0; g.fillStyle = '#0008';
        for (let i = 0; i < 768; i += 5) { g.fillRect(i, 0, 1, 192); g.fillRect(0, i, 768, 1); }
        map.needsUpdate = true;
    };
}
