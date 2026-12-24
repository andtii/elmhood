import { orPad } from '../words.ts';
import * as T from 'three';
import { synth } from '../../ambience/synth.ts';
import { TOUCH } from '../../device.ts';
import { arcadeRenderer, fitRenderer } from '../three.ts';
import { clamp } from '../games/kit.ts';
import {
    CX, CY, Dart, FLY, LOOK, MODE_LINE, MODE_NAME, LEVEL_INFO, SETTINGS, scoreAt,
} from '../games/dart.ts';
import { arrow, room } from './room.ts';
import './view.css';

const { tone, hiss } = synth({ tone: .003, hiss: .006 });
const palette = ['#e63b29', '#1cc0ac', '#ebac20', '#558af1', '#ac60ee'];
const ease = (u: number) => u * u * (3 - 2 * u);
function ring(radius: number, width: number, colour: string) {
    const mesh = new T.Mesh(new T.RingGeometry(radius - width, radius, 80),
        new T.MeshBasicMaterial({ color: colour, transparent: true, depthTest: false, depthWrite: false }));
    mesh.renderOrder = 5;
    return mesh;
}

export class DartView {
    readonly element = document.createElement('div');
    private renderer;
    private scene = new T.Scene();
    private camera = new T.PerspectiveCamera(42, 1, 1, 1800);
    private room;
    private darts = Array.from({ length: 3 }, () => arrow(palette[0]!));
    private sight = ring(3.6, 1, '#ffffff');
    private dot = ring(1, 1, '#111111');
    private sway = ring(1, .069, '#ffde8a');
    private goal = ring(6, 1.4, '#14dffd');
    private shock = ring(1, .08, '#ffe49a');
    private particles = new T.InstancedMesh(new T.BoxGeometry(.8, 2.4, .8), new T.MeshBasicMaterial({ color: '#ffe9a1' }), 36);
    private temp = new T.Object3D();
    private fixed = matchMedia('(prefers-reduced-motion: reduce)').matches;
    private last = '';
    private colour = palette[0]!;
    private previousHud = '';
    private panel = document.createElement('section');
    private hud = document.createElement('div');
    private action = document.createElement('button');
    private label(parent: HTMLElement, tag: string) {
        const node = document.createElement(tag);
        parent.appendChild(node);
        return node;
    }
    private title = this.label(this.panel, 'h1');
    private info = this.label(this.panel, 'p');
    private options = this.label(this.panel, 'div');
    private note = this.label(this.panel, 'small');
    private abort = new AbortController();
    private help = this.label(this.hud, 'nav');
    private round = this.label(this.hud, 'header');
    private points = this.label(this.hud, 'aside');
    private turn = this.label(this.hud, 'strong');
    private prompt = this.label(this.hud, 'footer');

    constructor(canvas: HTMLCanvasElement, start: () => void) {
        this.renderer = arcadeRenderer(canvas);
        this.room = room(this.scene, SETTINGS.Club.rings);
        this.scene.add(...this.darts, this.sight, this.dot, this.sway, this.shock, this.goal, this.particles);
        this.element.className = 'dart-room';
        this.help.textContent = 'Shift   Finsikta\nC         Byt kamera';
        this.hud.className = 'dart-score';
        this.panel.prepend(Object.assign(document.createElement('b'), { textContent: '✦   LOKSTALLARNA   ✦' }));
        this.panel.appendChild(this.action);
        this.action.addEventListener('click', () => { this.action.blur(); start(); }, { signal: this.abort.signal });
        this.element.append(canvas, this.panel, this.hud);
    }

    toggleCamera() { this.fixed = !this.fixed; }

    private overlay(g: Dart, ready: boolean, record: string) {
        const stage = g.release;
        const id = ready ? 'ready' + record : [g.phase, g.mode, g.level, g.cpu, g.row, g.cur, g.dart, g.round, g.view,
            g.seated.join(), g.players.map(q => q.score + '/' + q.away).join(), stage, record].join('|');
        if (id === this.previousHud) return;
        this.previousHud = id;
        const playing = !ready && g.phase !== 'menu' && !g.over;
        this.hud.hidden = !playing;
        this.panel.hidden = playing;
        const key = orPad(TOUCH ? 'A' : 'Mellanslag', (k) => k.a);
        if (!playing) {
            const menu = !ready && !g.over;
            this.title.textContent = ready ? 'Dart' : menu ? 'Spelval' : g.players.length === 1 ? 'Resultat' :
                g.winners.length > 1 ? 'Oavgjort' : g.nameOf(g.players[g.winners[0]!]!).toLowerCase() + ' vann';
            this.info.textContent = ready ? 'Fem spelsätt   /   1–4 spelare' : menu ? (g.row === 1 ? LEVEL_INFO[g.level] : MODE_LINE[g.mode]) : MODE_NAME[g.mode] + '  /  ' + g.level;
            this.options.hidden = ready;
            const seats = g.seated.filter(Boolean).length;
            const rows = menu ? [MODE_NAME[g.mode], 'Nivå  ·  ' + g.level, seats === 4 ? 'Fullt bord' : 'Datorn  ·  ' + (g.cpu ? 'På' : 'Av')] :
                g.players.map(q => g.nameOf(q) + '   ·   ' + g.status(q) + (g.countdown ? ' kvar' : ''));
            if (!ready) {
                while (this.options.childElementCount > rows.length) this.options.lastChild?.remove();
                rows.forEach((s, i) => {
                    const el = this.options.children[i] ?? this.label(this.options, 'div');
                    el.className = menu && g.row === i ? 'selected' : '';
                    el.textContent = el.className ? '‹     ' + s + '     ›' : s;
                });
            }
            this.note.textContent = menu ? seats + '/4 vid tavlan   ·   ' + (g.view ? 'Spelare 1 väljer' : '↑ ↓ Välj   ← → Ändra') : record;
            this.action.hidden = menu && !!g.view;
            this.action.textContent = (ready ? 'Välj spel' : menu ? 'Starta' : 'Spela igen') + '   ·   ' + key;
            return;
        }
        const player = g.players[g.cur]!;
        const aim = g.phase === 'aim';
        this.round.textContent = MODE_NAME[g.mode] + '  /  ' + g.level + '  /  ' + g.round + ' av ' + g.limit;
        this.points.textContent = g.players.map((q, i) => (g.cur === i ? '◆ ' : '') + g.nameOf(q) + (q.away ? '*' : '') + '  ' + g.status(q)).join('    ');
        this.turn.textContent = g.phase === 'turn' ? g.word : g.phase === 'look' && g.last ? g.last.label + (g.last.mult > 1 ? '  ·  ' + g.last.points : '') :
            g.nameOf(player) + (g.pressure ? '   /   Avgörande' : '') + '   /   Pil ' + (g.dart + 1) + ' av 3';
        const target = scoreAt(...g.target(player), g.rings);
        const goal = g.mode === 'halve' ? 'Mål ' + g.goalName : g.mode === 'runt' ? 'Mål ' + g.status(player) :
            g.countdown ? 'Sikta på ' + target.label : 'Omgång ' + g.turnPts + ' p';
        const cue = player.seat !== g.view ? 'Vänta på din tur' : g.release === 'late' ? 'Ostadigt!' :
            g.release === 'steady' ? 'Släpp nu!' : g.held ? 'Håll kvar…' : orPad('Pilarna', (k) => k.go) + ' siktar · Håll ' + key + ' och släpp';
        const throws = g.stuck.map(q => q.label).join('   ·   ');
        this.prompt.textContent = aim ? goal + '    /    ' + cue : throws;
        this.prompt.className = aim && stage === 'steady' ? 'steady' : '';
    }

    draw(g: Dart, t: number, phase: string, record: string) {
        const fit = fitRenderer(this.renderer, this.element);
        if (!fit) return;
        const { w, h } = fit, aspect = w / h, portrait = aspect < 1;
        const ready = phase === 'ready', lobby = ready || g.phase === 'menu' || g.over;
        this.room.setRings(g.rings);
        this.overlay(g, ready, record);
        const aim = !lobby && g.phase === 'aim', flying = !lobby && g.phase === 'fly';
        const landed = !lobby && g.phase === 'look';
        const u = flying ? clamp(g.t / FLY, 0, 1) : 1;
        const x = g.sx - CX, y = CY - g.sy;
        const player = g.players[g.cur];
        const seat = player?.seat ?? 0;
        const colour = palette[lobby ? 0 : seat < 0 ? 4 : seat]!;
        const event = lobby ? 'lobby' : g.phase;
        if (event !== this.last) {
            if (flying) hiss(.23, .13, 1650, 1, 0, .073);
            if (landed) {
                tone(190, .16, .32, 'triangle', 0, .36);
                hiss(.11, .26, 810);
                if (g.last?.mult === 3 || g.last?.n === 25) [660, 880, 1320].forEach((f, i) => tone(f, .32, .09, 'sine', .04 + i * .06));
            }
            this.last = event;
        }
        // Aim is always square to the face. The camera moves sideways in flight to
        // reveal the barrel, then returns before the next player can throw.
        const zoom = this.fixed ? 0 : flying ? ease(u) : landed ? 1 - ease(clamp((g.t / LOOK - .28) / .72, 0, 1)) : 0;
        const cam = this.camera;
        cam.aspect = aspect;
        const distance = Math.max(443, 359 / aspect);
        if (lobby) {
            cam.position.set(-140 + (this.fixed ? 0 : 24 * Math.sin(t * .5)), 52, portrait ? 525 / aspect : Math.max(401, 620 / aspect));
            cam.lookAt(0, 0, 0);
            cam.setViewOffset(w, h, portrait ? 0 : -w * .192, portrait ? h * .203 : 0, w, h);
        } else {
            cam.clearViewOffset();
            cam.position.set((x - 116) * zoom, (y + 36) * zoom, distance * (1 - .61 * zoom));
            cam.lookAt(x * zoom, y * zoom, 0);
        }
        cam.updateProjectionMatrix();
        this.sight.visible = this.dot.visible = this.sway.visible = aim;
        this.sight.position.set(x, y, 0); this.dot.position.copy(this.sight.position);
        this.sway.position.set(g.ax - CX, CY - g.ay, 0);
        this.sway.scale.setScalar(g.swayRadius + 2);
        this.sway.material.color.set(g.release === 'late' ? '#ff5037' : g.release === 'steady' ? '#44ffcd' : '#ffc56d');
        this.goal.visible = aim && g.mode !== 'poang';
        if (this.goal.visible && player) {
            const [tx, ty] = g.target(player);
            this.goal.position.set(tx - CX, CY - ty, 0);
            this.goal.material.opacity = this.fixed ? 1 : .79 + .2 * Math.sin(t * 5);
        }
        this.darts.forEach((d, i) => {
            if (this.colour !== colour) {
                const replacement = arrow(colour);
                d.geometry.dispose(); d.geometry = replacement.geometry; replacement.material.dispose();
            }
            const stuck = g.stuck[i], active = flying && i === g.stuck.length;
            d.visible = lobby || !!stuck || active;
            if (lobby) {
                d.position.set([0, -19, 16][i]!, [59, 35, -8][i]!, 0);
                d.rotation.set(-.2, .38 + i * .09, i + .5);
            } else if (active) {
                const z = 310 * (1 - u);
                d.position.set(x * u + 50 * (1 - u), y * u - 65 * (1 - u) + 105 * u * (1 - u), z);
                d.rotation.set(-.17, .24, u * 5 + i);
            } else if (stuck) {
                const vibration = landed && i === g.stuck.length - 1 ? .13 * Math.sin(72 * g.t) * Math.exp(-10 * g.t) : 0;
                d.position.set(stuck.x - CX, CY - stuck.y, 0);
                d.rotation.set(-.17 + vibration, .24 + (i - 1) * .14, 5 + i);
            }
        });
        this.colour = colour;
        this.shock.visible = this.particles.visible = landed && !this.fixed;
        if (landed) {
            const f = g.t / LOOK;
            this.shock.position.set(x, y, 1);
            this.shock.scale.setScalar(3 + 32 * f);
            this.shock.material.opacity = (1 - f) ** 3;
            const o = this.temp;
            for (let i = 0; i < this.particles.count; i++) {
                const a = i * 2.4, r = (12 + i % 7 * 6) * f;
                o.position.set(x + r * Math.cos(a), y + r * Math.sin(a) - 25 * f * f, f * (i % 9) * 4);
                o.rotation.z = a + 1.57; o.scale.setScalar(1 - f);
                o.updateMatrix(); this.particles.setMatrixAt(i, o.matrix);
            }
            this.particles.instanceMatrix.needsUpdate = true;
        }
        this.room.light(this.fixed ? 0 : t, aim && g.release !== 'late' ? Math.min(1, g.held / g.settings.steady) : 0,
            landed && !this.fixed ? 2 * (1 - g.t / LOOK) : 0);
        this.renderer.render(this.scene, cam);
    }

    dispose() {
        this.room.dispose();
        this.scene.traverse(obj => {
            if (obj instanceof T.Mesh) { obj.geometry.dispose(); obj.material.dispose(); }
        });
        this.particles.dispose();
        this.renderer.dispose();
        this.abort.abort();
    }
}
