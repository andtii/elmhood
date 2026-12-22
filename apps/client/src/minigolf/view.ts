import * as T from 'three';
import { MeshBuilder } from '@elmhood/town-kit';
import { halo, reflections, print } from '../world/print.ts';
import { disposeScene } from '../world/disposeScene.ts';
import { padNav } from '../games/pad.ts';
import { typingIn } from '../hud/typing.ts';
import { strength, setup } from './putting.ts';
import { bench, bulbs, putter } from './bench.ts';
import { lane } from './lane.ts';
import { Labels } from './labels.ts';
import { LANE_UP } from './build.ts';
import { mini, controls } from './store.ts';
import type { Hole } from './course.ts';
import { BALL_R, heightOf, onLane, moverAt, pathAt, type Shot, type ShotEvent } from './sim.ts';

const { damp, smoothstep } = T.MathUtils;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

export function table(gl: T.WebGLRenderer, town: T.Scene, h: Hole) {
    const scene = new T.Scene(),
        camera = new T.PerspectiveCamera(43, 1, 0.025, 40);
    scene.background = new T.Color('#123642');
    const fog = (scene.fog = new T.FogExp2('#123642', 0.039));
    scene.environment = reflections('#ffd6a2');
    scene.environmentIntensity = 0.38;
    const sun = new T.DirectionalLight('#ffdfaa', 2.3);
    sun.position.set(-4, 7, 2);
    const pool = new T.PointLight('#ffd29a', 5, 5);
    pool.position.set(0.5, 1.8, -3.6);
    scene.add(sun, pool, new T.HemisphereLight('#fff8e8', '#5a8897', 1.65), bench(h));
    const m = new MeshBuilder(),
        labels = new Labels(2);
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.74 });
    const pieces = lane(
        m,
        h,
        { x: 0, y: -LANE_UP, z: 0, yaw: 0, n: h.n },
        labels,
        mat,
        new T.MeshBasicMaterial({ color: '#78ff98' }),
        new T.MeshBasicMaterial({ color: '#36474b' }),
    );
    // A repeat of fibres in local metres. Keep the existing surface and obstacle colours.
    const cloth = print(256, 256, (g) => {
        g.fillStyle = '#eeeae8';
        g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 13000; i++) {
            g.fillStyle = i % 2 ? '#ffffff' : '#c3c0b9';
            g.fillRect(Math.random() * 256, Math.random() * 256, 1, 2);
        }
    });
    cloth.wrapS = cloth.wrapT = T.RepeatWrapping;
    const geo = m.geometry(),
        pos = geo.getAttribute('position'),
        uv = [];
    for (let i = 0; i < pos.count; i++) uv.push(pos.getX(i), pos.getZ(i) + pos.getY(i));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const surface = mat.clone();
    surface.map = cloth;
    scene.add(new T.Mesh(geo, surface), ...pieces.views.map((v) => v.object));
    const signs = labels.mesh(),
        lights = bulbs(h);
    if (signs) scene.add(signs);
    if (lights) scene.add(lights);
    let tower: T.Group | undefined;
    let gone = false,
        releaseTower: (() => void) | undefined;
    void pieces.tower?.then((t) => {
        if (!t) return;
        if (gone) {
            t.dispose();
            return;
        }
        tower = t.object;
        scene.add(t.object);
        releaseTower = () => {
            scene.remove(t.object);
            t.dispose();
        };
    });

    const ball = new T.Mesh(new T.SphereGeometry(BALL_R, 32, 20), new T.MeshStandardMaterial({ roughness: 0.16, envMapIntensity: 2 }));
    const club = putter(),
        stroke = new T.Group();
    stroke.add(club);
    const shadow = new T.Mesh(
        new T.PlaneGeometry(0.31, 0.31),
        new T.MeshBasicMaterial({ map: halo(), color: '#100b0b', transparent: true, opacity: 0.94, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    const shade = new T.InstancedMesh(shadow.geometry, shadow.material, 256);
    shade.count = 0;
    const stamp = new T.Object3D();
    stamp.rotation.x = -Math.PI / 2;
    const cast = (x: number, y: number, d: number, r: number) => {
        stamp.position.set(x, d, -y);
        stamp.scale.setScalar(r);
        stamp.updateMatrix();
        shade.setMatrixAt(shade.count++, stamp.matrix);
    };
    for (const [x, y, r] of h.posts ?? []) cast(x, y, heightOf(h, x, y) + 0.006, 18 * r);
    for (const ring of h.rings)
        for (let j = 0; j < ring.length; j++) {
            const [ax, ay] = ring[j]!,
                [bx, by] = ring[(j + 1) % ring.length]!;
            const n = Math.ceil(Math.hypot(ax - bx, ay - by) / 0.14);
            for (let i = 0; i < n && shade.count < 256; i++) cast(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n, -0.079, 1.9);
        }
    scene.add(shade);
    const ring = new T.Mesh(new T.RingGeometry(0.87, 1, 44), new T.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    const dots = new T.InstancedMesh(new T.SphereGeometry(0.014, 8, 6), new T.MeshBasicMaterial({ color: '#fff8ca' }), 18);
    dots.frustumCulled = false;
    const matrix = new T.Matrix4();
    scene.add(ball, shadow, stroke, ring, dots);
    // Swap only the main render pass. Offscreen portraits and previews keep their own cameras.
    const render = gl.render;
    const draw: typeof render = (s, c) => {
        if (s !== town) return render.call(gl, s, c);
        const exposure = gl.toneMappingExposure;
        gl.toneMappingExposure = 0.86;
        try {
            render.call(gl, scene, camera);
        } finally {
            gl.toneMappingExposure = exposure;
        }
    };
    gl.render = draw;

    const keys = new Map<string, number>(),
        pad = padNav('.lv-ask', '.lk-btn');
    const clear = () => {
        keys.clear();
        controls.strike = false;
    };
    const down = (e: KeyboardEvent) => {
        if ((typingIn(e.target) && !(e.target instanceof HTMLInputElement && e.target.type === 'range')) || document.querySelector('.lv-ask')) return;
        if (e.code.startsWith('Arrow') || e.code === 'ShiftLeft') {
            if (!e.repeat && mini.ready) {
                // A tap is a fine adjustment regardless of the frame rate.
                keys.set(e.code, performance.now());
                if (e.code === 'ArrowLeft') controls.aim -= 0.003;
                if (e.code === 'ArrowRight') controls.aim += 0.003;
                if (e.code === 'ArrowUp') mini.power = strength(mini.power + 0.005);
                if (e.code === 'ArrowDown') mini.power = strength(mini.power - 0.005);
            }
        } else if (e.code === 'Space') {
            if (!e.repeat && mini.ready) controls.strike = true;
        } else if (e.code === 'KeyV') {
            if (!e.repeat) mini.survey = !mini.survey;
        } else return;
        e.preventDefault();
    };
    const up = (e: KeyboardEvent) => keys.delete(e.code);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    let lie = '',
        pulse = 0,
        size = 0,
        followX = 0,
        followY = 0,
        fresh = true;
    const target = new T.Quaternion();
    const pivot = new T.Vector3(),
        eye = new T.Vector3();
    function contact(x: number, y: number, kind: ShotEvent['k'] | 'hit') {
        pulse = 0.42;
        size = kind === 'cup' ? 0.6 : kind === 'lip' ? 0.38 : 0.23;
        ring.position.set(x, heightOf(h, x, y) + 0.018, -y);
        ring.material.color.set(kind === 'lip' ? '#ff6435' : kind === 'cup' ? '#ffda45' : '#aefffa');
    }
    return {
        hole: h,
        contact,
        update(x: number, y: number, visible: boolean, colour: string, t: number, dt: number, turn: number, shot: Shot | null, elapsed: number) {
            const rolling = !!shot;
            if (lights && h.theme === 'station') {
                const closed = moverAt(h.movers![0]!, t) !== null;
                lights.material.emissive.set(closed ? '#ff2400' : '#30ff8b');
                lights.material.color.copy(lights.material.emissive);
            }
            for (const view of pieces.views) view.update(t);
            if (lights) lights.material.emissiveIntensity = reduced.matches ? 0.8 : 1 + 0.68 * Math.sin(t * 4);
            const z = heightOf(h, x, y),
                ready = mini.ready;
            const key = turn + ':' + x + ':' + y;
            if (ready && key !== lie) {
                lie = key;
                const start = setup(h, x, y);
                mini.distance = start.distance;
                mini.power = start.power;
                controls.aim = start.aim;
            }
            if (rolling) lie = '';
            const gamepad = navigator.getGamepads?.()[0];
            const dialog = !!document.querySelector('.lv-ask');
            if (dialog) {
                clear();
                if (gamepad) pad.step(gamepad, () => document.querySelector<HTMLButtonElement>('.lv-ask button')?.click());
            } else {
                if (gamepad && pad.pressed(gamepad, 3) && !fresh) mini.survey = !mini.survey;
                if (gamepad && pad.pressed(gamepad, 0) && ready && !fresh) controls.strike = true;
                if (ready) {
                    const axis = (i: number, lo: string, hi: string) => {
                        const v = gamepad?.axes[i] ?? 0;
                        const held = (code: string) => keys.has(code) && performance.now() - keys.get(code)! > 150;
                        return Number(held(hi)) - Number(held(lo)) + (Math.abs(v) > 0.15 ? v ** 3 : 0);
                    };
                    const step = Math.min(0.05, dt);
                    controls.aim += axis(0, 'ArrowLeft', 'ArrowRight') * step * (keys.has('ShiftLeft') ? 0.15 : 1.55);
                    const change = axis(1, 'ArrowUp', 'ArrowDown');
                    if (change) mini.power = strength(mini.power - change * step * 0.48);
                }
            }
            const aim = controls.aim;
            ball.visible = shadow.visible = visible;
            ball.position.set(x, z + BALL_R, -y);
            ball.material.color.set(colour);
            shadow.position.set(x + 0.009, z + 0.007, -y - 0.006);
            stroke.visible = dots.visible = ready;
            if (ready) {
                stroke.position.copy(ball.position);
                stroke.rotation.y = -aim;
                club.position.z = 0.09 + mini.power * 0.28;
                dots.count = 0;
                for (let i = 1; i <= 18; i++) {
                    const u = x + Math.sin(aim) * i * 0.09,
                        v = y + Math.cos(aim) * i * 0.09;
                    if (!onLane(h, u, v)) break;
                    dots.setMatrixAt(dots.count++, matrix.makeTranslation(u, heightOf(h, u, v) + 0.021, -v));
                }
                dots.instanceMatrix.needsUpdate = true;
            }
            // Reuse the sight beads as a brief tail of actual positions, including banks.
            if (shot && visible && !reduced.matches) {
                dots.visible = true;
                dots.count = 0;
                for (let i = 1; i <= 12; i++) {
                    if (elapsed < i * 0.013) break;
                    const p = pathAt(shot, elapsed - i * 0.013);
                    if (p.hidden) break;
                    const scale = (13 - i) / 12;
                    matrix.makeScale(scale, scale, scale);
                    matrix.setPosition(p.x, heightOf(h, p.x, p.y) + BALL_R, -p.y);
                    dots.setMatrixAt(dots.count++, matrix);
                }
                dots.instanceMatrix.needsUpdate = true;
            }
            pulse = Math.max(0, pulse - dt);
            ring.visible = pulse > 0;
            ring.scale.setScalar(reduced.matches ? 0.16 : 0.05 + size * (1 - pulse / 0.42));
            ring.material.opacity = pulse / 0.42;
            const canvas = gl.domElement;
            const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
            if (aspect !== camera.aspect) {
                camera.aspect = aspect;
                camera.updateProjectionMatrix();
            }
            const survey = mini.survey;
            if (tower) tower.visible = survey || y < 4.4;
            fog.density = survey ? 0.009 : 0.039;
            const rate = fresh || reduced.matches ? 1 : 1 - Math.exp(-dt * 12);
            const near = 1 - smoothstep(Math.hypot(x - h.cup[0], y - h.cup[1]), 0.22, 2.4);
            followX = fresh ? x : damp(followX, x, 18, dt);
            followY = fresh ? y : damp(followY, y, 18, dt);
            const zoom = Math.max(1, 0.7 / aspect);
            const lift = h.theme === 'tower' ? 1.15 * (1 - smoothstep(y, 2.4, 4)) : 0;
            if (survey) {
                eye.set(0, Math.max(16, 6.6 / aspect), -3.68);
                pivot.set(0, 0, -3.7);
            } else {
                const push = rolling && !reduced.matches ? 0.18 : 0;
                eye.set(followX, z + (1.88 + lift - 0.66 * near) * zoom, -followY + (2.86 + lift - 2.1 * near - push) * zoom);
                pivot.set(followX, z, -followY - (1.76 + lift * 0.63 - 1.63 * near - push) * zoom);
            }
            camera.position.lerp(eye, rate);
            camera.quaternion.slerp(target.setFromRotationMatrix(matrix.lookAt(eye, pivot, camera.up)), rate);
            fresh = false;
        },
        dispose() {
            gone = true;
            clear();
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
            window.removeEventListener('blur', clear);
            if (gl.render === draw) gl.render = render;
            releaseTower?.();
            shade.dispose();
            dots.dispose();
            disposeScene(scene);
        },
    };
}
