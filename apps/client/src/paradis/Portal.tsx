// The portal to Paradisfjället (portal.ts): a ring of frosted stone on two pillars, a swirl of icy
// light inside it, a glow round it at night, and a sign before it. Drawn within 450 m; what is behind
// it (the big hill) is never here: it is fjallet/, opened by walking in.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import {
    AdditiveBlending, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, ShaderMaterial,
    TorusGeometry, type BufferGeometry,
} from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { heightAt } from '../world/terrain.ts';
import { dropPostSign, postSign } from '../world/postSign.ts';
import { addLamps, removeLamps } from '../sky/lamps.ts';
import { me, teleport } from '../state.ts';
import { fjall, fjallPress } from '../fjallet/state.ts';
import { startMusic } from '../berget/music.ts';
import { takeMusic } from '../radio/ownMusic.ts';
import { flyg } from '../flyg/state.ts';
import { BACK, PORTAL } from './portal.ts';

const NEAR = 450, DROP = 520;
/** `?fjallet=ny`: the portal leads to the new mountain (berget/), until it takes the old one's place. */
const NEW = new URLSearchParams(location.search).get('fjallet') === 'ny';

function swirl(): ShaderMaterial {
    return new ShaderMaterial({
        transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
        uniforms: { t: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `
            uniform float t; varying vec2 vUv;
            void main(){
                vec2 p = vUv * 2.0 - 1.0; float r = length(p), a = atan(p.y, p.x);
                float arms = sin(a * 3.0 - r * 9.0 + t * 2.4) * 0.5 + 0.5;
                float fine = sin(a * 7.0 + r * 18.0 - t * 3.1) * 0.5 + 0.5;
                vec3 ice = vec3(0.45, 0.9, 1.0), violet = vec3(0.6, 0.4, 1.0), white = vec3(1.0);
                vec3 c = mix(violet, ice, arms) + white * pow(1.0 - r, 3.0) * 0.9 + white * fine * 0.12;
                float edge = smoothstep(1.0, 0.82, r);
                gl_FragColor = vec4(c * (0.55 + 0.45 * arms), edge * (0.55 + 0.35 * arms));
            }`,
    });
}

export const Portal = component((ctx) => {
    const root = new Group();
    root.name = 'portal';
    const stone = new MeshStandardMaterial({ color: '#8f9bb0', roughness: 0.85, flatShading: true });
    const rune = new MeshStandardMaterial({ color: '#7fe9ff', emissive: new Color('#3fd6ff'), emissiveIntensity: 1.4, roughness: 0.4 });
    const disc = swirl();
    let made: { geos: BufferGeometry[]; sign: Group } | null = null, lookIn = 0, t = 0;

    const make = (g: number) => {
        const geos: BufferGeometry[] = [];
        const add = (geo: BufferGeometry, m: MeshStandardMaterial | ShaderMaterial, x: number, y: number, z: number, rx = 0) => {
            geos.push(geo);
            const mesh = new Mesh(geo, m); mesh.position.set(x, y, z); mesh.rotation.x = rx; mesh.castShadow = m !== disc; ring.add(mesh); return mesh;
        };
        // the ring stands in the portal's frame: its face along local z
        const ring = new Group();
        ring.position.set(PORTAL.x, g, PORTAL.z);
        ring.rotation.y = PORTAL.yaw;
        const R = PORTAL.r, cy = R + 0.4;
        add(new TorusGeometry(R + 0.2, 0.32, 6, 18), stone, 0, cy, 0);
        add(new TorusGeometry(R + 0.2, 0.06, 6, 36), rune, 0, cy, 0.3);
        add(new TorusGeometry(R + 0.2, 0.06, 6, 36), rune, 0, cy, -0.3);
        for (const s of [-1, 1]) {
            add(new CylinderGeometry(0.42, 0.55, cy, 6), stone, s * (R + 0.35), cy / 2 - 0.3, 0);
            add(new CylinderGeometry(0.7, 0.8, 0.5, 6), stone, s * (R + 0.35), 0.0, 0);
        }
        const d = add(new CircleGeometry(R, 48), disc, 0, cy, 0);
        d.renderOrder = 2;
        root.add(ring);
        // the sign before it, to its right
        const sign = postSign({ w: 1.7, y: 1.7, at: 0.7, top: 2.1 }, stone, (c) => {
            const gr = c.createLinearGradient(0, 0, 512, 0); gr.addColorStop(0, '#ff3c8a'); gr.addColorStop(1, '#19c3ff');
            c.fillStyle = '#0f1638'; c.fillRect(0, 0, 512, 256);
            c.fillStyle = gr; c.fillRect(0, 0, 512, 80);
            c.fillStyle = '#ffffff'; c.textAlign = 'center';
            c.font = 'italic 900 40px system-ui, sans-serif'; c.fillText('PARADISFJÄLLET', 256, 55, 420);
            c.font = '800 34px system-ui, sans-serif'; c.fillText('Snowboard och skidor', 256, 145, 420);
            c.fillStyle = '#9fe9ff'; c.font = '600 32px system-ui, sans-serif'; c.fillText('Gå in i portalen', 256, 208, 420);
        });
        const sx = PORTAL.x + 3.2 * -Math.sin(PORTAL.yaw) + 3.4 * Math.cos(PORTAL.yaw), sz = PORTAL.z + 3.2 * -Math.cos(PORTAL.yaw) - 3.4 * Math.sin(PORTAL.yaw);
        sign.position.set(sx, heightAt(sx, sz) ?? g, sz);
        sign.rotation.y = PORTAL.yaw + Math.PI; // its face towards whoever comes from the top
        root.add(sign);
        addLamps('paradis-portal', [{ x: PORTAL.x, y: g + cy, z: PORTAL.z, r: 14, k: 0.9 }]);
        return { geos, sign };
    };
    const drop = () => {
        if (!made) return;
        for (const g of made.geos) g.dispose();
        dropPostSign(made.sign);
        removeLamps('paradis-portal');
        root.clear();
        made = null;
    };

    // going through: the game is loaded then (its own chunk), the town isn't drawn while it is open,
    // and on leaving one stands before the portal again
    const three = useThree();
    let game: { close(): void } | null = null, loading = false;
    /** The town's picture isn't drawn at all until the returned function is called: the mountain needs the graphics card. */
    const rest = () => {
        const gl = three.gl!, render = gl.render;
        const still: typeof render = (scene, camera) => { if (scene !== three.scene) render.call(gl, scene, camera); };
        gl.render = still;
        return () => { if (gl.render === still) gl.render = render; };
    };
    const through = () => {
        if (fjall.open || loading) return;
        fjall.open = true; fjall.prompt = false; loading = true;
        const back = () => { game = null; fjall.open = false; teleport(BACK.x, BACK.z, BACK.yaw, 'spot'); };
        if (NEW) {
            // the music at once, on the press itself; the mountain when it is here
            const give = takeMusic(), music = startMusic(), wake = rest();
            void import('../berget/game.ts').then((m) => {
                loading = false;
                if (!fjall.open) { music.stop(); give(); wake(); return; }
                game = m.openBerget(music, () => { give(); wake(); back(); });
            }, () => { loading = false; fjall.open = false; music.stop(); give(); wake(); });
            return;
        }
        void import('../fjallet/game.ts').then((m) => {
            loading = false;
            if (!fjall.open) return;
            game = m.openFjallet(back);
        }, () => { loading = false; fjall.open = false; });
    };

    useTimedFrame('portal', (_s, dt) => {
        if (fjallPress.pressed) { fjallPress.pressed = false; through(); }
        if (three.scene) three.scene.visible = !fjall.open && !flyg.open;
        lookIn -= dt;
        if (lookIn <= 0) {
            lookIn = 0.5;
            const d = Math.hypot(PORTAL.x - me.position.x, PORTAL.z - me.position.z);
            if (d > DROP) drop();
            else if (!made && d < NEAR) { const g = heightAt(PORTAL.x, PORTAL.z); if (g != null) made = make(g); }
        }
        if (made) { t += dt; disc.uniforms.t!.value = t; }
    });
    ctx.onUnmounted(() => { game?.close(); if (three.scene) three.scene.visible = true; drop(); stone.dispose(); rune.dispose(); disc.dispose(); });
    return () => <primitive object={root} />;
});
