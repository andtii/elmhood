import * as T from 'three';
import { circleY, type BouleHit, type BouleRun } from '@elmhood/protocol';
import { Parts, material, lit } from '../games/table/parts.ts';
import { print } from '../games/table/print.ts';
import { showRoom, timber } from '../games/table/room.ts';
import { Model, pine } from '../world/model.ts';
import { rng } from '../world/nature/rand.ts';
import { boule } from './store.ts';
import type { Built } from './Boule.tsx';

// The last sun across the raked bed. Bake the shadows of the edging and
// trees into the grit so only the steel needs a moving contact shadow.
function bed() {
    const rand = rng(762);
    return print(768, 2048, (g) => {
        const light = g.createLinearGradient(0, 0, 470, 2048);
        ['#776456', '#c69361', '#f0be80', '#b58459', '#795d50'].forEach((c, i) => light.addColorStop(i / 4, c));
        g.fillStyle = light;
        g.fillRect(0, 0, 768, 2048);
        for (let i = 0; i < 170; i++) {
            g.strokeStyle = i % 2 ? '#52252118' : '#fff1be22';
            g.beginPath();
            g.moveTo(i * 5, 0);
            g.quadraticCurveTo(i * 5 - 53, 850, i * 5 + 21, 2048);
            g.stroke();
        }
        for (let i = 0; i < 145000; i++) {
            const x = rand() * 768,
                y = rand() * 2048,
                r = 0.6 + rand() ** 5 * 3;
            g.fillStyle = '#351f2244';
            g.fillRect(x, y, r * 1.6, r);
            g.fillStyle = i % 3 ? '#ffe7b57a' : '#53403c99';
            g.fillRect(x + 1, y - 1, r, r * 0.75);
        }
        g.fillStyle = '#32233955';
        g.fillRect(700, 0, 68, 2048);
        for (let i = 0; i < 70; i++) {
            g.fillStyle = '#32233912';
            g.beginPath();
            g.ellipse(740 - rand() * 160, rand() * 2100, rand() * 280, rand() * 21, 0.42, 0, Math.PI * 2);
            g.fill();
        }
    });
}

function grove(p: Parts, len: number, hw: number) {
    const m = new Model(),
        rand = rng(134);
    const sky = print(16, 256, (g) => {
        const dusk = g.createLinearGradient(0, 0, 0, 256);
        dusk.addColorStop(0, '#65587b');
        dusk.addColorStop(0.32, '#ff9870');
        dusk.addColorStop(0.55, '#ffda91');
        g.fillStyle = dusk;
        g.fillRect(0, 0, 16, 256);
    });
    p.scene.background = sky;
    p.scene.fog = new T.FogExp2('#ffad75', 0.042);
    p.scene.add(new T.HemisphereLight('#fff1ed', '#967580', 1.45));
    const sun = new T.DirectionalLight('#ffdf9a', 2.3);
    sun.position.set(6, 4, 8);
    p.scene.add(sun);
    p.mesh(p.fixed, new T.SphereGeometry(1.7, 32, 20), new T.MeshBasicMaterial({ color: '#fff7c0', fog: false }), 6, 32, 5);
    p.flare(p.scene, '#ffba52', 4.5, 23, 3.8, 15);
    m.block('#726839', [0, -0.25, 4], [70, 0.36, 60]);
    for (let i = 0; i < 105; i++) {
        const x = rand() * 50 - 25;
        pine(m, x, -0.16, 12 + rand() * 18, (3 + rand() * 8) * (Math.abs(x - 4) < 4 ? 0.39 : 1));
    }
    const red = timber('#a53724'),
        edge = timber('#743d26');
    for (const sign of [-1, 1]) {
        p.box(p.fixed, edge, sign * (hw + 0.05), 0, 0.02, 0.1, len, 0.21, 0.012);
        p.box(p.fixed, edge, 0, (sign * len) / 2, 0.02, hw * 2, 0.1, 0.21, 0.012);
        for (let i = 0; i < 13; i++) {
            const z = i - 6;
            p.drum(p.fixed, p.brass, sign * (hw + 0.05), z, 0.13, 0.021, 0.006);
            m.block('#552c25', [sign * 3.4, 0.36, z], [0.1, 0.88, 0.11]);
            pine(m, sign * (5 + rand() * 6), 0, z, 3 + rand() * 5);
        }
        for (const y of [0.29, 0.64]) p.box(p.fixed, red, sign * 3.4, 0, y, 0.09, 13, 0.15);
        for (let i = 0; i < 150; i++) {
            const x = sign * (hw + 0.14 + rand() * 1.14),
                z = rand() * 14 - 7;
            m.oval(i % 3 ? '#a49337' : '#576137', [x, -0.06, z], [0.18, 0.08 + rand() * 0.22, 0.19]);
            if (i % 5 === 0) m.oval('#ffca62', [x, 0.16, z], [0.044, 0.045, 0.04]);
        }
        // Slatted spectator bench with iron feet.
        for (let i = 0; i < 4; i++) {
            p.box(p.fixed, red, sign * (2.5 + 0.11 * i), 3, 0.43, 0.09, 2, 0.055, 0.01);
            if (i < 2) p.box(p.fixed, red, sign * 2.88, 3, 0.68 + 0.15 * i, 0.05, 2, 0.12, 0.01);
        }
        for (const z of [2.26, 3.74]) {
            m.block('#292635', [sign * 2.85, 0.4, z], [0.06, 0.96, 0.08]);
            m.block('#292635', [sign * 2.53, 0.17, z], [0.06, 0.5, 0.08]);
        }
    }
    // Falun red club shed, white corner boards and warm windows.
    p.box(p.fixed, red, -4, 10, 1, 4, 3, 2.2);
    for (const x of [-5.95, -2.05]) m.block('#ffedbf', [x, 1, 8.48], [0.11, 2.2, 0.1]);
    for (const x of [-5, -3]) {
        m.block('#ffe7bd', [x, 1.22, 8.45], [1, 1.05, 0.1]);
        for (const dx of [-0.21, 0.21]) for (const dy of [-0.22, 0.22]) p.box(p.fixed, p.amber, x + dx, 8.38, 1.22 + dy, 0.36, 0.04, 0.39);
    }
    m.block('#362436', [-4, 2.26, 10], [4.5, 0.32, 3.55], [0.13, 0, 0]);
    p.batch();
    p.scene.add(m.mesh());
    const sand = p.mesh(p.scene, new T.PlaneGeometry(hw * 2, len), new T.MeshBasicMaterial({ map: bed() }), 0, 0, 0);
    sand.rotation.x = -Math.PI / 2;
    return sky;
}

export function evening(gl: T.WebGLRenderer, town: T.Scene, x: Built) {
    const p = new Parts('#ffd78a'),
        sky = grove(p, x.len, x.hw);
    const camera = new T.PerspectiveCamera(48, 1, 0.025, 80);
    const restore = showRoom(gl, town, p.scene, camera, 1);
    const { balls, arc } = x;
    const shared = [balls.boules, balls.jack, balls.rings, arc.dots, arc.land, arc.stop, x.ring, ...x.measures.map((m) => m.line)];
    p.scene.add(...shared);
    const steel = balls.boules.material as T.MeshStandardMaterial;
    const grooves = print(128, 256, (g) => {
        g.fillStyle = '#ffffff';
        g.fillRect(0, 0, 128, 256);
        for (const y of [62, 68, 125, 131, 188, 194]) {
            g.fillStyle = '#192039';
            g.fillRect(0, y, 128, 3);
            g.fillStyle = '#bc8a45';
            g.fillRect(0, y, 128, 1);
        }
    });
    steel.map = grooves;
    steel.envMapIntensity = 3;
    steel.needsUpdate = true;
    const disc = p.ring(p.scene, lit('#ffe641'), 0, 0, 0.008, 0.046, 0.006);
    // At arm's length. Its grooves turn with the wrist and the hand drops
    // under load. Keep it in camera space, away from the line of play.
    const hand = new T.Mesh(balls.boules.geometry, steel);
    const heldJack = new T.Mesh(balls.jack.geometry, balls.jack.material);
    camera.add(hand, heldJack);
    p.scene.add(camera);
    const shade = new T.InstancedMesh(
        new T.CircleGeometry(1, 16).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ color: '#2d1521', transparent: true, opacity: 0.58, depthWrite: false }),
        16,
    );
    const matrix = new T.Matrix4(),
        pos = new T.Vector3(),
        eye = new T.Vector3(),
        target = new T.Vector3(),
        look = new T.Vector3();
    const grit = new T.InstancedMesh(new T.IcosahedronGeometry(0.009), material('#ffdb90'), 24);
    p.scene.add(shade, grit);
    shade.frustumCulled = grit.frustumCulled = false;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let burst = 0,
        bx = 0,
        bz = 0,
        last = 0;
    return {
        camera,
        impact(h: BouleHit, r: BouleRun) {
            const b = r.balls[h.b];
            if (b && (h.k === 0 || (h.k === 1 && h.v > 2))) {
                burst = performance.now();
                bx = b.x;
                bz = b.y;
            }
        },
        draw(now: number, jackNext: boolean) {
            const r = x.run,
                b = r?.balls.at(-1),
                j = balls.jack.position;
            const y0 = circleY(x.len),
                aspect = innerWidth / innerHeight;
            camera.aspect = aspect;
            camera.fov = aspect < 0.8 ? 57 : 47;
            camera.updateProjectionMatrix();
            const measuring = boule.measure && balls.jack.visible && !r;
            hand.visible = boule.aiming && !jackNext && !measuring;
            heldJack.visible = boule.aiming && jackNext;
            const y = 0.38 * Math.tan((camera.fov * Math.PI) / 360);
            hand.position.set(Math.min(0.27, y * aspect * 0.62), -y * (0.46 + (reduce.matches ? 0 : boule.power * 0.14)), -0.38);
            hand.rotation.set(boule.power * 3, 0, 0.4 + boule.spin);
            heldJack.position.copy(hand.position);
            disc.scale.setScalar(boule.aiming && !measuring ? 2.25 : 1);
            disc.visible = balls.jack.visible && j.y < 0.04;
            disc.position.set(j.x, 0.01, j.z);
            let n = 0;
            for (let i = 0; i < balls.boules.count; i++) {
                balls.boules.getMatrixAt(i, matrix);
                pos.setFromMatrixPosition(matrix);
                if (pos.y < 0.2) shade.setMatrixAt(n++, matrix.makeScale(0.074, 1, 0.035).setPosition(pos.x - 0.043, 0.003, pos.z - 0.022));
            }
            shade.count = n;
            shade.instanceMatrix.needsUpdate = true;
            const t = (now - burst) / 1000;
            grit.count = !reduce.matches && t < 0.34 ? 24 : 0;
            for (let i = 0; i < grit.count; i++) {
                const v = 0.24 + (i % 6) * 0.18;
                grit.setMatrixAt(
                    i,
                    matrix.makeTranslation(bx + Math.sin(i * 12) * v * t, t * (1.55 - v * 0.6 - 4.9 * t), bz + Math.cos(i * 12) * v * t),
                );
            }
            grit.instanceMatrix.needsUpdate = true;
            eye.set(aspect < 0.8 ? -0.5 : -1.22, 2.5, y0 - 2.45);
            target.set(0, 0, y0 + 6.6);
            if (!reduce.matches && b?.on) {
                eye.set(b.x * 0.75, 1.16 + b.h * 0.55, b.y - 2.25);
                target.set(b.x, b.h * 0.83, b.y + 0.55);
            } else if (!r && balls.jack.visible && (boule.measure || (!reduce.matches && !boule.aiming))) {
                const scale = aspect < 0.8 ? 1.45 : 1;
                eye.set(j.x, 1.15 * scale, j.z - 0.8 * scale);
                target.set(j.x, 0, j.z + 0.07);
            }
            const k = !last || reduce.matches || (boule.aiming && !boule.measure) ? 1 : 1 - Math.exp(-0.009 * (now - last));
            camera.position.lerp(eye, k);
            look.lerp(target, k);
            camera.lookAt(look);
            camera.updateMatrixWorld();
            last = now;
        },
        dispose() {
            restore();
            camera.remove(hand, heldJack);
            x.group.add(...shared);
            steel.map = null;
            steel.envMapIntensity = 1;
            steel.needsUpdate = true;
            grooves.dispose();
            sky.dispose();
            grit.dispose();
            shade.dispose();
            p.dispose();
        },
    };
}
