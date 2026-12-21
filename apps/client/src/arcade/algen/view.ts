import * as T from 'three';
import { DPR, TOUCH } from '../../device.ts';
import { Algen, GOAL, SEASONS } from '../games/algen.ts';
import { NX, NY } from '../games/algenPreview.ts';
import { rng } from '../games/kit.ts';
import { clearing, fruit, headland, Model, moose, pine } from './models.ts';
import { dusk, lake, skiff } from './lake.ts';
import './view.css';

const X = (NX - 1) / 2,
    Z = (NY - 1) / 2;
function label(el: HTMLElement, value: string) {
    if (el.textContent !== value) el.textContent = value;
}
function release(root: T.Object3D) {
    root.traverse((obj) => {
        if (obj instanceof T.Mesh) {
            obj.geometry.dispose();
            obj.material.dispose();
        }
    });
}
function ring(radius: number, colour: string) {
    const mesh = new T.Mesh(new T.RingGeometry(radius - 0.045, radius, 48), new T.MeshBasicMaterial({ color: colour }));
    mesh.rotation.x = -Math.PI / 2;
    return mesh;
}
function motes() {
    const r = rng(111);
    const dust = new T.InstancedMesh(new T.OctahedronGeometry(0.047), new T.MeshBasicMaterial({ color: '#fff2a1' }), 125);
    const points = Array.from({ length: dust.count }, () => [r(), r(), r()]);
    const dummy = new T.Object3D();
    return {
        dust,
        update(t: number, title: boolean, season: number) {
            dust.material.color.set(title ? '#ffec85' : ['#fffa8a', '#f5712d', '#ffffff', '#ffbad6'][season]!);
            points.forEach(([a, b, c], i) => {
                const y = (b + ((t * (title || !season ? 0.065 : -0.16)) % 1) + 1) % 1;
                dummy.position.set(
                    (a - 0.5) * (title ? 14 : 32) + 0.37 * Math.sin(t + i),
                    y * (title ? 5 : 7),
                    (c - 0.5) * (title ? 4 : 20),
                );
                dummy.scale.setScalar(Math.sin(y * Math.PI) * (title ? 0.26 : 0.9) * (0.84 + 0.42 * Math.cos(t * 3 + i)));
                dummy.updateMatrix();
                dust.setMatrixAt(i, dummy.matrix);
            });
            dust.instanceMatrix.needsUpdate = true;
            dust.frustumCulled = false;
        },
    };
}

export class ForestView {
    readonly element = document.createElement('div');
    private renderer: T.WebGLRenderer;
    private scene = new T.Scene();
    private camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
    private sunset = dusk();
    private water = new T.Color('#238da1');
    private stage = new T.Group();
    private island = new T.Group();
    private herd = [moose()];
    private board = new T.Group();
    private grove?: Algen['trees'];
    private target = [fruit(false), fruit(true)];
    private halo = ring(0.51, '#fff7b2');
    private marker = ring(0.49, '#fff4cd');
    private dust = motes();
    private light = new T.DirectionalLight('#fff0c3', 2.24);
    private boat = skiff();
    private aim = ring(0.25, '#ffffff');
    private overhead = false;
    toggleCamera() {
        this.overhead = !this.overhead;
    }
    private game?: Algen;
    private score = 0;
    private burst = new T.Group();
    private picked = -2;
    private popup = document.createElement('div');
    private menu = document.createElement('div');
    private hud = document.createElement('div');
    private stats: HTMLElement[];
    private previousPhase = '';
    private endTime = 0;

    constructor(canvas: HTMLCanvasElement, start: () => void) {
        const el = this.element;
        el.className = 'elk';
        this.renderer = new T.WebGLRenderer({ canvas, antialias: true });
        this.renderer.setPixelRatio(Math.min(devicePixelRatio, DPR[1], 1.6));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = T.PCFShadowMap;
        this.light.castShadow = true;
        this.light.shadow.mapSize.setScalar(TOUCH ? 1024 : 2048);
        this.light.shadow.normalBias = 0.018;
        this.light.shadow.bias = -0.00025;
        this.light.position.set(-6, 11, 4);
        this.aim.material.depthTest = false;
        this.aim.renderOrder = 2;
        this.stage.add(headland());
        this.island.add(lake(), this.boat, this.aim, this.board, this.halo, this.marker, ...this.target, this.burst);
        for (let i = 0; i < 18; i++) {
            const shard = new T.Mesh(
                new T.OctahedronGeometry(0.11),
                new T.MeshBasicMaterial({ color: i % 2 ? '#fffbd2' : '#ffb300' }),
            );
            this.burst.add(shard);
        }
        this.scene.add(
            this.stage,
            this.island,
            this.herd[0]!.root,
            this.dust.dust,
            this.light,
            new T.HemisphereLight('#fff7fe', '#ffccc0', 1.72),
        );
        this.stage.children[0]!.receiveShadow = true;
        this.herd[0]!.root.traverse((o) => {
            o.castShadow = true;
        });
        this.menu.className = 'elk-menu';
        this.menu.innerHTML =
            '<div class="elk-kicker"></div><div class="elk-name"></div><div class="elk-copy"></div><button></button><div class="elk-keys"></div><div class="elk-record"></div>';
        this.menu.querySelector('button')!.onclick = (e) => {
            (e.currentTarget as HTMLElement).blur();
            start();
        };
        this.hud.className = 'elk-hud';
        this.stats = ['points', 'season', 'combo', 'hops', 'slow', 'hint'].map((name) => {
            const node = document.createElement('div');
            node.className = 'elk-' + name;
            this.hud.append(node);
            return node;
        });
        this.popup.className = 'elk-popup';
        el.append(canvas, this.hud, this.menu, this.popup);
    }

    private landscape(g: Algen) {
        if (this.grove === g.trees) return;
        this.grove = g.trees;
        release(this.board);
        this.board.clear();
        const field = clearing(g.season),
            trees = new Model();
        field.receiveShadow = true;
        for (const [x, y] of g.trees) pine(trees, x - X, 0, y - Z, 1.56, g.season);
        const pines = trees.mesh();
        pines.castShadow = true;
        this.board.add(field, pines);
    }

    private animals(g: Algen, t: number, title: boolean, u: number) {
        while (!title && this.herd.length < g.body.length) {
            const calf = moose(true);
            calf.root.traverse((o) => {
                o.castShadow = true;
            });
            this.herd.push(calf);
            this.scene.add(calf.root);
        }
        this.herd.forEach(({ root, head, legs }, i) => {
            root.visible = i === 0 || (!title && i < g.body.length);
            if (!root.visible) return;

            if (title) {
                root.position.set(0, 0, 0);
                root.scale.setScalar(1);
                root.rotation.y = -0.68 + 0.07 * Math.sin(t);
                head.rotation.set(0.04 * Math.cos(2 * t), 0.25 + 0.14 * Math.sin(1.4 * t), 0.074 * Math.sin(2 * t));
                legs.forEach(({ l }) => (l.rotation.x = 0));
                return;
            }
            const [x, z] = g.body[i]!,
                [a, b] = g.previous[i] ?? [x, z];
            const dx = x - a,
                dz = z - b;
            const walk = Math.sin(Math.PI * u),
                jump = Math.abs(dx) + Math.abs(dz) > 1;
            root.position.set(a - X + dx * u, walk * (jump ? 1.58 : 0.069), b - Z + dz * u);
            const next = g.body[i - 1];
            root.rotation.y = dx || dz ? Math.atan2(dx, dz) : next ? Math.atan2(next[0] - x, next[1] - z) : Math.PI;
            root.scale.setScalar(i ? 0.326 : 0.49);
            head.rotation.set(0.09 * walk, 0, 0);
            for (const { l, side } of legs) l.rotation.x = side * Math.sin(u * 2 * Math.PI) * 0.52;
        });
    }

    draw(g: Algen, t: number, phase: 'ready' | 'play' | 'over', record: string, remainder: number) {
        const w = this.element.clientWidth,
            h = this.element.clientHeight;
        if (!w || !h) return;
        const title = phase === 'ready',
            over = phase === 'over',
            aspect = w / h,
            narrow = aspect < 1.08;
        if (
            this.renderer.domElement.width !== Math.floor(w * this.renderer.getPixelRatio()) ||
            this.renderer.domElement.height !== Math.floor(h * this.renderer.getPixelRatio())
        )
            this.renderer.setSize(w, h, false);
        if (this.previousPhase !== phase) {
            this.previousPhase = phase;
            this.element.dataset.phase = phase;
            this.menu.hidden = phase === 'play';
            this.hud.hidden = phase !== 'play';
            if (over) this.endTime = t;
            const r = title ? 4 : 11;
            Object.assign(this.light.shadow.camera, { left: -r, right: r, top: r, bottom: -r });
            this.light.shadow.camera.updateProjectionMatrix();
        }
        if (phase !== 'play') {
            const a = this.menu.children;
            label(a[0] as HTMLElement, title ? 'Lokstallarna  /  Småland' : g.cause);
            label(a[1] as HTMLElement, title ? 'Älgen' : g.score + ' p');
            label(
                a[2] as HTMLElement,
                title
                    ? 'Samla lingon och led flocken genom fyra årstider. Hoppa över granar och kalvar!'
                    : g.eaten + ' lingon  ·  ' + g.body.length + ' i flocken',
            );
            label(a[3] as HTMLElement, title ? 'Spela' : 'Spela igen');
            label(
                a[4] as HTMLElement,
                TOUCH
                    ? 'Pilar styr  ·  A hoppar  ·  B saktar ner'
                    : 'Pilar / WASD styr · Mellanslag hoppar · Shift bromsar · C byter vy',
            );
            label(a[5] as HTMLElement, record);
        }
        const cam = this.camera;
        const crop = Math.min(1, aspect / 1.8);
        this.sunset.repeat.x = crop;
        this.sunset.offset.x = (1 - crop) * 0.63;
        const span = title
            ? narrow
                ? Math.max(6.7, 3.8 / aspect)
                : Math.max(4.65, 7.8 / aspect)
            : Math.max(this.overhead ? 16.8 : 14.25, (narrow ? 14.1 : 18.4) / aspect);
        cam.left = (-span * aspect) / 2;
        cam.right = -cam.left;
        cam.top = span / 2;
        cam.bottom = -cam.top;
        const cx = title && !narrow ? -span * aspect * 0.19 : 0;
        const cy = title ? (narrow ? 1.56 - span * 0.095 : 1.53) : 0;
        cam.position.set(cx, cy + (title ? 3 : 24), title ? 16 : this.overhead ? 3 : 16);
        cam.lookAt(cx, cy, 0);
        cam.zoom = over ? 1 + 0.025 * Math.sin(Math.min(1, (t - this.endTime) * 3) * Math.PI) : 1;
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
        this.stage.visible = title;
        this.island.visible = !title;
        this.scene.background = title ? this.sunset : this.water;
        this.dust.update(t, title, g.season);
        const u = g.progress(remainder);
        this.animals(g, t, title, u);
        this.popup.hidden = true;
        if (!title) {
            if (g !== this.game) {
                this.game = g;
                this.score = 0;
                this.picked = -2;
            }
            this.landscape(g);
            this.boat.position.set(8.44, -0.48 + 0.034 * Math.sin(t * 2), 4.8 + 0.12 * Math.sin(t));
            this.boat.rotation.set(0.05 * Math.sin(t * 2), 0.12 * Math.cos(t), 0.1 * Math.sin(t));
            const { next, cause } = g.landing;
            this.aim.position.set(next[0] - X, 0.06, next[1] - Z);
            this.aim.material.color.set(cause ? '#ff1746' : g.queued ? '#ffe515' : '#fffad4');
            this.aim.scale.setScalar(cause ? 1.62 + 0.25 * Math.sin(t * 15) : 0.76);

            this.element.classList.toggle('elk-focus', g.slowing && !over);
            // Keep the fruit visible until the muzzle reaches it.
            const arriving = this.score !== g.score && u < 0.54;
            const [x, z] = arriving ? g.body[0]! : g.berry;
            this.halo.position.set(x - X, 0.02, z - Z);
            this.halo.scale.setScalar(0.94 + 0.1 * Math.sin(t * 5));
            this.target.forEach((f, i) => {
                f.visible = Number(!arriving && g.gold) === i;
                f.position.set(x - X, 0.46 + 0.1 * Math.sin(t * 4), z - Z);
                f.rotation.set(-0.86, 0.18 * Math.sin(t * 3), 0.15 * Math.sin(t * 2));
            });
            const p = this.herd[0]!.root.position;
            this.marker.position.set(p.x, 0.02, p.z);
            this.marker.material.color.set(g.queued ? '#ffe515' : '#ffffff');

            if (this.score !== g.score && !arriving) {
                this.picked = t;
                this.burst.position.set(g.body[0]![0] - X, 0.36, g.body[0]![1] - Z);
                label(this.popup, '+' + (g.score - this.score));
                this.score = g.score;
            }
            const age = t - this.picked;
            this.burst.visible = age < 0.72;
            if (this.burst.visible) {
                this.burst.children.forEach((s, i) => {
                    s.position.set(Math.sin(i * 7) * age * 2, age * (4 + (i % 4)) - age * age * 8, Math.cos(i * 7) * age * 2);
                    s.scale.setScalar(1 - age / 0.72);
                });
                const q = this.burst.position.clone().project(cam);
                this.popup.hidden = false;
                this.popup.style.transform =
                    'translate(' + ((q.x + 1) * w) / 2 + 'px,' + (((1 - q.y) * h) / 2 - age * 74) + 'px) translate(-50%,-100%)';
                this.popup.style.opacity = String(Math.min(1, (0.72 - age) * 4));
            }
            const [points, season, combo, hops, slow, hint] = this.stats;
            label(points!, g.score + ' p');
            label(season!, SEASONS[g.season] + '  ' + (g.eaten % GOAL) + ' / ' + GOAL);
            label(combo!, g.chain > 0 ? '×' + g.combo : '');
            combo!.style.setProperty('--left', g.chain * 25 + '%');
            label(hops!, 'Hopp  ' + '●'.repeat(g.jumps) + '○'.repeat(2 - g.jumps));
            label(slow!, g.slowing ? 'Bromsar' : 'Fokus');
            slow!.style.setProperty('--left', g.focus * 100 + '%');
            label(hint!, g.grace > 0 ? SEASONS[g.season]! : g.gold ? 'Ta guldbäret!' : g.queued ? 'Hopp!' : '');
        }
        this.renderer.render(this.scene, cam);
    }

    dispose() {
        this.dust.dust.dispose();
        release(this.scene);
        this.light.shadow.dispose();
        this.sunset.dispose();
        this.renderer.dispose();
        this.element.remove();
    }
}
