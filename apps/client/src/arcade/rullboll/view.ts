import { orPad } from '../words.ts';
import * as T from 'three';
import { arcadeRenderer, fitRenderer } from '../three.ts';
import { Parts } from '../../games/table/parts.ts';
import { sparks } from '../table/sparks.ts';
import { aimSlope, powerAt, balls, floor, radius, type Rullboll } from '../games/rullboll.ts';
import { cups } from '../games/rollCard.ts';
import { TOUCH } from '../../device.ts';
import { fair, lane } from './lane.ts';
import './view.css';

export class LaneView {
    element = document.createElement('div');
    private renderer;
    private parts = new Parts('#ffba61');
    private camera = new T.PerspectiveCamera(49, 1, 1, 1800);
    private lane = lane(this.parts);
    private wheel = fair(this.parts);
    private dust = sparks(this.parts);
    private last = 0;
    private seen = -1;
    private fixed = false;
    private panel;
    private score;
    private throws;
    private meter;
    private chain;
    private result;
    private record;
    private button;

    constructor(canvas: HTMLCanvasElement, start: () => void) {
        this.renderer = arcadeRenderer(canvas);
        const p = this.parts;
        p.scene.background = new T.Color('#102439');
        p.scene.fog = new T.FogExp2('#102439', .0009);
        p.scene.environmentIntensity = .48;
        p.scene.add(new T.HemisphereLight('#fff0dd', '#9797b9', 1.15));
        const key = new T.DirectionalLight('#ffefd3', 2.1);
        key.position.set(-120, 330, -100);
        key.target.position.set(0, 0, -180);
        key.castShadow = true;
        Object.assign(key.shadow.camera, { left: -230, right: 230, top: 230, bottom: -230, far: 700 });
        key.shadow.mapSize.set(1024, 1024);
        key.shadow.normalBias = .32;
        p.scene.add(key, key.target);
        p.batch();
        const el = this.element;
        el.className = 'tivoli';
        el.innerHTML = `
            <div class="rb-score">POÄNG<strong></strong></div>
            <div class="rb-balls"></div>
            <div class="rb-chain"></div>
            <div class="rb-meter"><span></span><i></i></div>
            <div class="rb-result"></div>
            <div class="rb-panel">
                <small>★　ÄLMHULTS TIVOLI　★</small>
                <h1>Rullboll</h1>
                <div>Nio bollar · Guld ger dubbelt<br>Träffa guld i följd för extra poäng</div>
                <p></p><button></button>
            </div>`;
        el.prepend(canvas);
        this.panel = el.querySelector<HTMLElement>('.rb-panel')!;
        this.score = el.querySelector('strong')!;
        this.throws = el.querySelector<HTMLElement>('.rb-balls')!;
        this.chain = el.querySelector<HTMLElement>('.rb-chain')!;
        this.meter = el.querySelector<HTMLElement>('.rb-meter')!;
        this.result = el.querySelector<HTMLElement>('.rb-result')!;
        this.record = el.querySelector('p')!;
        this.button = el.querySelector('button')!;
        this.button.onclick = () => { this.button.blur(); start(); };
    }
    toggleCamera() { this.fixed = !this.fixed; }

    draw(game: Rullboll, t: number, phase: 'ready' | 'play' | 'over', record: string) {
        const size = fitRenderer(this.renderer, this.element);
        if (!size) return;
        const { ball, aim, ring, glow } = this.lane;
        const b = game.roll, s = b?.s ?? 0, done = b?.done ?? 0;
        const target = cups[game.lit] ?? cups[0]!;
        const playing = phase === 'play';
        const cam = this.camera;
        const follow = this.fixed || !playing ? 0 : T.MathUtils.smoothstep(s, 30, 295) * (1 - T.MathUtils.smoothstep(done, .48, 1.15));
        cam.aspect = size.w / size.h;
        cam.fov = Math.max(49, T.MathUtils.radToDeg(2 * Math.atan(.356 / cam.aspect)));
        cam.position.set((b?.x ?? 0) * follow * .44, 205 - 22 * follow, 166 - 301 * follow);
        cam.lookAt(cam.position.x * .8, 29 * follow, -142 - 154 * follow);
        cam.updateProjectionMatrix();
        this.wheel.rotation.z = t * .14;
        aim.visible = !b && playing;
        aim.rotation.y = -Math.atan(aimSlope(game.aim));
        const sink = Math.min(1, done * 4);
        const cup = b && cups[b.cup];
        ball.position.set(T.MathUtils.lerp(b?.x ?? 0, cup?.x ?? 0, sink),
            radius + (b?.h ?? 0) - 18 * sink ** 2, -T.MathUtils.lerp(s, cup?.s ?? s, sink));
        ball.rotation.x = -s / radius;
        ball.rotation.z = -.44;
        ball.visible = sink < 1;
        ring.position.set(target.x, floor(target.s) + 6, -target.s);
        ring.scale.setScalar(target.r + 1 + .6 * Math.sin(t * 7));
        glow.position.copy(ring.position);
        glow.material.opacity = .39 + .12 * Math.sin(t * 7);
        const changed = this.element.dataset.phase !== phase;
        if (changed || game.history.length !== this.seen) {
            this.seen = game.history.length;
            this.score.textContent = String(game.score).padStart(3, '0');
            const streak = game.streak > 1 ? 'GULD × ' + game.streak + '　' : 'DUBBELT!  ';
            this.result.textContent = b && done ? (b.cup === game.lit ? streak : '') + '+' + b.points : '';
            this.chain.textContent = '★ × ' + game.streak + '　Nästa guld +' + game.bonus;
            if (b && cup) this.dust.hit(cup.x, -cup.s, b.points * 10, floor(cup.s) + 12);
            this.throws.replaceChildren(...Array.from({ length: balls }, (_, i) => {
                const item = document.createElement('span');
                item.textContent = String(game.history[i] ?? '');
                return item;
            }));
        }
        this.dust.step(Math.min(.05, t - this.last));
        this.last = t;
        this.renderer.render(this.parts.scene, cam);
        this.result.hidden = !done;
        this.meter.style.setProperty('--gold', powerAt(target.s) * 100 + '%');
        this.chain.hidden = !game.streak || !!b;
        this.meter.hidden = !!b;
        this.meter.style.setProperty('--power', game.power * 100 + '%');
        this.panel.hidden = playing;
        if (changed) {
            this.element.dataset.phase = phase;
            this.panel.querySelector('h1')!.textContent = phase === 'ready' ? 'Rullboll' : game.score + ' poäng';
            this.button.textContent = (phase === 'ready' ? 'Spela' : 'Spela igen') + orPad(TOUCH ? '' : '　↵', (k) => '　' + k.a);
        }
        if (!playing && this.record.textContent !== record) this.record.textContent = record;
    }
    dispose() {
        this.parts.dispose();
        this.renderer.dispose();
        this.element.remove();
    }
}
