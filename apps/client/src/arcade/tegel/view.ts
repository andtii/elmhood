import { orPad } from '../words.ts';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BW, BH, PAD_Y, R, names, Tegelkross, tint } from '../games/tegelkross.ts';
import type { Game } from '../games/types.ts';
import { arcadeRenderer, fitRenderer } from '../three.ts';
import { TOUCH } from '../../device.ts';
import { forge, sky, sled } from './world.ts';
import { Effects } from './effects.ts';
import './view.css';

type Phase = 'ready' | 'play' | 'over';
function node(parent: HTMLElement, cls: string, label = '') {
    const el = document.createElement('div');
    el.className = 'tk-' + cls;
    el.textContent = label;
    parent.append(el);
    return el;
}

export class KilnView {
    readonly element = document.createElement('div');
    paused = false;
    private scene = new T.Scene();
    private camera = new T.PerspectiveCamera(36,1,1,1800);
    private renderer: T.WebGLRenderer;
    private fans = forge(this.scene);
    private float = sky(this.scene);
    private paddle = sled(this.scene);
    private fx = new Effects(this.scene);
    private lamp = new T.PointLight(0xff9b25,950,58);
    private bricks = new T.InstancedMesh(new RoundedBoxGeometry(BW,11,BH,2,1.8), new T.MeshStandardMaterial({ roughness: .42 }),64);
    private marks = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial({ color: '#43273a' }),128);
    private trails = new T.InstancedMesh(new T.SphereGeometry(1,12,8),new T.MeshBasicMaterial(),100);
    private orbs = new T.InstancedMesh(new T.SphereGeometry(R,28,18),new T.MeshStandardMaterial({color: '#fffad1', emissive: '#ffcb75', emissiveIntensity: .82}),5);
    private pose = new T.Object3D();
    private colour = new T.Color();
    private status = node(this.element,'status');
    private score = node(this.status,'score');
    private stage = node(this.status,'stage');
    private power = node(this.status,'power');
    private hint = node(this.element,'hint');
    private panel = node(this.element,'panel');
    private tag = node(this.panel,'tag');
    private title = node(this.panel,'title');
    private sub = node(this.panel,'sub');
    private action = document.createElement('button');
    private best = node(this.panel,'best');
    private current?: Tegelkross;
    private last = 0;
    private width = 0;
    private height = 0;
    private pull = 1;

    constructor(canvas: HTMLCanvasElement, press: () => void) {
        this.element.className = 'tk-view';
        this.element.prepend(canvas);
        this.action.type = 'button';
        this.action.addEventListener('click', () => { this.action.blur(); press(); });
        this.panel.insertBefore(this.action, this.best);
        canvas.addEventListener('pointerdown', press);
        this.renderer = arcadeRenderer(canvas);
        this.renderer.setClearAlpha(0); // Keep the sunset gradient behind the islands.
        const sun = new T.DirectionalLight('#fff0ce',2.55);
        sun.position.set(-145,315,55);
        sun.target.position.set(120,0,158);
        sun.castShadow = true;
        Object.assign(sun.shadow.camera,{left:-215,right:215,bottom:-210,top:210,near:1,far:720});
        sun.shadow.mapSize.set(1024,1024);
        sun.shadow.normalBias = .28;
        this.scene.add(sun,sun.target,new T.HemisphereLight('#fff9fa','#cf95ae',1.72),this.lamp);
        this.bricks.castShadow = this.bricks.receiveShadow = this.orbs.castShadow = true;
        for (const mesh of [this.bricks,this.marks,this.trails,this.orbs]) {
            mesh.frustumCulled = false;
            this.scene.add(mesh);
        }
    }

    private frame(t: number, ready: boolean, dt: number) {
        const size = fitRenderer(this.renderer, this.element);
        if (!size) return;
        const { w, h } = size;
        const c = this.camera;
        if (w !== this.width || h !== this.height) {
            this.width = w; this.height = h;
            c.aspect = w/h;
            c.fov = 2*Math.atan(Math.max(.337,.317/c.aspect))*180/Math.PI;
            c.updateProjectionMatrix();
        }
        this.pull = T.MathUtils.damp(this.pull,ready ? 1 : 0,5,dt);
        c.position.set(120+this.pull*155*Math.cos(t*.21),436-this.pull*146,405+this.pull*68);
        c.lookAt(120,0,178);
        this.fans.forEach((m,i) => { m.rotation.y = t*(i%2 ? 3 : -3); });
        this.float(t);
        this.fx.draw(dt);
        this.renderer.render(this.scene,c);
    }

    private put(m: T.InstancedMesh,x: number,y: number,z: number,sx=1,sy=1,sz=1,angle=0,colour?: string) {
        const p = this.pose;
        p.position.set(x,y,z);
        p.scale.set(sx,sy,sz);
        p.rotation.y = angle;
        p.updateMatrix();
        if (colour) m.setColorAt(m.count,this.colour.set(colour));
        m.setMatrixAt(m.count++,p.matrix);
    }

    private pieces(g: Tegelkross,t: number) {
        const {bricks,marks,trails,orbs} = this;
        bricks.count = marks.count = trails.count = orbs.count = 0;
        for (const b of g.bricks) {
            const x = b.x + BW/2, z = b.y + BH/2;
            this.put(bricks,x,5.5,z,1,1,1,0,tint(b));
            if (b.kind === '*') {
                this.put(marks,x,11,z,5,1,5,Math.PI/4);
                for (const s of [-1,1]) this.put(marks,x+s*7,11,z,2,1,2,Math.PI/4);
            } else if (b.kind === '+') {
                this.put(marks,x,11,z,9,1,2);
                this.put(marks,x,11,z,2,1,8);
            } else if (b.hp > 1) {
                for (const s of [-1,1]) this.put(marks,x+8*s,11,z,2,1,10);
            }
        }
        this.paddle.position.set(g.px,0,PAD_Y+5);
        this.paddle.position.y = g.parry ? 2 : 0;
        if (g.parry || g.fire) {
            this.put(trails,g.px,12,PAD_Y,g.width/2,1.3,1.5,0,g.fire ? '#ff8727' : '#67ffed');
        }
        this.paddle.scale.x = g.width/48;
        for (const d of g.drops) {
            this.put(bricks,d.x,9,d.y,.57,.45,.83,Math.sin(t*5)*.25,'#25ffcb');
            this.put(marks,d.x,12,d.y,8,1,2);
            this.put(marks,d.x,12,d.y,2,1,7);
        }
        this.lamp.visible = !!g.balls.length;
        this.lamp.intensity = g.fire ? 3600 : 980;
        orbs.material.emissive.set(g.fire ? '#ff6517' : '#fff3ce');
        for (const b of g.balls) {
            this.put(orbs,b.x,6,b.y);
            this.lamp.position.set(b.x,10,b.y);
            for (let i=1;i<=12;i++) {
                const r = g.stuck ? 1.15 : (1-i/13)*3.1;
                const x = b.x + (g.stuck ? Math.sin(g.aim)*i*7 : -b.vx*i*.009);
                const z = b.y - (g.stuck ? Math.cos(g.aim)*i*7 : b.vy*i*.009);
                if (x>0 && x<240 && z>22) this.put(trails,x,5,z,r,r,r,0,g.fire ? '#ff6517' : g.stuck ? '#fff7b2' : '#ffb448');
            }
        }
        for (const mesh of [bricks,marks,trails,orbs]) {
            mesh.instanceMatrix.needsUpdate = true;
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        }
    }

    draw(g: Game, t: number, phase: Phase, record: string) {
        if (!(g instanceof Tegelkross)) return;
        if (g !== this.current) {
            this.current = g;
            this.fx.reset();
            const playSound = g.onBurst;
            g.onBurst = e => { playSound?.(e); this.fx.burst(e); };
        }
        const ready = phase === 'ready', playing = phase === 'play';
        const mode = this.paused ? 'pause' : phase;
        if (this.element.dataset.phase !== mode) this.element.dataset.phase = mode;
        this.panel.hidden = playing && !this.paused;
        this.status.hidden = this.hint.hidden = !playing || this.paused;
        if (this.paused) {
            this.tag.textContent = names[g.stage]!;
            this.title.textContent = 'PAUS';
            this.sub.textContent = 'Tryck precis när du tar emot klotet för dubbel laddning.';
            this.action.textContent = orPad('FORTSÄTT ▶', (k) => `FORTSÄTT  ${k.a}`);
            this.best.textContent = '';
        } else if (playing) {
            this.score.textContent = String(g.score).padStart(6,'0') + '  ' + '●'.repeat(g.lives);
            this.stage.textContent = g.level + ' / ' + names[g.stage];
            this.power.textContent = g.fire ? '🔥 ' + (g.fire/60).toFixed(1) : g.charge === 8 ? orPad(TOUCH ? 'B • ELDKLOT' : 'SHIFT • ELD', (k) => k.b + ' • ELD') : '◆'.repeat(g.charge)+'◇'.repeat(8-g.charge);
            this.power.classList.toggle('hot', !!g.fire || g.charge === 8);
            this.hint.textContent = g.until > g.tick ? g.notice : g.stuck ? orPad(TOUCH ? 'A  •  SKJUT' : 'MELLANSLAG  •  SKJUT', (k) => k.a + '  •  SKJUT') :
                g.chain >= 3 ? g.chain+' I RAD' : g.wide ? 'BRED SLÄDE  '+ Math.ceil(g.wide/60) : '';
        } else {
            this.tag.textContent = ready ? '◆   LOKSTALLARNA   /   ÄLMHULT   ◆' : 'MUR '+g.level+'   /   '+names[g.stage];
            this.title.textContent = ready ? 'TEGELKROSS' : g.score + ' P';
            this.sub.textContent = ready ? 'Guld delar klotet. Fånga gröna plus för en bredare släde. Parera vid träff för att ladda eldklotet snabbare.' : 'Sista klotet föll genom molnen.';
            this.action.textContent = ready ? 'SPELA   ▶' : 'SPELA IGEN   ▶';
            this.best.textContent = record;
        }
        this.pieces(g,t);
        this.frame(t,!playing,this.paused ? 0 : Math.min(.1,t-this.last));
        this.last = t;
    }

    dispose() {
        this.scene.traverse(o => {
            if (o instanceof T.InstancedMesh) o.dispose();
            if (o instanceof T.Mesh) { o.geometry.dispose(); o.material.dispose(); }
            if (o instanceof T.DirectionalLight) o.dispose();
        });
        this.renderer.dispose();
        this.renderer.forceContextLoss();
        this.element.remove();
    }
}
