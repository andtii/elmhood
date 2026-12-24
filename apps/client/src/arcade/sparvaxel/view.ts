import { orPad } from '../words.ts';
import {
    BoxGeometry, Color, DirectionalLight, DodecahedronGeometry, Group, HemisphereLight,
    InstancedMesh, Mesh, MeshStandardMaterial, Object3D, OrthographicCamera,
    Scene, Vector3, type WebGLRenderer,
} from 'three';
import { synth } from '../../ambience/synth.ts';
import { wrapAngle } from '../../../../../packages/protocol/src/angle.ts';
import { clamp } from '../games/kit.ts';
import { DIRS, JUMP, NX, NY, type Sparvaxel } from '../games/sparvaxel.ts';
import { LIVERY } from '../games/sparvaxelPreview.ts';
import type { CabinetControls } from '../games/cabinets.ts';
import { board, islands, locomotive, ticket, viaduct } from './models.ts';
import './view.css';

import { arcadeRenderer, fitRenderer } from '../three.ts';
import { TOUCH } from '../../device.ts';

/** What turns and what jumps: the keys, or the buttons on the screen. */
const turn = () => orPad(TOUCH ? '↶ ↷' : '← →', (k) => k.go), leap = () => orPad(TOUCH ? 'Hoppa' : 'Mellanslag', (k) => k.a);

type Phase = 'ready' | 'play' | 'over';
const { tone, hiss } = synth({tone:.003, hiss:.002});
const dummy = new Object3D();
const cx = (x:number) => x - NX/2 + .5;
const cz = (y:number) => y - NY/2 + .5;

function instances(n:number) {
    const m = new InstancedMesh(new BoxGeometry(),new MeshStandardMaterial(),n);
    m.frustumCulled = false;
    m.count = 0;
    return m;
}
function block(m:InstancedMesh,x:number,y:number,z:number,w:number,h:number,d:number,c:string) {
    dummy.position.set(x,y,z); dummy.scale.set(w,h,d);
    dummy.updateMatrix();
    m.setMatrixAt(m.count,dummy.matrix);
    m.setColorAt(m.count++,new Color(c));
}
function upload(m:InstancedMesh) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
}

export class RailView {
    readonly element = document.createElement('div');
    private renderer: WebGLRenderer;
    private scene = new Scene();
    private camera = new OrthographicCamera(-1,1,1,-1,.1,180);
    private sun = new DirectionalLight('#fff0cc',2.45);
    private title = new Group();
    private arena = new Group();
    private hero = locomotive(LIVERY[0]!);
    private trains = LIVERY.map(locomotive);
    private aim = instances(24);
    private tracks = instances(NX*NY*3);
    private lastGrid = new Uint8Array(NX*NY);
    private tickets = Array.from({length:5},ticket);
    private steam = new InstancedMesh(new DodecahedronGeometry(1),new MeshStandardMaterial({color:'#fff6df',flatShading:true}),44);
    private sparks = instances(100);
    private bursts: {x:number; z:number; time:number; colour:string}[] = [];
    private previous: Phase = 'ready';
    private last = 0;
    private round = 0;
    private started = 0;
    private crashed = 0;
    private lastCharges = 1;
    private lastDirection = 3;
    private lastBeat = -1;
    private pickup = -1;
    private marker = document.createElement('div');
    private notice = document.createElement('div');
    private scores = document.createElement('div');
    private result = document.createElement('section');
    private lobby = document.createElement('section');
    private status = document.createElement('div');
    private hands = document.createElement('div');

    constructor(canvas:HTMLCanvasElement,private controls: CabinetControls) {
        this.renderer = arcadeRenderer(canvas);
        this.sun.position.set(-18,34,14);
        this.sun.castShadow = true;
        this.sun.shadow.mapSize.set(1536,1536);
        this.sun.shadow.bias = -.00024;
        this.sun.shadow.normalBias = .018;
        const water = new Mesh(new BoxGeometry(200,.2,200),new MeshStandardMaterial({color:'#23b4bb'}));
        water.position.y = -4.1; water.receiveShadow = true;
        this.scene.add(this.sun,new HemisphereLight('#fffaff','#ffc9b4',1.72),water,this.title,this.arena,this.steam);
        this.title.add(viaduct(),islands(true),this.hero.group);
        this.arena.add(islands(false),board(),this.aim,this.tracks,...this.tickets,...this.trains.map(m=>m.group),this.sparks);
        this.steam.frustumCulled = false;

        this.element.className = 'rail-view';
        this.lobby.className = 'rail-lobby';
        this.lobby.innerHTML = `<small>ÄLMHULT &nbsp; / &nbsp; LOKSTALLARNA</small>
            <h1>Spår<span>växel</span></h1>
            <b>Fyra lok. Ett sista spår.</b>
            <p>Stäng in dina rivaler och undvik alla spår, även dina egna. Sist kvar vinner!</p>
            <p><strong>${turn()}</strong> Sväng från lokets håll<br><strong>${leap()}</strong> ${TOUCH ? 'Flyger' : 'Hoppa'} över tre rutor<br><strong>Guldbiljett</strong> +1 hopp och 20 poäng</p>
            <button>Kör igång <span>➜</span></button><footer></footer>`;
        this.result.className = 'rail-result';
        this.result.innerHTML = '<small></small><h2>Ur spår!</h2><b></b><p></p><button>Kör igen ➜</button>';
        for(const panel of [this.lobby,this.result]) panel.querySelector('button')!.addEventListener('click', e => {
            (e.currentTarget as HTMLElement).blur(); controls.tap('a');
        });
        this.scores.className = 'rail-scores';
        this.status.className = 'rail-status';
        this.marker.className = 'rail-marker';
        this.notice.className = 'rail-notice';
        this.hands.className = 'rail-hands';
        for(const [key,label] of [['left','↶'],['a','Hoppa'],['right','↷']] as const) {
            const b=document.createElement('button'); b.textContent=label;
            b.addEventListener('pointerdown', e => { e.preventDefault(); controls.tap(key); });
            this.hands.append(b);
        }
        this.element.append(canvas,this.lobby,this.scores,this.marker,this.notice,this.hands,this.result,this.status);
    }

    private frameCamera(ready:boolean,t:number) {
        const size = fitRenderer(this.renderer, this.element);
        if (!size) return;
        const { w, h } = size;
        const ratio=w/h, tall=ratio<.87;
        const height=ready ? (tall ? 4.65/ratio : Math.max(4.35,7/ratio)) : Math.max(37,47/ratio);
        const cam=this.camera;
        cam.left=-height*ratio/2; cam.right=-cam.left; cam.top=height/2; cam.bottom=-cam.top;
        cam.updateProjectionMatrix();
        const focus=new Vector3();
        if(ready) {
            cam.position.set(6+.55*Math.sin(t*.37),4.4,8);
            focus.y=.73;
        } else {
            cam.position.set(0,57,32);
        }
        cam.lookAt(focus);
        if(ready) {
            cam.translateX(tall?0:-height*ratio*.18);
            cam.translateY(tall?-height*.225:0);
        }
        const r=ready?8:31;
        Object.assign(this.sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r,far:100});
        this.sun.shadow.camera.updateProjectionMatrix();
        cam.updateMatrixWorld();
    }

    private rails(g:Sparvaxel) {
        const m=this.tracks;
        if(!g.grid.some((v,i)=>v!==this.lastGrid[i])) return;
        this.lastGrid.set(g.grid);
        m.count=0;
        g.grid.forEach((v,k)=>{
            if(!v || v>8) return;
            const x=cx(k%NX),z=cz(Math.floor(k/NX)),vertical=v>4;
            block(m,x,.052,z,.98,.1,.98,LIVERY[(v-1)%4]!);
            for(const s of [-.235,.235]) block(m,x+(vertical?s:0),.122,z+(vertical?0:s),vertical?.084:1,.05,vertical?1:.084,'#fff0bf');
        });
        upload(m);
    }

    // Mark the exact landing cell and warn when the next few steps are blocked.
    private guide(g: Sparvaxel, seat: number) {
        const q = g.riders[seat]!;
        if (!q.alive) return;
        const [dx,dz] = DIRS[q.d]!;
        const landing = q.air || JUMP;
        for (let j = 1; j <= landing; j++) {
            const x = q.x+dx*j, z = q.y+dz*j;
            const outside = x<0 || x>=NX || z<0 || z>=NY;
            const blocked = outside || g.grid[x+z*NX];
            if (j === landing && (q.air || q.charges) && !outside) {
                const c = blocked ? '#ff3611' : '#faffab';
                for (const sign of [-.4,.4]) {
                    block(this.aim,cx(x)+sign,.19,cz(z),.1,.06,.9,c);
                    block(this.aim,cx(x),.19,cz(z)+sign,.9,.06,.1,c);
                }
            } else if (blocked && !q.air) {
                block(this.aim,cx(x),.22,cz(z),.57,.14,.57,'#ff371a');
                if (outside) break;
            } else if (j>1) block(this.aim,cx(x),.19,cz(z),.14,.06,.14,'#fff6b8');
        }
    }

    private puff(x:number,y:number,z:number,r:number) {
        dummy.position.set(x,y,z); dummy.scale.setScalar(r); dummy.updateMatrix();
        this.steam.setMatrixAt(this.steam.count++,dummy.matrix);
    }

    private particles(t:number) {
        this.bursts=this.bursts.filter(b=>t-b.time<.72);
        this.sparks.count=0;
        for(const b of this.bursts) {
            const age=t-b.time;
            for(let j=0;j<20;j++) {
                const r=age*(2+j%6), size=.27*(1-age/.72);
                block(this.sparks,b.x+r*Math.cos(j*2.4),.22+age*(6+j%4-10*age),b.z+r*Math.sin(j*2.4),size,size,size,j%3?b.colour:'#fff09c');
            }
        }
        upload(this.sparks);
    }

    draw(g:Sparvaxel,t:number,phase:Phase,record:string,remainder:number) {
        const { link, seats } = this.controls;
        const paired = seats === 'local';
        const ready=phase==='ready', over=phase==='over', me=g.riders[g.view]!;
        const dt=t-this.last;
        this.last=t;
        this.frameCamera(ready,t);
        this.title.visible=ready; this.arena.visible=!ready;
        this.lobby.hidden=!ready;
        this.scores.hidden=this.hands.hidden=this.marker.hidden=this.notice.hidden=ready || over;
        this.result.hidden=!over;
        this.steam.count=0;
        if(ready) {
            this.hero.roll(t*3);
            this.hero.group.position.y=.008*Math.sin(t*9);
            for(let i=0;i<11;i++) {
                const f=(t*.49+i/11)%1;
                this.puff(.65-2.8*f*f,1.67+f*1.72,.1*Math.sin(f*12),(.08+f*.42)*Math.min(1,(1-f)*6));
            }
            this.lobby.querySelector('footer')!.textContent=record;
            this.status.textContent=paired ? 'Röd   ← → + mellanslag      /      Blå   A D + W' : link?.refused?'Solo · mot datorn':(link?.order.length || 1)+' / 4 förare'+orPad(TOUCH ? '' : '   •   Mellanslag för start', (k) => `   •   ${k.a} för start`);
        } else {
            const reset=this.previous==='ready' || (this.previous==='over' && !over) || this.round!==g.round;
            if(reset) {
                this.started=t; this.round=g.round; this.lastCharges=me.charges; this.lastDirection=me.d;
                this.bursts=[]; this.lastBeat=-1; this.pickup=-1;
                if(g.winner>=0) [523,659,784,1047].forEach((hz,i)=>tone(hz,.29,.085,'triangle',i*.09));
            }
            if(over && this.previous!=='over') this.crashed=t;
            this.rails(g);
            this.aim.count = 0;
            if (!over) {
                this.guide(g,g.view);
                if (paired) this.guide(g,1);
            }
            upload(this.aim);
            this.tickets.forEach((m,i)=>{
                const k=g.tickets[i]; m.visible=k!==undefined;
                if(k===undefined) return;
                m.position.set(cx(k%NX),.48+.14*Math.sin(t*4+i),cz(Math.floor(k/NX)));
                m.rotation.set(.28,-.35+.3*Math.sin(t*3+i),.16);
            });
            this.trains.forEach(({group:m,roll},i)=>{
                const q=g.riders[i]!, [dx,dz]=DIRS[q.d]!;
                if(!reset && m.visible && !q.alive) {
                    this.bursts.push({x:cx(q.x),z:cz(q.y),time:t,colour:LIVERY[i]!});
                    hiss(.34,i===g.view ? .34 : .11,650); tone(146,.45,.13,'triangle',0,.22);
                }
                m.visible=q.alive;
                if(!q.alive) return;
                const f=clamp((g.acc+remainder)/g.period,0,1);
                const lift=q.air ? 2.45*Math.sin(Math.PI*(JUMP-q.air+f)/JUMP) : 0;
                const along = g.pause || over ? 0 : f-.46;
                const pos=new Vector3(cx(q.x)+dx*along,.16+lift,cz(q.y)+dz*along);
                m.position.lerp(pos,reset || g.pause ? 1 : Math.min(1,dt/g.period*7));
                m.rotation.y+=wrapAngle(-q.d*Math.PI/2-m.rotation.y)*(reset?1:Math.min(1,dt*22));
                m.rotation.z=q.air?(q.air-2)*.22:0;
                m.scale.setScalar(i===g.view || (paired && i===1) ? .96 : .81);
                if(!g.pause && !over) roll(t*3/g.period);
                for(let j=0;j<5;j++) {
                    const a=(t*1.7+j/5)%1;
                    this.puff(m.position.x+dx*(.55-a*1.55),m.position.y+1.5+a*.82,m.position.z+dz*(.55-a*1.55),.15*(1-a));
                }
                if(i===g.view && !over) {
                    const p=m.position.clone(); p.y+=2.1; p.project(this.camera);
                    this.marker.style.left=(p.x+1)*50+'%'; this.marker.style.top=(1-p.y)*50+'%';
                    this.marker.textContent=g.pause?(paired?'P1 ▼':'DU ▼'):'▼';
                }
            });
            this.particles(t);
            const beat=Math.ceil(g.pause);
            if(beat!==this.lastBeat && !over) {
                tone(beat?440:880,.22,.11); this.lastBeat=beat;
                if(!beat) { tone(1175,.42,.055); hiss(.26,.12,2500); }
            }
            if(this.lastCharges!==me.charges) {
                const up=this.lastCharges<me.charges;
                tone(up?784:270,.24,.1,'sine',0,up?1.5:3);
                if(up) { this.pickup=t; tone(1318,.3,.085,'sine',.14); }
                else hiss(.25,.13,1800);
                this.lastCharges=me.charges;
            }
            if(this.lastDirection!==me.d) { tone(280,.07,.07,'triangle',0,.5); this.lastDirection=me.d; }
            this.marker.hidden=over || !me.alive;
            this.hands.hidden=over || !me.alive;
            const won = g.winner===g.view && !paired ? 'Du vann!' : ['Röd','Blå','Gul','Lila'][g.winner]+' vann!';
            this.notice.textContent=g.pause ? (g.winner>=0 && t-this.started<.95?won+' +150':'Omgång '+g.round+'   •   '+beat)
                : !me.alive && !paired?'Ur spår! Du tittar på':t-this.started<2.4?'Kör!':'';
            if (t-this.pickup<.65 && !over && me.alive) this.marker.textContent='+20  ★';
            const label=g.riders.map((q,i)=>'<span style="--ink:'+LIVERY[i]+'">'+(i===g.view?(paired?'P1':'DU'):g.humans[i]?'P'+(i+1):'LOK '+(i+1))+' &nbsp;'+(q.alive?Number(g.scoreOf(i)):'×')+'</span>').join('');
            if(this.scores.dataset.value!==label) { this.scores.innerHTML=label; this.scores.dataset.value=label; }
            this.status.textContent=over?'':paired?`Röd   ← →   Mellanslag   ×${me.charges}     /     Blå   A D   W   ×${g.riders[1]!.charges}`:`Omgång ${g.round}   •   ${me.charges} hopp${orPad(TOUCH ? '' : '   •   ← → sväng   /   Mellanslag hoppa', (k) => `   •   ${k.go} svänger   /   ${k.a} hoppar`)}`;
            if(over) {
                this.result.hidden=t-this.crashed<.8;
                this.result.querySelector('small')!.textContent='OMGÅNG '+g.round;
                this.result.querySelector('b')!.textContent=paired ? `Röd ${g.scoreOf(0)}   •   Blå ${g.scoreOf(1)}` : g.scoreOf(g.view)+' poäng';
                this.result.querySelector('p')!.textContent=record || orPad(TOUCH ? '' : 'Mellanslag för revansch', (k) => `${k.a} för revansch`);
            }
        }
        this.previous=phase;
        this.steam.instanceMatrix.needsUpdate=true;
        this.renderer.render(this.scene,this.camera);
    }

    dispose() {
        this.scene.traverse(m=>{
            if(m instanceof Mesh) { m.geometry.dispose(); m.material.dispose(); }
            if(m instanceof InstancedMesh) m.dispose();
        });
        this.sun.shadow.dispose();
        this.renderer.dispose();
        this.renderer.forceContextLoss();
        this.element.remove();
    }
}
