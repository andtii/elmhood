import * as T from 'three';
import type { Flipper } from '../games/flipper.ts';
import { rng } from '../games/kit.ts';
import { Parts, material, lit } from './parts.ts';
import { print } from './print.ts';

export function harbor(p: Parts) {
    const { scene, fixed, colour } = p;
    const random = rng(33);
    // A lake beneath the cabinet with moonlit ripples, islands and lanterns.
    const water = print(1024, 1024, g => {
        const grad = g.createLinearGradient(0, 0, 0, 1024);
        grad.addColorStop(0, colour.sky); grad.addColorStop(.4, colour.ink); grad.addColorStop(.67, '#070e21'); grad.addColorStop(1, '#030617');
        g.fillStyle = grad; g.fillRect(0, 0, 1024, 1024);
        for (let i = 0; i < 16000; i++) {
            g.fillStyle = random() > .5 ? '#92d3ff10' : '#04091b2b';
            g.fillRect(random() * 1024, random() * 1024, random() * 17, .45 + random());
        }
    });
    p.box(fixed, new T.MeshBasicMaterial({ map: water }), 120, -40, -74, 1600, 1700, 1);
    const tree = material('#07192a'), rock = material('#111831');
    for (let i = 0; i < 66; i++) {
        const x = i < 32 ? 120 + (i % 2 ? 1 : -1) * (249 + random() * 245) : random() * 990 - 380;
        const y = i < 32 ? random() * 460 - 140 : -185 - random() * 190;
        p.drum(fixed, rock, x, y, -72, 22 + random() * 23, 24, 9, 7);
        for (let j = 0; j < 4; j++) {
            const h = random() * 59 + 18, u = x + random() * 34 - 17, v = y + random() * 28 - 14;
            for (let k = 0; k < 3; k++) p.drum(fixed, tree, u, v, -60 + h * (.22 + k * .24), h * (.21 - k * .03), h * .62, 0, 7);
        }
        if (i % 3 === 0) {
            p.drum(fixed, p.amber, x, y + 22, -56, 1.4, 4);
            p.flare(fixed, '#ffa143', x, y + 24, -54, 27);
        }
    }
    const sparks = [];
    for (let i = 0; i < 420; i++) {
        const x = random() * 1080 - 420;
        if (x > -21 && x < 261) continue;
        sparks.push(x, random() * 115 - 55, random() * 620 - 250);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(sparks, 3));
    const stars = new T.Points(geo, new T.PointsMaterial({ size: 5, map: p.glow, blending: T.AdditiveBlending, transparent: true, depthWrite: false }));
    scene.add(stars);
    const lanterns = lit('#ffad38');
    // The pier and red timber boathouses are outside the glass, lower than the table.
    const plank = material('#674937'), falun = material('#822737');
    for (const [x, y] of [[-90, 43], [328, 102]] as const) {
        for (let j = 0; j < 19; j++) p.box(fixed, plank, x, y + j * 7, -59, 39, 6.6, 3);
        for (const side of [-1, 1]) for (let j = 0; j < 4; j++) {
            const u = x + side * 18, v = y + j * 41;
            p.drum(fixed, plank, u, v, -59, 2.1, 32, 2.1, 8);
            p.drum(fixed, lanterns, u, v, -41, 1.8, 4);
            p.flare(fixed, '#ffb650', u, v, -39, 24);
        }
        p.box(fixed, falun, x, y + 9, -42, 54, 53, 38);
        for (const side of [-1, 1]) {
            p.box(fixed, p.dark, x + side * 15, y + 9, -16, 36, 61, 4).rotation.z = -side * .52;
            p.box(fixed, p.amber, x + side * 14, y + 36, -44, 9, 1, 12);
            p.box(fixed, plank, x + side * 14, y + 37, -44, 1, 1, 12);
            p.flare(fixed, '#ff9944', x + side * 14, y + 39, -43, 26);
        }
    }
    const boat = p.place(scene, new T.Group(), -62, 180, -68);
    const hull = p.drum(boat, falun, 0, 0, 0, 11, 11, 16, 12);
    hull.scale.z = 2.35;
    p.drum(boat, plank, 0, 0, 29, 1, 65);
    const sail = new T.Shape();
    sail.moveTo(0, 0); sail.lineTo(22, 8); sail.lineTo(0, 48);
    p.drum(boat, p.ivory, 0, 0, 5.7, 14, 1).scale.z = 2.3;
    p.drum(boat, plank, 0, 0, 6.4, 12, 1).scale.z = 2.35;
    for (const z of [-14, 14]) p.box(boat, falun, 0, z, 7.5, 23, 5, 2);
    const cloth = material('#ffdfaa');
    cloth.side = T.DoubleSide;
    p.mesh(boat, new T.ShapeGeometry(sail), cloth, 0, 0, 12).rotation.y = .85;
    p.mesh(boat, new T.ShapeGeometry(sail), falun, 0, 0, 13).rotation.y = 3.99;
    p.flare(boat, '#ffc24c', 0, 0, 62, 18);
    const reflection = print(128, 512, g => {
        for (let i = 0; i < 145; i++) {
            const w = random() * 80;
            g.fillStyle = i % 2 ? '#fbb66170' : '#ffda9760';
            g.fillRect(64 - w / 2 + random() * 29 - 15, i * 3.5, w, random() * 4);
        }
    });
    const reflectionMat = new T.MeshBasicMaterial({ map: reflection, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
    for (const [x, y] of [[-90, 225], [328, 285]] as const) {
        p.mesh(fixed, new T.PlaneGeometry(43, 135), reflectionMat, x, y, -73).rotation.x = -Math.PI / 2;
    }
    return (t: number, game: Flipper) => {
        lanterns.color.set(game.reward > 0 ? '#31ffbc' : '#ffad38');
        reflectionMat.color.set(game.reward > 0 ? '#27ffe8' : '#ffffff');
        stars.position.y = Math.sin(t * .45) * 9;
        stars.position.x = Math.cos(t * .25) * 7;
        reflectionMat.opacity = .65 + Math.sin(t * 3) * .17;
        boat.position.z = 241 + Math.sin(t * .12) * 35;
        boat.rotation.set(Math.sin(t * 1.3) * .045, -.32 + .15 * Math.cos(t * .3), .07 * Math.cos(t * 1.4));
    };
}

function yardSurface(p: Parts, factory: boolean) {
    const rand = rng(17);
    const map = print(1024, 1024, g => {
        g.fillStyle = factory ? '#202c47' : '#35212a';
        g.fillRect(0, 0, 1024, 1024);
        for (let i = 0; i < 64000; i++) {
            g.fillStyle = i % 2 ? '#ebd6ed12' : '#04040b44';
            g.fillRect(rand() * 1024, rand() * 1024, 1 + rand() * 4, rand() * 5);
        }
        if (factory) {
            g.fillStyle = '#090e20';
            for (let i = 0; i < 1024; i += 64) { g.fillRect(0, i, 1024, 1); g.fillRect(i, 0, 1, 1024); }
        }
    });
    p.box(p.fixed, new T.MeshBasicMaterial({ map }), 120, 60, -74, 1600, 1600, 1);
}

export function railYard(p: Parts) {
    yardSurface(p, false);
    const { fixed, scene, dark, ink, brass } = p;
    const wood = material('#482931'), red = material('#9c332a'), steel = material('#5e5160', .75);
    for (const x of [-80, 320, -192, 432]) {
        for (let y = -370; y < 510; y += 14) p.box(fixed, wood, x, y, -71, 68, 9, 5);
        for (const d of [-22, 22]) p.box(fixed, steel, x + d, 54, -66, 4, 900, 7);
        for (let y = -216; y <= 388; y += 123) {
            p.drum(fixed, dark, x - 39, y, -28, 1.7, 92);
            p.box(fixed, dark, x - 29, y, 17, 24, 3, 3);
            p.drum(fixed, brass, x - 19, y, 13, 7, 5, 2);
            p.drum(fixed, p.amber, x - 19, y, 10, 5, 2);
            p.flare(fixed, '#ff8b38', x - 19, y + 2, 8, 51);
            p.flare(fixed, '#f17932', x - 19, y, -62, 105, .38);
        }
    }
    const engine = p.place(scene, new T.Group(), -80, 0, -50);
    p.box(engine, red, 0, 0, 0, 54, 126, 8);
    p.drum(engine, ink, 0, 15, 23, 21, 86).rotation.x = Math.PI / 2;
    for (const y of [-14, 14, 42, 57]) p.ring(engine, brass, 0, y, 23, 21, 1.7).rotation.x = 0;
    p.drum(engine, steel, 0, 36, 49, 7, 21, 11);
    p.drum(engine, ink, 0, 36, 60, 12, 4);
    p.drum(engine, brass, 0, 59, 28, 8, 5).rotation.x = Math.PI / 2;
    p.flare(engine, '#ffe493', 0, 65, 28, 45, 1);
    p.box(engine, red, 0, -41, 25, 50, 37, 45);
    p.box(engine, dark, 0, -41, 50, 60, 46, 7, 3);
    for (const d of [-16, 16]) p.box(engine, p.amber, d, -22, 34, 11, 1, 14);
    for (let i = 1; i < 4; i++) {
        const y = -137 * i;
        p.box(engine, red, 0, y, 12, 51, 125, 44);
        p.box(engine, steel, 0, y, 36, 55, 127, 6, 3);
        for (let j = -50; j <= 50; j += 12) p.box(engine, dark, 0, y + j, 39, 50, 2, 2);
    }
    const signal = lit('#ef3535');
    for (const y of [10, 225]) {
        p.drum(fixed, dark, 305, y, -6, 2, 36);
        p.box(fixed, ink, 305, y, 13, 14, 9, 20, 2);
        p.drum(fixed, signal, 305, y + 5, 14, 5, 2).rotation.x = Math.PI / 2;
    }
    const clouds = Array.from({ length: 10 }, () => p.flare(engine, '#e8b593', 0, 36, 60, 42));
    // Station platform with a brass clock and illuminated edges.
    p.box(fixed, wood, 320, 70, -48, 77, 435, 50);
    for (const x of [287, 353]) p.box(fixed, p.amber, x, 70, -22, 1.5, 435, 1);
    for (let i = 0; i < 22; i++) p.box(fixed, ink, 320, -138 + i * 20, -23, 74, 1, 1);
    p.drum(fixed, dark, 320, 120, 3, 3, 58);
    const clock = p.place(fixed, new T.Group(), 320, 121, 34);
    clock.rotation.x = -.72;
    p.drum(clock, brass, 0, 0, 0, 26, 6).rotation.x = Math.PI / 2;
    p.drum(clock, p.ivory, 0, 3, 0, 23, 1).rotation.x = Math.PI / 2;
    for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        p.box(clock, ink, 19 * Math.cos(a), 4, 19 * Math.sin(a), 4, 1, 1.5).rotation.z = a;
    }
    p.box(clock, ink, 0, 5, 9, 2, 1, 18);
    p.box(clock, ink, -5, 5, 3, 13, 1, 2).rotation.z = -.55;
    let last = 0, travelled = 232;
    return (t: number, game: Flipper) => {
        signal.color.set(game.pressure === 3 ? '#35ff92' : '#ef3535');
        travelled += Math.min(.1, t - last) * (game.reward > 0 ? 98 : 35);
        last = t;
        engine.position.z = travelled % 1060 - 200;
        clouds.forEach((s, i) => {
            const u = (t * .67 + i / clouds.length) % 1;
            s.position.set(u * 18, 68 + u * 52, 36 - u * 111);
            s.scale.setScalar(30 + u * 62);
            s.material.opacity = .45 * (1 - u);
        });
    };
}

export function warehouse(p: Parts) {
    yardSurface(p, true);
    const { fixed, scene, dark, ink } = p;
    const carton = material('#895433'), tape = material('#c18b49'), yellow = material('#be751b');
    const strip = lit('#88c8ff');
    function box(parent: T.Object3D, x: number, y: number, h: number, w: number) {
        p.box(parent, carton, x, y, h, w, 38, 29);
        p.box(parent, tape, x, y, h, 6, 38.4, 29.5);
        p.box(parent, p.ivory, x - 8, y + 6, h + 14.7, 9, 10, .45);
        for (let j = 0; j < 4; j++) p.box(parent, ink, x - 11 + 2 * j, y + 6, h + 15, .9, 7, .3);
    }
    const packages: T.Group[] = [];
    for (const side of [-1, 1]) {
        const x = 120 + side * 197;
        p.box(fixed, ink, x, 50, -42, 68, 840, 19);
        for (let i = -360; i < 470; i += 12) p.drum(fixed, dark, x, i, -32, 5.3, 66, 5.3, 10).rotation.z = Math.PI / 2;
        for (const d of [-35, 35]) {
            p.box(fixed, yellow, x + d, 50, -31, 4, 840, 13);
            p.box(fixed, strip, x + d, 50, -24, 1.4, 840, 1);
        }
        const parcels = p.place(scene, new T.Group(), x, 0, -12);
        for (let i = -6; i <= 7; i++) {
            const size = (i + 6) % 3;
            box(parcels, (size - 1) * 4, i * 85, 0, 35 + size * 6);
        }
        packages.push(parcels);
        for (let j = -3; j < 5; j++) {
            const y = j * 88, u = x + 89 * side;
            for (let k = 0; k < 3; k++) {
                p.box(fixed, yellow, u, y, -69 + 40 * k, 65, 88, 4);
                for (const v of [-20, 20]) box(fixed, u, y + v, -52 + 40 * k, 48);
            }
            for (const d of [-30, 30]) p.box(fixed, dark, u + d, y + 43, -9, 5, 5, 130);
        }
    }
    return (t: number, game: Flipper) => {
        strip.color.set(game.balls.length > 1 ? '#62ffbd' : game.order < 0 ? '#ff642f' : '#88c8ff');
        packages[0]!.position.z = (t * 21) % 255 - 120;
        packages[1]!.position.z = 120 - (t * 21) % 255;
    };
}
