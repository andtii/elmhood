import * as T from 'three';
import { FL, FR, type Flipper } from '../games/flipper.ts';
import { print } from './print.ts';
import { Parts, lit } from './parts.ts';

function tower(p: Parts, f: Flipper) {
    const { x, y } = f.island, { fixed, brass, dark, chrome, amber, rubber } = p;
    const rotor = p.place(p.scene, new T.Group(), x, y, 0);
    const lamp = p.place(p.scene, new T.PointLight(p.colour.trim, 0, 115), x, y, 38);
    let plume: T.Sprite[] = [], time = 0;
    if (f.table.reward === 'lighthouse') {
        for (let i = 0; i < 5; i++) p.drum(fixed, i % 2 ? rubber : p.ivory, x, y, 13 + 6 * i, 11 - i, 6, 10 - i);
        for (let i = 0; i < 8; i++) {
            const a = i * Math.PI / 4;
            p.drum(fixed, brass, x + 9 * Math.sin(a), y + 9 * Math.cos(a), 43, .47, 7);
            p.drum(fixed, dark, x + 5.2 * Math.sin(a), y + 5.2 * Math.cos(a), 46, .54, 11);
        }
        p.drum(fixed, dark, x, y, 40, 10, 2);
        p.ring(fixed, brass, x, y, 46, 9, .55);
        p.drum(fixed, p.white, x, y, 46, 4.7, 9);
        p.drum(fixed, rubber, x, y, 54, 9, 8, 1, 12);
        p.drum(fixed, brass, x, y, 59, .7, 5);
        p.flare(fixed, '#ffb64a', x, y + 3, 47, 44);
        // Translucent beam with the source brightest and the far end fading out.
        const gradient = print(8, 128, g => {
            const fade = g.createLinearGradient(0, 0, 0, 128);
            fade.addColorStop(0, '#fff0'); fade.addColorStop(1, '#fff');
            g.fillStyle = fade; g.fillRect(0, 0, 8, 128);
        });
        const beam = new T.MeshBasicMaterial({ map: gradient, color: '#ffe19f', transparent: true, opacity: .52, blending: T.AdditiveBlending, depthWrite: false });
        const geo = new T.CylinderGeometry(13, 2, 114, 24, 1, true);
        const cone = p.mesh(rotor, geo, beam, 57, 0, 46);
        cone.rotation.z = -Math.PI / 2;
        lamp.position.y = 47;
        p.place(rotor, new T.PointLight('#ffda85', 2800, 98), 65, 0, 22);
    } else if (f.table.reward === 'steam') {
        p.drum(fixed, dark, x, y, 21, 11, 23);
        p.drum(fixed, brass, x, y, 35, 7, 10, 10);
        p.drum(fixed, dark, x, y, 40, 11, 2);
        for (const z of [14, 29]) p.ring(fixed, brass, x, y, z, 11, 1);
        rotor.position.y = 22;
        plume = Array.from({ length: 8 }, () => p.flare(p.scene, '#e1d6c3', x, y, 42, 18));
        p.drum(rotor, rubber, 0, 10, 0, 8, 4).rotation.x = Math.PI / 2;
        p.ring(rotor, chrome, 0, 13, 0, 8, .9).rotation.x = 0;
        for (let i = 0; i < 5; i++) p.box(rotor, brass, 0, 13, 0, 15, 1, 1).rotation.z = i * Math.PI / 5;
    } else {
        for (let i = 0; i < 3; i++) {
            const parcel = p.place(rotor, new T.Group(), 0, 0, 15 + i * 10);
            parcel.rotation.y = .45 * i;
            p.box(parcel, brass, 0, 0, 0, 20, 17, 10, 1);
            p.box(parcel, p.ivory, 0, 0, 0, 4, 17.4, 10.4);
            p.box(parcel, p.ivory, 0, 0, 0, 20.4, 3, 10.6);
        }
    }
    p.ring(fixed, amber, x, y, 10, 13, 1);
    return (game: Flipper, dt: number) => {
        const boost = game.island.lit * 4;
        lamp.intensity = 350 + 6500 * boost + (game.reward ? 850 : 0);
        const delta = dt * (.55 + boost * 22 + (game.reward ? 2 : 0));
        if (game.table.reward === 'multiball') rotor.position.y = boost * 8;
        if (game.table.reward === 'steam') {
            time += dt * (.55 + boost);
            plume.forEach((cloud, i) => {
                const u = (time + i / plume.length) % 1;
                cloud.position.set(x + 13 * u * u, 42 + u * 36, y + Math.sin(i) * u * 5);
                cloud.scale.setScalar(12 + u * 29);
                cloud.material.opacity = (1 - u) * (.44 + boost * .5);
            });
            rotor.rotation.z += delta;
        } else rotor.rotation.y += delta;
    };
}

export function mechanisms(p: Parts, f: Flipper) {
    const { fixed, brass, chrome, rubber, dark, scene } = p;
    const animateTower = tower(p, f);
    const caps = f.bumpers.map(k => {
        const { x, y, r } = k;
        p.drum(fixed, chrome, x, y, 1, r + 1, 2);
        p.drum(fixed, rubber, x, y, 4, r, 5);
        p.ring(fixed, p.neon, x, y, 5, r, .8);
        const cap = p.place(scene, new T.Group(), x, y, 0);
        const flash = p.flare(cap, p.colour.light, 0, 0, 16, r * 5);
        const lens = lit(p.colour.light);
        if (k !== f.island) {
            p.drum(cap, brass, 0, 0, 9, r * .78, 4, r);
            p.drum(cap, p.enamel, 0, 0, 12, r, 3, r * .8);
            p.ring(cap, p.white, 0, 0, 13, r * .8, .47);
            p.ring(cap, lens, 0, 0, 11, r * .98, 1.15);
            p.drum(cap, dark, 0, 0, 14, r * .64, 1.5);
            p.label(cap, '100', 0, 0, 15, r * 3.2, r * .65);
            for (let j = 0; j < 10; j++) {
                const a = j * Math.PI / 5;
                p.drum(cap, p.amber, Math.cos(a) * r * .7, Math.sin(a) * r * .7, 13.8, .72, .8, .72, 6);
            }
        }
        else p.ring(cap, lens, 0, 0, 9, r, .8);
        return { cap, flash, lens };
    });
    const targets = f.targets.map(({ a, b, label }) => {
        const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
        const obj = p.place(scene, new T.Group(), x, y, 0);
        const vertical = a[0] === b[0];
        const d = vertical ? 18 : 4;
        p.box(fixed, dark, x, y, .2, 22 - d, d, .4);
        p.box(obj, brass, 0, 0, 5, 22 - d, d, 10, .9);
        const lamp = lit(p.colour.trim);
        p.box(obj, lamp, 0, 0, 10, 21 - d, d - 1, 1);
        const dx = vertical ? x < 111 ? 9 : -9 : 0, dy = vertical ? 0 : 9;
        p.drum(obj, dark, dx, dy, .6, 5.6, 1);
        p.label(obj, label, dx, dy, 1.3, 49, 10, '#ffd779');
        return { obj, lamp };
    });
    const bats = f.flips.map(b => {
        const obj = p.place(scene, new T.Group(), b.px, b.py, 4);
        p.box(obj, rubber, FL / 2, 0, 0, FL + FR * 2, FR * 2 + 1, 7, 3);
        p.box(obj, p.ivory, FL / 2, 0, 3, FL + FR, FR * 2 - .7, 2.4, 1);
        p.box(obj, brass, FL / 2, 0, 4.3, FL - 11, .8, .25);
        p.drum(obj, chrome, 0, 0, 1, 4, 8);
        p.drum(obj, dark, 0, 0, 5, 2.4, 1, 2.4, 6);
        p.ring(obj, p.neon, 0, 0, 5.4, 3, .46);
        return obj;
    });
    return (game: Flipper, dt: number) => {
        animateTower(game, dt);
        caps.forEach(({ cap, flash, lens }, i) => {
            const k = game.bumpers[i]!, strength = k.lit * 4;
            cap.position.y = -3 * Math.sin(strength * Math.PI * 2) * strength;
            const buoy = game.buoys.has(k) || k === game.island && game.buoys.size === 3;
            lens.color.set(buoy ? '#ffb321' : p.colour.light);
            flash.material.color.copy(lens.color);
            flash.material.opacity = strength * .95 + (buoy ? .38 : 0);
        });
        targets.forEach(({ obj, lamp }, i) => {
            obj.position.y = T.MathUtils.damp(obj.position.y, game.targets[i]!.up ? 0 : -12, 38, dt);
            lamp.color.set(game.table.route === 'dispatch' && i === game.order ? '#50ffbb' : p.colour.trim);
        });
        bats.forEach((obj, i) => { obj.rotation.y = -game.flips[i]!.th; });
    };
}
