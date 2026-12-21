import { PinballCamera, playbackRate } from './camera.ts';
import * as T from 'three';
import { R, type Ball, type Flipper } from '../games/flipper.ts';
import { Parts, material } from './parts.ts';
import { cabinet } from './cabinet.ts';
import { mechanisms } from './mechanisms.ts';
import { sparks } from './sparks.ts';
import { Rumble } from '../../ambience/rumble.ts';
import { world } from './world.ts';
import { titleScreen } from './title.ts';
import './view.css';

function ball(p: Parts) {
    const metal = material('#ffffff', .94, .08);
    metal.envMapIntensity = 4;
    const sphere = p.mesh(p.scene, new T.SphereGeometry(R, 32, 24), metal, 0, 0, 0);
    const ring = p.ring(p.scene, p.white, 0, 0, 0, R * 1.03, .17);
    const shadow = p.mesh(p.scene, new T.PlaneGeometry(19, 19), new T.MeshBasicMaterial({ color: '#000000', map: p.glow, transparent: true, depthWrite: false }), 0, 0, 0);
    shadow.rotation.x = -Math.PI / 2;
    const trail = Array.from({ length: 10 }, (_, i) =>
        p.flare(p.scene, p.colour.light, 0, 0, 0, 21 - i, .64 - i * .06));
    let previous: Ball | undefined;
    function trace(b: Ball | undefined, active: boolean, dt: number) {
        let head = sphere.position;
        const reset = b !== previous || head.distanceToSquared(trail[0]!.position) > 10000;
        previous = b;
        const k = reset ? 1 : 1 - Math.exp(-dt * 53);
        for (const glow of trail) {
            glow.visible = active && !!b;
            glow.position.lerp(head, k);
            head = glow.position;
        }
    }
    return { sphere, shadow, ring, trace };
}

function effect(p: Parts) {
    const glow = p.flare(p.scene, p.colour.trim, 0, 0, 10, 62);
    const ring = p.ring(p.scene, p.neon, 0, 0, 10, 1, .035);
    const label = document.createElement('span');
    label.className = 'pin-points';
    return { glow, ring, label, age: 1 };
}

/** One view per open cabinet. The same meshes survive a restart and the demo-to-play transition. */
export class PinballView {
    readonly element = document.createElement('div');
    private renderer: T.WebGLRenderer;
    private camera = new PinballCamera();
    private parts: Parts;
    private updateCabinet;
    private updateHardware;
    private updateWorld;
    private balls: ReturnType<typeof ball>[] = [];
    private rumble = new Rumble();
    private sparks;
    private effects: ReturnType<typeof effect>[];
    private effectIndex = 0;
    private last = 0;
    private score = document.createElement('div');
    private title;
    private status = document.createElement('div');
    private notice = document.createElement('div');
    private lastNews = 0;
    private cameraButton = document.createElement('button');
    private follow = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    private current?: Flipper;

    constructor(game: Flipper, canvas: HTMLCanvasElement, start: () => void) {
        this.renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = T.PCFShadowMap;
        const p = this.parts = new Parts(game.table);
        this.sparks = sparks(p);
        this.updateWorld = world(p);
        this.updateCabinet = cabinet(p, game);
        this.updateHardware = mechanisms(p, game);
        p.batch();
        this.element.className = 'pin-view';
        this.element.style.setProperty('--pin', p.colour.light);
        this.title = titleScreen(game.table, start);
        this.score.className = 'pin-score';
        this.status.className = 'pin-status';
        this.notice.className = 'pin-notice';
        this.cameraButton.className = 'pin-camera';
        this.cameraButton.addEventListener('click', () => { this.toggleCamera(); this.cameraButton.blur(); });
        this.element.append(canvas, this.score, this.status, this.notice, this.cameraButton);
        this.effects = Array.from({ length: 8 }, () => effect(p));
        this.element.append(...this.effects.map(e => e.label), this.title.root);
        this.bind(game);
        // Drag to inspect either side. Release to settle back into the shooting view.
        const origin = new T.Vector2();
        canvas.onpointerdown = e => {
            canvas.setPointerCapture(e.pointerId);
            origin.set(e.clientX, e.clientY);
        };
        canvas.onpointermove = e => {
            if (!canvas.hasPointerCapture(e.pointerId)) return;
            this.camera.orbit.set(T.MathUtils.clamp((e.clientX - origin.x) * .004, -1.05, 1.05),
                T.MathUtils.clamp((e.clientY - origin.y) * .003, -.37, .49));
        };
        canvas.onlostpointercapture = () => this.camera.orbit.set(0, 0);
    }
    toggleCamera() { this.follow = !this.follow; }
    private bind(game: Flipper) {
        if (this.current) this.current.onImpact = undefined;
        this.current = game;
        for (const e of this.effects) e.age = 1;
        game.onImpact = (x, y, points) => {
            const e = this.effects[this.effectIndex++ % this.effects.length]!;
            this.sparks.hit(x, y, points);
            e.age = 0;
            e.glow.position.set(x, 15, y);
            e.ring.position.set(x, 12, y);
            e.label.textContent = '+' + points;
        };
    }

    get playbackRate() {
        return this.current ? playbackRate(this.current, this.follow) : 1;
    }

    draw(game: Flipper, t: number, phase: 'ready' | 'play' | 'over', record = '', remainder = 0) {
        if (this.current !== game) this.bind(game);
        const dt = Math.min(.1, t - this.last);
        this.last = t;
        const w = this.element.clientWidth, h = this.element.clientHeight;
        if (!w || !h) return;
        const scale = Math.min(devicePixelRatio, 2, Math.sqrt(2700000 / (w * h)));
        const canvas = this.renderer.domElement;
        if (canvas.width !== Math.floor(w * scale) || canvas.height !== Math.floor(h * scale)) {
            this.renderer.setSize(w * scale, h * scale, false);
        }
        this.camera.aspect = w / h;
        // Between slow-motion ticks the shooter lane is a straight, unobstructed run.
        const first = game.balls[0];
        const follow = this.follow && phase === 'play';
        const laneOffset = follow && game.balls.length === 1 && first?.lane && first.vy < -400
            ? first.vy * remainder * T.MathUtils.smoothstep(first.y, 70, 120) : 0;
        this.camera.track(game, dt, follow, laneOffset);
        this.updateCabinet(game, t);
        this.updateHardware(game, dt);
        this.sparks.step(dt);
        if (phase === 'play') {
            let speed = 0;
            for (const b of game.balls) speed = Math.max(speed, Math.hypot(b.vx, b.vy));
            this.rumble.set(Math.min(.14, speed * .00029), speed / 38);
        } else this.rumble.stop();
        const total = String(game.score).padStart(7, '0');
        const status = 'KULA ' + Math.min(3, 4 - game.left) + ' / 3    ·    ' + game.mult + '×' + '\n' + game.mission;
        const message = game.newsT ? game.news : game.reward ? game.table.rewardWord + ' ' + Math.ceil(game.reward) : '';
        this.updateWorld(t, game, phase === 'ready' ? game.table.title.toUpperCase() : total, message || game.mission);
        if (this.score.textContent !== total) this.score.textContent = total;
        if (this.status.textContent !== status) this.status.textContent = status;
        this.title.update(phase, game.score, record);
        const hint = game.balls.some(b => b.lane && b.y > 296 && Math.abs(b.vy) < 30);
        const notice = hint ? game.charge ? 'SLÄPP   ' + Math.round(100 * game.charge) + '%' : 'HÅLL ↓ OCH SLÄPP' : message;
        if (this.notice.textContent !== notice) this.notice.textContent = notice;
        if (phase === 'play' && game.newsT > this.lastNews && !hint && this.follow) {
            this.notice.getAnimations().forEach(animation => animation.cancel());
            this.notice.animate([
                { transform: 'translate(-50%, 12px) scale(.8)' },
                { transform: 'translate(-50%, -6px) scale(1.24)', color: 'var(--pin)', boxShadow: '0 0 30px var(--pin)', offset: .3 },
                { transform: 'translate(-50%, 0) scale(1)' },
            ], { duration: 540, easing: 'ease-out' });
        }
        this.lastNews = game.newsT;
        const mode = this.follow ? 'C   ·   Följ kulan' : 'C   ·   Översikt';
        if (this.cameraButton.textContent !== mode) this.cameraButton.textContent = mode;
        while (this.balls.length < game.balls.length) this.balls.push(ball(this.parts));
        this.balls.forEach(({ sphere, shadow, ring, trace }, i) => {
            const b = game.balls[i];
            sphere.visible = shadow.visible = ring.visible = !!b;
            if (!b) { trace(undefined, false, dt); return; }
            sphere.position.set(b.x, R + (b.h ?? 0) + .4, b.y + laneOffset);
            const powered = game.reward > 0 || game.balls.length > 1 || game.newsT > 1.25;
            trace(b, phase === 'play' && this.follow && (b.lane ? b.vy < -400 : powered || b.rail !== undefined), dt);
            const roll = dt * (phase === 'play' ? this.playbackRate : 1) / R;
            sphere.rotation.x += b.vy * roll;
            sphere.rotation.z -= b.vx * roll;
            ring.position.copy(sphere.position);
            ring.quaternion.copy(this.camera.quaternion);
            shadow.position.set(b.x + 1, .66, b.y + laneOffset - 1);
        });
        for (const e of this.effects) {
            e.age += dt;
            e.glow.visible = e.ring.visible = e.age < .29;
            e.label.hidden = e.age > .78;
            if (e.label.hidden) continue;
            e.glow.material.opacity = .85 - 3 * e.age;
            e.ring.scale.setScalar(5 + e.age * 85);
            const q = e.glow.position.clone().project(this.camera);
            e.label.style.transform = `translate(${w * (q.x + 1) / 2}px,${h * (1 - q.y) / 2 - 60 * e.age}px) translate(-50%,-100%)`;
            e.label.style.opacity = String(Math.min(1, (.78 - e.age) * 3));
        }
        this.renderer.render(this.parts.scene, this.camera);
    }

    dispose() {
        if (this.current) this.current.onImpact = undefined;
        this.rumble.stop();
        this.parts.dispose();
        this.renderer.dispose();
        this.element.remove();
    }
}
