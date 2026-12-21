import * as T from 'three';
import { arcadeRenderer, fitRenderer } from '../three.ts';
import { makeGlow } from '../../games/glow.ts';
import { rng } from '../games/kit.ts';
import { STAGE, type Cue, type Ralsrusch } from '../games/ralsrusch.ts';
import { models, trackX } from './models.ts';

function sky(aspect: number) {
    const canvas = document.createElement('canvas');
    canvas.height = 768;
    canvas.width = Math.round(canvas.height * aspect);
    const g = canvas.getContext('2d')!, w = canvas.width;
    const gradient = g.createLinearGradient(0,0,0,330);
    gradient.addColorStop(0,'#42799e');
    gradient.addColorStop(.52,'#ffa17b');
    gradient.addColorStop(1,'#ffe0a2');
    g.fillStyle = gradient;
    g.fillRect(0,0,w,768);
    const sun = w*.64;
    const glow = g.createRadialGradient(sun,157,48,sun,157,182);
    glow.addColorStop(0,'#ffec92'); glow.addColorStop(1,'#ffaf6600');
    g.fillStyle = glow;
    g.fillRect(0,0,w,330);
    g.fillStyle = '#fffed1';
    g.beginPath(); g.arc(sun,157,52,0,Math.PI*2); g.fill();
    const r = rng(35);
    for (let i=0;i<32;i++) {
        const x = r()*w, y = 35+r()*153;
        g.fillStyle = '#ffdfba72';
        g.beginPath(); g.ellipse(x,y,20+r()*93,1+r()*4,0,0,Math.PI*2); g.fill();
    }
    ['#db8679','#ac6373','#775977','#424969'].forEach((colour,i) => {
        g.fillStyle = colour;
        g.beginPath(); g.moveTo(0,768);
        for (let x=0;x<w+24;x+=24) {
            g.lineTo(x,194+25*i+16*Math.sin(x*.021+i*7)+12*Math.sin(x*.008+i*2)+r()*12);
        }
        g.lineTo(w,768); g.fill();
    });
    const water = g.createLinearGradient(0,302,0,630);
    water.addColorStop(0,'#ffc399'); water.addColorStop(.35,'#6684a0'); water.addColorStop(1,'#144659');
    g.fillStyle = water; g.fillRect(0,302,w,466);
    for (let i=0;i<630;i++) {
        const x = r()*w, y = 302+r()**2*466;
        g.fillStyle = Math.abs(x-sun)<r()*100 ? '#ffeda799' : '#effaff42';
        g.fillRect(x,y,r()*68,.7+(y-302)*.009);
    }
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    return map;
}

export function world(canvas: HTMLCanvasElement) {
    const renderer = arcadeRenderer(canvas);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(57,1,.1,135);
    scene.fog = new T.Fog('#ffbb97',22,94);
    scene.add(new T.HemisphereLight('#fff1dd','#b7a4da',1.85));
    const key = new T.DirectionalLight('#ffe3af',2.2);
    key.position.set(6,7,-4);
    scene.add(key);

    // Bend every vertex in world space so track seams, scenery and trains stay aligned.
    const curve = { value: 0 };
    const surface = new T.MeshLambertMaterial({ vertexColors: true });
    surface.onBeforeCompile = shader => {
        // Keep the distance fog without the town's lamp and weather shader patches.
        shader.fragmentShader = shader.fragmentShader.replace('#include <fog_pars_fragment>',
            '#include <fog_pars_fragment>\n#undef WORLD_SHADING\n');
        shader.uniforms.bend = curve;
        shader.vertexShader = 'uniform float bend;\n' + shader.vertexShader.replace('#include <project_vertex>', `
            vec4 pos = modelMatrix * vec4(transformed, 1.);
            pos.x += bend * pos.z * pos.z;
            vec4 mvPosition = viewMatrix * pos;
            gl_Position = projectionMatrix * mvPosition;`);
    };
    const geo = models();
    const mesh = (g: T.BufferGeometry) => {
        const obj = new T.Mesh(g,surface);
        obj.frustumCulled = false;
        scene.add(obj);
        return obj;
    };
    const car = mesh(geo.car);
    const segments = Array.from({length:11}, () => ({ track: mesh(geo.track), side: mesh(geo.bridge) }));
    const objects = Array.from({length:20}, () => mesh(geo.train));
    const lights = Array.from({length: 9}, () => {
        const light = makeGlow(2.2);
        scene.add(light.group);
        return light;
    });
    const shadow = new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({ color: '#131428', transparent:true, opacity:.56 }));
    shadow.rotation.x = -Math.PI/2;
    scene.add(shadow);
    const sparks = new T.InstancedMesh(new T.BoxGeometry(.06,.06,.24),new T.MeshBasicMaterial(),80);
    sparks.frustumCulled = false;
    scene.add(sparks);
    const dummy = new T.Object3D(), colour = new T.Color();
    const random = rng(26);
    const particles = Array.from({ length: sparks.count }, () => ({
        p: new T.Vector3(), v: new T.Vector3(), life: 0, c: '', size: 1,
    }));
    let head = 0, shake = 0;
    function burst(count: number, c: string, jet = false) {
        for (let i=0;i<count;i++) {
            const p = particles[head++ % particles.length]!;
            p.life = jet ? .21 : .52;
            p.p.copy(car.position);
            p.p.x += (i%2 ? 1 : -1)*.65;
            p.p.y += jet ? 1.23 : .64;
            p.p.z += 1;
            const spread = jet ? .8 : 10;
            p.v.set((random()-.5)*spread,(random()-.3)*spread,3+random()*11);
            p.c = c;
            p.size = jet ? 1.2 : 2;
        }
    }
    function effect(cue: Cue) {
        if (cue === 'hit') { shake = .34; burst(42,'#ff5036'); }
        if (cue === 'heart') burst(32,'#ff4979');
        if (cue === 'lamp' || cue === 'smash') burst(26,'#ffea70');
        if (cue === 'land' || cue === 'clear') burst(12,'#fffada');
    }
    let demoDistance = 0, width = 0, height = 0, background: T.CanvasTexture | undefined;
    function draw(game: Ralsrusch, dt: number, ready: boolean) {
        const size = fitRenderer(renderer, canvas);
        if (!size) return;
        const { w, h } = size;
        if (w !== width || h !== height) {
            width = w; height = h;
            camera.aspect = w/h;
            background?.dispose();
            scene.background = background = sky(w/h);
        }
        const { jump, x, lane, turbo } = game;
        if (ready) demoDistance += dt*17;
        const dist = ready ? demoDistance : game.dist;
        curve.value = .0038*Math.sin(dist/67);
        const first = Math.floor(dist/12)-1;
        segments.forEach(({track,side}, i) => {
            const index = first+i;
            side.position.z = track.position.z = dist-index*12;
            const section = Math.floor(index*12/STAGE);
            side.geometry = section%2 ? geo.woods[Math.abs(index)%3]! : geo.bridge;
            side.visible = section%2 !== 0 || index%3 === 2 || index%3 === 1;
        });
        let used = 0, lit = 0;
        for (const th of game.things) {
            if (ready) break;
            if (th.z + th.len < -1 || th.z < -2.7 && Math.abs(th.lane-x)<.7) continue;
            const o = objects[used++]!;
            o.visible = true;
            o.geometry = geo[th.k];
            o.position.set(trackX(th.lane),0,-th.z);
            o.rotation.set(0,0,0);
            if (th.k === 'heart') {
                o.position.y = 3.04 + .15*Math.sin(dist*.19);
            } else if (th.k === 'lamp') {
                o.position.y = 1.36 + .15*Math.sin(dist*.19+th.z*.05);
                o.rotation.y = Math.sin(dist*.22)*.69;
                const glow = lights[lit++]!;
                glow.group.visible = true;
                glow.group.position.set(o.position.x + curve.value*th.z*th.z,.035,-th.z);
                glow.update(dt);
            }
        }
        for (let i=lit;i<lights.length;i++) lights[i]!.group.visible = false;
        for (let i=used;i<objects.length;i++) objects[i]!.visible = false;
        const cx = trackX(x);
        car.position.set(cx,jump+.035+.018*Math.sin(dist*2),0);
        car.rotation.set(game.vy*.022,(x-lane)*.27,(x-lane)*.29);
        car.visible = ready || game.over || !game.invulnerable || Math.floor(game.invulnerable*12)%3 !== 1;
        shadow.position.set(cx,.035,0);
        shadow.scale.setScalar(1.47-.22*jump);
        if (turbo) burst(4,'#80fffa',true);
        let n = 0;
        for (const p of particles) {
            if ((p.life -= dt) <= 0) continue;
            p.p.addScaledVector(p.v,dt);
            p.v.y -= 13*dt;
            dummy.position.copy(p.p);
            dummy.scale.setScalar(p.size*Math.min(1,p.life*8));
            dummy.rotation.set(0,p.v.x*.13,p.life*6);
            dummy.updateMatrix();
            sparks.setMatrixAt(n,dummy.matrix);
            sparks.setColorAt(n++,colour.set(p.c));
        }
        sparks.count = n;
        sparks.instanceMatrix.needsUpdate = true;
        if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true;
        shake = Math.max(0,shake-dt);
        const narrow = Math.max(0,1-camera.aspect);
        camera.fov += ((turbo ? 68 : 57) + narrow*22 - camera.fov)*Math.min(1,dt*6);
        camera.updateProjectionMatrix();
        const showcase = ready && camera.aspect > 1.14;
        camera.position.set(showcase ? cx-3.1 : cx*(.39 + narrow*.56)+shake*Math.sin(shake*76),
            (showcase ? 2.45 : 4.12)+jump*.19+shake*.45,showcase ? 4.4 : 7.3+narrow*3.4);
        camera.lookAt(showcase ? cx-1.08 : cx*(.26+narrow*.6),showcase ? 1.16 : 1.35,-(showcase ? 1.9 : 6));
        camera.rotateZ((lane-x)*-.027);
        renderer.render(scene,camera);
    }
    return {
        effect, draw,
        dispose() {
            for (const g of Object.values(geo).flat()) g.dispose();
            for (const obj of [shadow,sparks]) { obj.geometry.dispose(); obj.material.dispose(); }
            lights.forEach(light => light.dispose());
            sparks.dispose(); surface.dispose(); background?.dispose(); renderer.dispose();
        },
    };
}
