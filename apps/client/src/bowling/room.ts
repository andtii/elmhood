// The town keeps the simulation, including pin transforms, even in this view.
// Here the foul line is z=0. As in the town's lane frame, +x is left.
import * as T from 'three';
import { BOWL_GUTTER, BOWL_HEAD, BOWL_HW, BOWL_OIL, BOWL_PIT, BOWL_R } from '@elmhood/protocol';
import { Parts, lit, material } from '../games/table/parts.ts';
import { print } from '../games/table/print.ts';
import { showRoom, timber } from '../games/table/room.ts';
import { Model } from '../world/model.ts';
import { foulZ, laneMarks, LANE_Y } from './model.ts';
import type { Built } from './Bowling.tsx';
import { bowl } from './store.ts';

function lake(n: number) {
    return print(2048, 512, g => {
        const sky = g.createLinearGradient(0, 0, 0, 512);
        ['#092638', '#166477', '#fe8060', '#ffd77d', '#de6645', '#16495c', '#072530'].forEach((c,i) => sky.addColorStop(i / 6, c));
        g.fillStyle = sky;
        g.fillRect(0, 0, 2048, 512);
        g.fillStyle = '#fff4bd';
        g.beginPath(); g.arc(1024, 225, 133, 0, Math.PI * 2); g.fill();
        for (let i = 0; i < 180; i++) {
            g.fillStyle = i % 4 ? '#ffb861' : '#fff6b8';
            g.fillRect(940 + 136 * Math.sin(i * 5), 290 + i, 28 + 80 * Math.cos(i), 2);
        }
        for (let j = 0; j < 3; j++) {
            g.fillStyle = ['#763e5266', '#124555', '#072637'][j]!;
            for (let x = 0; x < 2070; x += 6) {
                const d = Math.abs(x - 1024);
                if (d < 140 + j * 128) continue;
                const y = 326 + j * 67 - d * .1 + 27 * Math.cos(x * .012 + j);
                const h = (16 + j * 30) * (1.3 + Math.sin(x * 13));
                g.fillRect(x, y, 7, 8 + (d - 140 - j * 128) * .19);
                for (let k = 0; k < 3; k++) {
                    const r = h * (.09 + .04 * k), top = y - h + .25 * h * k;
                    g.beginPath(); g.moveTo(x, top); g.lineTo(x - r, top + h * .55); g.lineTo(x + r, top + h * .55); g.fill();
                }
            }
        }
        g.fillStyle = '#092638'; g.textAlign = 'center'; g.font = '900 118px Arial';
        g.fillText(String(n).padStart(2, '0'), 1024, 255);
        g.fillStyle = '#fff5ce'; g.font = 'bold 52px Arial';
        g.fillText('O A K V A L L E Y', 445, 418);
        g.fillText('Ä L M H U L T', 1603, 418);
    });
}

function maple() {
    return print(512, 2048, g => {
        const w = 512 / 39;
        for (let i = 0; i < 39; i++) {
            g.fillStyle = ['#e7a962','#efbd7c','#da9557','#f2bf75','#dfaa6d'][i % 5]!;
            g.fillRect(i*w,0,w+1,2048);
            for (let j=0;j<110;j++) {
                g.fillStyle = j % 3 ? '#75320518' : '#fff2ab49';
                g.fillRect(i*w + (j*7 % 13), (i*37+j*97)%2048, 1, 150);
            }
            g.fillStyle = '#60240256';
            g.fillRect(i*w,0,1,2048);
            for (let y=(i*173)%310;y<2048;y+=310) g.fillRect(i*w,y,w,1);
        }
        const oil = 2048 * (1 - BOWL_OIL / BOWL_PIT);
        g.fillStyle = '#ffefab28'; g.fillRect(0,oil,512,2048-oil);
        const sheen = g.createLinearGradient(0,0,512,0);
        for (const x of [0,.5,1]) sheen.addColorStop(x,'#81250424');
        for (const x of [.21,.78]) sheen.addColorStop(x,'#fffada66');
        g.fillStyle = sheen;
        g.fillRect(0,oil,512,2048-oil);
        for (const x of [30, 452]) {
            g.fillStyle = '#fff9cb55';
            for (let y=oil;y<2048;y+=240) g.fillRect(x,y,30,162);
        }
        laneMarks(g,512,2048);
    });
}

function hall(p: Parts, n: number) {
    const f = p.fixed, edge = BOWL_HW + BOWL_GUTTER;
    const floor = new T.MeshStandardMaterial({ map: maple(), roughness: .27, transparent: true, opacity: .78 });
    const panel = new T.MeshBasicMaterial({ map: lake(n) });
    const wood = timber('#9b552e'), strip = lit('#88ffed'), channel = material('#112d38', .5, .26);
    p.box(f, wood, 0, -2, -.041, 10, 4, .08);
    p.box(f, p.ink, 0, 0, 0, 10, .032, .003);
    p.box(f, p.ink, 0, 20, 1, 12, .2, 6);
    p.box(f, p.ink, 0, 10, 3.1, 12, 24, .12);
    for (let i=-2;i<=2;i++) {
        const x = i * 1.74;
        const lane = p.mesh(f, new T.PlaneGeometry(BOWL_HW*2,BOWL_PIT), floor,x,BOWL_PIT/2,0);
        lane.rotation.order = 'YXZ'; lane.rotation.set(-Math.PI/2, Math.PI, 0);
        p.box(f, channel, x, 9.5, -.48, 1.74, 20, .06);
        for (const s of [-1,1]) {
            const rail = x + s*(edge+.05);
            p.box(f, channel, x+s*(BOWL_HW+BOWL_GUTTER/2), 9, -.11, BOWL_GUTTER, 18, .06);
            p.box(f, wood, rail,9,.012,.102,18,.08,.011);
            p.box(f, p.brass, rail,9,.056,.067,18,.012);
            p.box(f, strip, rail,9,.064,.016,18,.008);
            p.box(f, p.ink,rail,19,.44,.12,2,.95);
            for (let k=0;k<6;k++) p.box(f, p.white,x+s*.43,k*3.3+1,3,.046,2.4,.05);
        }
        p.box(f, p.amber, x, 17.65,.83,1.74,.06,.044);
        p.box(f, p.white,x,18.3,.77,1.42,.09,.033);
    }
    const mural = p.mesh(f,new T.PlaneGeometry(8.7,2.175),panel,0,17.7,1.94);
    mural.rotation.y = Math.PI;
    const lattice = new Model();
    for (const side of [-1,1]) {
        p.box(f, channel,side*4.4,9,1.5,.1,24,4);
        for (let i=0;i<80;i++) {
            lattice.block(i%2 ? '#522434' : '#985430',[side*4.28,1.5,i*.28-2],[.12,3,.09]);
        }
        for (const y of [.35,2.6]) p.box(f,p.amber,side*4.2,9,y,.06,24,.035);
        p.flare(p.scene,'#ffb554',side*.78,17.5,.83,.68);
    }
    p.scene.add(lattice.mesh());
    p.batch();
}

export function room(gl: T.WebGLRenderer, town: T.Scene, b: Built) {
    const p = new Parts('#ffe286'), scene = p.scene;
    scene.background = new T.Color('#082332');
    scene.environmentIntensity = .48;
    scene.add(new T.HemisphereLight('#fff2e2','#f9ab6a',1.04));
    p.place(scene,new T.DirectionalLight('#fff1cd',.82),3,-4,6);
    p.place(scene,new T.PointLight('#ffc27d',3.4,4.2),-.4,1,1.45);
    p.place(scene,new T.PointLight('#4fffe5',6,6),.2,9,2.1);
    p.place(scene,new T.PointLight('#fff3cf',2,2),0,18.4,.72);
    hall(p,b.n);
    const camera = new T.PerspectiveCamera(36,1,.035,45);
    const restore = showRoom(gl,town,scene,camera,1);

    const f = foulZ(b.t.length);
    const frame = p.place(scene,new T.Group(),0,-f,-LANE_Y);
    const ball = b.ball.mesh, pins = b.pins.mesh;
    const moving = [pins,ball,b.lines.group,b.bumpers];
    frame.add(...moving);
    const resin = ball.material as T.MeshStandardMaterial;
    const swirl = print(512,256,g=>{
        g.fillStyle='#fafaff'; g.fillRect(0,0,512,256);
        for(let i=0;i<190;i++) {
            g.strokeStyle=i%4 ? '#09204618' : '#07123755';
            g.beginPath();
            for(let x=0;x<=512;x+=2) {
                const a=x*Math.PI/128;
                g.lineTo(x,i*2-60+32*Math.sin(a+i*.052)+15*Math.sin(3*a+i*.09));
            }
            g.stroke();
        }
    });
    resin.map=swirl; resin.needsUpdate=true;
    const holes = new T.Group();
    for (const [x,y] of [[-.022,.04],[.022,.04],[0,-.013]] as const) {
        const z = -Math.sqrt(BOWL_R**2 - x*x - y*y);
        const hole = p.drum(holes,p.ink,x,z,y,.012,.003);
        hole.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),hole.position.clone().normalize());
    }
    ball.add(holes);
    const mirror = p.place(scene,new T.Group(),0,-f,LANE_Y);
    mirror.scale.y=-1;
    const echo = pins.clone(), reflection = new T.Mesh(ball.geometry,resin);
    mirror.add(echo,reflection);
    const shade = p.mesh(scene,new T.PlaneGeometry(.51,.55),new T.MeshBasicMaterial({map:p.glow,color:0,transparent:true,opacity:.96,depthWrite:false}),0,0,.002);
    shade.rotation.x=-Math.PI/2;
    shade.renderOrder=1;
    const flash = p.flare(scene,'#ffe99a',0,17.4,.8,2,0);
    return {
        update(now: number, reduced: boolean) {
            echo.count=pins.count;
            echo.instanceMatrix.array.set(pins.instanceMatrix.array);
            echo.instanceMatrix.needsUpdate=true;
            const r=b.run;
            if (bowl.aiming && !reduced) {
                const pull=bowl.power;
                ball.position.z-=pull*.33;
                ball.position.y+=pull*pull*.1;
                ball.rotation.x=-pull*.8;
            }
            if (r) ball.rotation.z=r.ball.x*2 + r.ball.y * (r.ball.vx * .08);
            else ball.rotation.z=0;
            reflection.visible=shade.visible=ball.visible;
            reflection.position.copy(ball.position); reflection.quaternion.copy(ball.quaternion);
            shade.position.set(ball.position.x,.002,ball.position.z-f);
            const aspect=innerWidth/innerHeight;
            camera.aspect=aspect;
            camera.fov=aspect<1 ? 49 : 34;
            camera.updateProjectionMatrix();
            const travel=reduced ? 0 : r ? Math.max(0,r.ball.y) : now<b.holdUntil ? BOWL_PIT : 0;
            const progress=T.MathUtils.smoothstep(travel,0, BOWL_HEAD);
            // Keep even the outermost board inside a narrow portrait screen.
            const distance = aspect < 1 ? Math.max(1.85, .5 + 1.34 / aspect) : 1.85;
            const z=Math.min(travel-distance,BOWL_HEAD-(aspect<1 ? 3.55 : 2.45));
            camera.position.set(0,.65*distance/1.85+.16*progress,z);
            camera.lookAt(0,.16,z+3.45*distance/1.85);
            flash.material.opacity=reduced || !r ? 0 : Math.max(0,1-Math.abs(r.ball.y-BOWL_HEAD)*2)*Math.min(.6,r.hits.length*.1);
        },
        dispose() {
            restore();
            ball.remove(holes);
            scene.add(holes);
            b.group.add(...moving);
            mirror.clear(); echo.dispose();
            resin.map=null; resin.needsUpdate=true; swirl.dispose();
            p.dispose();
        },
    };
}
