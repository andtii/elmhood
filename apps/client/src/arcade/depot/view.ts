import * as T from 'three';
import { print, halo } from '../../games/table/print.ts';
import { arcadeRenderer, fitRenderer } from '../three.ts';
import { label, release, Model } from '../model.ts';
import { Vandskivan } from '../games/vandskivan.ts';
import { ARRIVE, COLOURS, LEAVE } from '../games/depotCard.ts';
import { clamp, rng } from '../games/kit.ts';
import { bridge, landscape, locomotive, stall, yaw } from './models.ts';
import './view.css';

export class Depot {
    readonly element = document.createElement('div');
    private renderer: T.WebGLRenderer;
    private scene = new T.Scene();
    private camera = new T.PerspectiveCamera(40,1,.1,110);
    private sun = new T.DirectionalLight('#ffdbab', 2.15);
    private deck = bridge();
    private train = new T.Group();
    private engines = COLOURS.map(locomotive);
    private coupling = new Model();
    private wheels: T.Mesh;
    private halo = halo();
    private numbers = COLOURS.map((color,i)=>print(128,128,g=>{
        g.fillStyle = '#122336';
        g.beginPath();
        g.arc(64,64,63,0,Math.PI*2);
        g.fill();
        g.fillStyle = color;
        g.font = '900 110px system-ui';
        g.textAlign = 'center';
        g.fillText(String(i+1),64,104);
    }));
    private fog = new T.FogExp2('#234674',.014);
    private bulbs = new T.InstancedMesh(new T.SphereGeometry(.088,8,6),new T.MeshBasicMaterial({color:'#fff49c'}),24);
    private spot = new T.PointLight('#ffd472', 12, 6);
    private flakes = new T.InstancedMesh(new T.OctahedronGeometry(.034), new T.MeshBasicMaterial({color:'#fffaff'}), 550);
    private steam = new T.InstancedMesh(new T.DodecahedronGeometry(1), new T.MeshLambertMaterial({color:'#e4faff',transparent:true,opacity:.48,depthWrite:false}), 40);
    private dummy = new T.Object3D();
    private seed = rng(991);
    private snow = Array.from({length:this.flakes.count},()=>[this.seed()*32-16,this.seed()*12,this.seed()*24-16]);
    private tags: HTMLElement[] = [];
    private signs: T.Mesh<T.BoxGeometry,T.MeshBasicMaterial>[] = [];
    private lights: T.Mesh<T.BoxGeometry,T.MeshBasicMaterial>[] = [];
    private phase = '';
    private overhead = false;
    private point = new T.Vector3();

    constructor(canvas: HTMLCanvasElement, start: () => void) {
        this.renderer = arcadeRenderer(canvas);
        const el = this.element;
        el.className = 'depot';
        el.innerHTML = `
            <header><span>SKIFT <b></b></span><strong></strong><span class="lamps"></span></header>
            <section><small>ÄLMHULT &nbsp; ◆ &nbsp; LOKSTALLARNA</small><h1>Vändskivan</h1>
            <p></p><button></button><aside></aside></section>
            <footer>
                <div><small>LOK</small><b></b></div>
                <article><strong></strong><i></i><small></small></article>
                <div><small>NÄSTA</small><b></b></div>
            </footer>`;
        el.prepend(canvas);
        this.get('button').addEventListener('click', start);
        this.scene.background = new T.Color('#21416b');
        this.scene.fog = this.fog;
        this.sun.position.set(-7,13,5);
        this.sun.castShadow = true;
        this.sun.shadow.mapSize.set(1024,1024);
        Object.assign(this.sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:.1,far:42});
        this.sun.shadow.normalBias = .026;
        const land = landscape();
        this.scene.add(this.sun, new T.HemisphereLight('#abcfff','#7b6586',1.64),land,this.deck,this.train);
        this.engines.forEach((engine,i)=>{
            const number = new T.Mesh(new T.PlaneGeometry(1.34,1.34),new T.MeshBasicMaterial({map:this.numbers[i],transparent:true}));
            number.position.set(0,2.29,1.28);
            number.rotation.x = -Math.PI/2;
            engine.add(number);
        });
        this.train.add(...this.engines,this.spot);
        this.spot.position.set(0,1.32,-2.36);
        for (const x of [-.84,.84]) {
            this.coupling.block('#ffbc65',[x,0,0],[.08,.085,2.77]);
            for(const z of [-1.32,-.43,.46,1.35]) this.coupling.oval('#ffda90',[x,0,z],[.07,.116,.116]);
        }
        this.wheels = this.coupling.mesh();
        this.train.add(this.wheels);
        const bay = stall();
        COLOURS.forEach((color,i)=>{
            const group = new T.Group();
            group.rotation.y = yaw(i);
            group.add(bay.clone());
            const signal = new T.Mesh(new T.BoxGeometry(2.46,.16,.18),new T.MeshBasicMaterial({color}));
            signal.position.set(0,3.54,-8.84);
            this.signs.push(signal);
            group.add(signal);
            for (const x of [-1.92,1.92]) {
                const glow = new T.Sprite(new T.SpriteMaterial({map:this.halo,color:'#ffad45',blending:T.AdditiveBlending,depthWrite:false}));
                glow.scale.setScalar(2.3);
                glow.position.set(x,1.96,-8.61);
                group.add(glow);
            }
            const lights = new T.Mesh(new T.BoxGeometry(.2,.06,5.25),new T.MeshBasicMaterial({color}));
            lights.position.set(0,.035,-6.12);
            group.add(lights);
            this.lights.push(lights);
            this.scene.add(group);
            const tag = document.createElement('b');
            tag.className = 'bay';
            tag.textContent = String(i+1);
            tag.style.background = color;
            this.tags.push(tag);
            el.append(tag);
        });
        this.scene.traverse(obj=>{
            if(obj instanceof T.Mesh) obj.castShadow = obj.receiveShadow = true;
        });
        this.flakes.frustumCulled = this.steam.frustumCulled = false;
        this.scene.add(this.flakes,this.steam,this.bulbs);
        this.bulbs.frustumCulled = false;
    }
    private get(selector:string) { return this.element.querySelector<HTMLElement>(selector)!; }
    toggleCamera() { this.overhead = !this.overhead; }

    private weather(t:number) {
        const d = this.dummy;
        d.scale.setScalar(1);
        this.snow.forEach(([x,y,z],i)=>{
            d.position.set(x! + Math.sin(i+t*.6), 11-(y!+t*(1+i%4*.21))%12,z!);
            d.updateMatrix();
            this.flakes.setMatrixAt(i,d.matrix);
        });
        this.flakes.instanceMatrix.needsUpdate = true;
        for(let i=0;i<40;i++) {
            const k = (t*(i<10?1.12:.45)+i*.1)%1;
            if(i<10) {
                d.position.set(0,2.37,-1.44).applyQuaternion(this.train.quaternion).add(this.train.position);
            } else {
                d.position.set(1.66,5.82,-12.54).applyAxisAngle(T.Object3D.DEFAULT_UP,yaw(Math.floor((i-10)/6)));
            }
            d.position.x += k*k*1.6;
            d.position.y += k*(i<10?1.8:4);
            d.position.z += Math.sin(i*7)*k*.38;
            d.scale.setScalar((.12+k*.54)*Math.min(1,(1-k)*4));
            d.rotation.y = t+i;
            d.updateMatrix();
            this.steam.setMatrixAt(i,d.matrix);
        }
        this.steam.instanceMatrix.needsUpdate = true;
    }

    draw(v: Vandskivan,t:number,phase:'ready'|'play'|'over',record:string) {
        const fit = fitRenderer(this.renderer,this.element);
        if(!fit) return;
        const {w,h} = fit, cam = this.camera, e = v.eng;
        cam.aspect = w/h;
        const top = this.overhead || cam.aspect < 1;
        const demo = phase === 'ready';
        const scale = Math.max(1.07,1.17/cam.aspect);
        this.fog.density = .015/scale;
        cam.position.set(demo ? 2.3*Math.sin(t*.25) : 0,(top?21:15)*scale,(top?10:17)*scale-3);
        cam.lookAt(0,0,-3);
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
        this.deck.rotation.y = -v.ang-Math.PI/2;
        const outbound = e.phase === 'out';
        const k = clamp(e.t/LEAVE,0,1);
        const distance = e.phase === 'in' ? 11*(1-e.t/ARRIVE)**1.65 : outbound ? -11.9*k**1.4 : 0;
        this.train.rotation.y = outbound ? yaw(v.aim) : this.deck.rotation.y;
        this.train.position.set(0,0,distance).applyQuaternion(this.train.quaternion);
        this.wheels.position.set(0,.44+.18*Math.cos(distance/.41),.18*Math.sin(distance/.41));
        this.engines.forEach((mesh,i)=>mesh.visible=i===e.col);
        this.tags.forEach((tag,i)=>{
            const p = this.point.set(0,3.68,-8.77).applyAxisAngle(T.Object3D.DEFAULT_UP,yaw(i)).project(cam);
            tag.style.left = (p.x+1)*w/2+'px';
            tag.style.top = (1-p.y)*h/2+'px';
            tag.classList.toggle('selected',v.aim===i);
            const col = v.order[i]!;
            const colour = COLOURS[col]!;
            label(tag,String(col+1));
            tag.style.background = colour;
            this.signs[i]!.material.color.set(colour);
            this.lights[i]!.material.color.set(colour);
            this.lights[i]!.visible=v.aim===i;
        });
        // The selected route chases towards the doors, then showers gold on delivery.
        for(let i=0;i<24;i++) {
            const d = this.dummy, side = i%2 ? 1 : -1;
            const f = (i%12)/12;
            const burst = outbound && v.award>0 && k>.43 ? (k-.43)/.57 : 0;
            d.position.set(side*(.86+burst*Math.sin(i*17)),.08+burst*(1-burst)*(6+i%8),-3.57-(Math.floor(i/2)+t*5%1)*.43);
            if(burst) d.position.z -= (f+.2)*burst*3;
            d.position.applyAxisAngle(T.Object3D.DEFAULT_UP,yaw(v.aim));
            d.scale.setScalar(burst ? 1.4 : .8);
            d.updateMatrix();
            this.bulbs.setMatrixAt(i,d.matrix);
        }
        this.bulbs.instanceMatrix.needsUpdate = true;
        this.weather(t);
        this.renderer.render(this.scene,cam);
        if (phase !== this.phase) {
            this.phase = this.element.dataset.phase = phase;
            this.element.classList.remove('miss');
            label(this.get('h1'), demo ? 'Vändskivan' : v.score+' poäng');
            label(this.get('p'), demo ? 'Matcha lokets nummer med rätt stall. Tre missar avslutar skiftet.' :
                v.sent+' lok i stall  ·  '+v.bestRun+' i rad');
            label(this.get('button'), (demo?'Starta skiftet':'Spela igen')+'  ▶');
        }
        label(this.get('aside'),record);
        if(phase !== 'play') return;
        label(this.get('header b'),String(v.shift).padStart(2,'0'));
        label(this.get('header strong'),String(v.score).padStart(6,'0'));
        label(this.get('.lamps'),'●'.repeat(v.lamps)+'○'.repeat(3-v.lamps));
        this.element.classList.toggle('miss',v.flash>0);
        const badge = (selector:string,col:number)=>{
            const el = this.get(selector);
            label(el,String(col+1));
            el.style.background = COLOURS[col]!;
        };
        badge('footer div:first-child b',e.col);
        badge('footer div:last-child b',v.next);
        label(this.get('article strong'),outbound?v.result+(v.award?' +'+v.award:''):
            (v.express?'EXPRESS · ':'')+(v.queued?'Kör till ':'Stall ')+(v.order[v.aim]!+1));
        label(this.get('article small'),v.streak+' i rad  ·  Broms '+Math.ceil(100*v.brake)+'%');
        const bar = this.get('article i');
        bar.style.transform='scaleX('+clamp(v.remaining,0,1)+')';
        bar.style.background=v.remaining<.32?'#ff6045':'#ffd26e';
    }
    dispose() {
        this.bulbs.dispose();
        this.numbers.forEach(texture=>texture.dispose());
        this.flakes.dispose();
        this.steam.dispose();
        release(this.scene);
        this.scene.traverse(o=>{if(o instanceof T.Sprite)o.material.dispose();});
        this.sun.shadow.dispose();
        this.halo.dispose();
        this.renderer.dispose();
        this.element.remove();
    }
}
