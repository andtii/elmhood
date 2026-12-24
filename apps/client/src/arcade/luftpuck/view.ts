import { orPad } from '../words.ts';
import * as T from 'three';
import { synth } from '../../ambience/synth.ts';
import { TOUCH } from '../../device.ts';
import { Parts } from '../../games/table/parts.ts';
import { sparks } from '../table/sparks.ts';
import { clamp } from '../games/kit.ts';
import { arcadeRenderer, fitRenderer } from '../three.ts';
import type { CabinetControls, GameView } from '../games/cabinets.ts';
import { NO_PAD } from '../games/types.ts';
import { Luftpuck, MID, WIN, RECHARGE, BURST } from '../games/luftpuck.ts';
import { colours, rink } from './rink.ts';
import { lake } from './lake.ts';
import './view.css';

const { hiss, tone } = synth({ tone: .002, hiss: .001 });
type Phase = 'ready' | 'play' | 'over';
type Seats = CabinetControls['seats'];

export class RinkView implements GameView {
    readonly element = document.createElement('div');
    private camera = new T.PerspectiveCamera(36, 1, 10, 2900);
    private renderer;
    private parts = new Parts('#8ed5ff');
    private weather = lake(this.parts);
    private pieces = rink(this.parts);
    private sparks = sparks(this.parts);
    private trail = Array.from({ length: 10 }, (_, i) => {
        const mat = new T.MeshBasicMaterial({ color: '#ff9318', transparent: true, opacity: .46 - .045 * i, depthWrite: false });
        return this.parts.drum(this.parts.scene, mat, 0, 0, 1, 6 - .5 * i, .5);
    });
    private wave = this.parts.mesh(this.parts.scene, new T.RingGeometry(.94, 1, 64),
        new T.MeshBasicMaterial({ transparent: true, depthWrite: false }), 120, MID, 1);
    private flash = this.parts.place(this.parts.scene, new T.PointLight(0xffffff, 0, 145), 120, MID, 36);
    private last = 0;
    private phase?: Phase;
    private lastHit = 0;
    private intro = 1;
    private goalAt = -10;
    private previous = new T.Vector3();
    private cursor?: T.Vector3;
    private $ = (cls: string) => this.element.querySelector<HTMLElement>('.rk-' + cls)!;

    constructor(canvas: HTMLCanvasElement, activate: () => void, private controls: CabinetControls) {
        this.wave.rotation.x = -Math.PI / 2;
        this.parts.batch();
        this.renderer = arcadeRenderer(canvas);
        const el = this.element;
        el.className = 'rink';
        el.innerHTML = `
            <section class="rk-panel">
                <small>★　MÖCKELN WINTER CUP　★</small>
                <h1>LUFT<span>PUCK</span></h1>
                <strong class="rk-mode"></strong>
                <div class="rk-guide"></div>
                <button class="rk-go"></button>
                <div class="rk-record"></div>
            </section>
            <div class="rk-team rk-home"><span></span><b></b><i></i></div>
            <div class="rk-team rk-away"><span></span><b></b><i></i></div>
            <div class="rk-call"></div>
            <div class="rk-hint"></div>
            <button class="rk-boost">RUSA</button>`;
        el.prepend(canvas);
        this.$('go').onclick = activate;
        this.$('boost').onpointerdown = activate;
        const point = (e: PointerEvent) => {
            const b = canvas.getBoundingClientRect();
            const ray = new T.Raycaster();
            ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.camera);
            this.cursor = ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), new T.Vector3()) ?? undefined;
        };
        canvas.onpointerdown = e => {
            if (this.phase !== 'play') return;
            canvas.setPointerCapture(e.pointerId);
            point(e);
        };
        canvas.onpointermove = e => { if (canvas.hasPointerCapture(e.pointerId)) point(e); };
        canvas.onlostpointercapture = () => { this.cursor = undefined; Object.assign(controls.touch, NO_PAD); };
    }

    private effects(g: Luftpuck, t: number, dt: number, phase: Phase) {
        const { puck, mallets } = this.pieces;
        const snap = this.phase !== phase || g.wait > .85;
        const blend = snap || !g.view ? 1 : 1 - Math.exp(-dt * 51);
        const place = (obj: T.Object3D, d: { x: number; y: number }) => {
            obj.position.x += (d.x - obj.position.x) * blend;
            obj.position.z += (d.y - obj.position.z) * blend;
        };
        for (const [i, { m, boost }] of mallets.entries()) {
            place(m, i ? g.cpu : g.me);
            boost.visible = g.cooldown[i]! > RECHARGE - BURST;
        }
        this.previous.copy(puck.position);
        place(puck, g.puck);
        const e = g.event;
        if (this.phase !== phase && phase === 'play') this.goalAt = -10;
        if (this.lastHit !== e.n && phase !== 'ready' && (!snap || e.kind === 'goal')) {
            if (e.kind === 'goal') {
                this.goalAt = t;
                this.wave.position.set(e.x, 1, e.y);
                this.flash.position.set(e.x, 36, e.y);
                this.flash.color.set(colours[g.last] ?? '#ffffff');
                (this.wave.material as T.MeshBasicMaterial).color.copy(this.flash.color);
                for (const dx of [-24, 0, 24]) this.sparks.hit(e.x + dx, e.y, 500);
                const won = g.last === g.view || !!g.humans[1];
                (won ? [392, 494, 587, 784] : [392, 330, 262]).forEach((hz, i) => tone(hz, .38, .11, 'triangle', i * .086));
                hiss(.52, .13, 1350);
            } else if (e.kind === 'dash') {
                hiss(.17, .24, 1850); tone(200, .15, .12, 'triangle', 0, 3);
            } else if (e.kind === 'serve') tone(784, .16, .08);
            else {
                const strike = e.kind === 'strike';
                this.sparks.hit(e.x, e.y, 0);
                tone(strike ? 360 + Math.min(g.rally, 18) * 14 : 225, .1, .14, 'triangle', 0, .45);
                hiss(.045, .18, strike ? 2600 : 1350);
            }
        }
        const fade = clamp(1 - (t - this.goalAt) / .72, 0, 1);
        this.wave.visible = fade > 0;
        this.wave.scale.setScalar(12 + 125 * (1 - fade));
        (this.wave.material as T.Material).opacity = fade * .9;
        this.flash.intensity = 42500 * fade ** 2;
        this.lastHit = e.n;
        this.sparks.step(dt);
        for (let i = this.trail.length - 1; i >= 0; i--) {
            const dot = this.trail[i]!;
            dot.visible = !g.wait && !g.over;
            dot.position.copy(snap ? puck.position : i ? this.trail[i - 1]!.position : this.previous);
            dot.position.y = .8;
        }
    }

    draw(g: Luftpuck, t: number, phase: Phase, record: string) {
        const dt = Math.min(.1, t - this.last);
        this.last = t;
        const size = fitRenderer(this.renderer, this.element);
        if (!size) return;
        const { w, h } = size;
        const aspect = w / h, wide = aspect > 1.24, cam = this.camera;
        this.intro = phase === 'ready' ? 1 : Math.max(0, this.intro - dt * 1.7);
        const a = this.intro * this.intro * (3 - 2 * this.intro);
        const angle = 1.08 - .49 * a, yaw = a * (.47 + Math.sin(t * .28) * .075);
        const distance = Math.max(560, 428 / aspect) * (1 + a * (wide ? .15 : .45));
        cam.position.set(120 + distance * Math.cos(angle) * Math.sin(yaw), distance * Math.sin(angle), MID + distance * Math.cos(angle) * Math.cos(yaw));
        cam.lookAt(120, 0, MID);
        cam.setViewOffset(w, h, wide ? -.187 * w * a : 0, wide ? 0 : .18 * h * a, w, h);
        cam.updateMatrixWorld();
        if (this.cursor) {
            const m = g.view ? g.cpu : g.me;
            const x = this.cursor.x - m.x - m.vx * .04, y = this.cursor.z - m.y - m.vy * .04;
            Object.assign(this.controls.touch, { left: x < -3, right: x > 3, up: y < -3, down: y > 3 });
        }
        this.weather(t, dt);
        this.effects(g, t, dt, phase);
        this.hud(g, phase, this.controls.seats, record, t);
        this.renderer.render(this.parts.scene, cam);
    }

    private hud(g: Luftpuck, phase: Phase, seats: Seats, record: string, t: number) {
        if (phase !== this.phase) this.element.dataset.phase = this.phase = phase;
        const local = seats === 'local', two = local || seats === 'online';
        const controls = local ? 'P1   WASD  ·  Mellanslag  ·  Vänster Shift\nP2   Pilar  ·  Höger Shift  ·  Enter' :
            orPad(TOUCH ? 'Dra klubban med fingret. Tryck RUSA för ett snabbt skott.' :
            'Pilar / WASD eller dra med musen\nMellanslag rusar  ·  Shift bromsar', (k) => `${k.go} flyttar\n${k.a} rusar  ·  ${k.b} bromsar`);
        const set = (key: string, value: string) => {
            const node = this.$(key);
            if (node.textContent !== value) node.textContent = value;
        };
        if (phase !== 'play') {
            const winner = g.goals[0] === WIN ? 0 : 1;
            const result = local ? 'Spelare ' + (winner + 1) + ' vann!' : winner === g.view ? 'Du vann!' : two ? 'Motspelaren vann' : 'Maskinen vann';
            set('mode', phase === 'over' ? result + '   ' + g.goals.join(' – ') :
                seats === 'waiting' ? 'Väntar på spelare 1…' : (local ? 'Två på samma tangentbord' : two ? 'Du är spelare ' + (g.view + 1) : seats === 'full' ? 'Fullt bord · solo' : 'Mot maskinen') + '  ·  Först till ' + WIN);
            set('guide', phase === 'over' ? 'Längsta duellen  ·  ' + g.bestRally + ' slag' + (g.bestBanks ? '  ·  ' + g.bestBanks + ' vallar' : '') + '\n' + g.scoreOf(g.view) + ' poäng' : controls);
            set('go', (phase === 'ready' ? 'SPELA' : 'RETURMATCH') + orPad(TOUCH ? '  →' : local ? '   ␣' : '   ↵', (k) => '   ' + k.a));
            set('record', record);
        }
        if (phase !== 'play') return;
        for (const i of [0, 1]) {
            const node = this.$(i ? 'away' : 'home');
            set((i ? 'away' : 'home') + ' b', String(g.goals[i]));
            set((i ? 'away' : 'home') + ' span', local ? 'P' + (i + 1) : i === g.view ? 'DU' : two ? 'P' + (i + 1) : 'CPU');
            node.style.setProperty('--ready', String(clamp(1 - g.cooldown[i]! / RECHARGE, 0, 1)));
        }
        const match = g.goals.includes(WIN - 1);
        set('call', t - this.goalAt < .78 ? (g.goalBanks > 1 ? 'DUBBELVALL!' : g.goalBanks ? 'VALLSKOTT!' : 'MÅL!') : g.wait ? 'TEKNING' : g.rally > 3 ? g.rally + ' SLAG' : match ? 'MATCHBOLL' : '');
        set('hint', local ? 'WASD  +  Mellanslag     /     Pilar  +  Höger Shift' : orPad(TOUCH ? '' : 'Mellanslag / A   Rusa     ·     Shift / X   Bromsa', (k) => `${k.a}   Rusa     ·     ${k.b}   Bromsa`));
    }

    dispose() {
        this.parts.dispose();
        this.renderer.dispose();
        this.element.remove();
    }
}
