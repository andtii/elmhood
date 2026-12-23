// Hälsningstavlan on Stortorget (plan.ts, packages/protocol/src/greeting.ts): on the day an admin
// wrote a greeting for, a giant billboard over the east end of the square shows it, with its photo if
// it has one, fireworks round it if chosen, and three planes circling the square towing its banner if
// it has one. Nothing is drawn or updated on any other day. No collider: the billboard stands high on
// two legs. The photo is never in git: it comes from /api/greeting/photo, only on its day.
import { component } from 'sigx';
import {
    AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Group, Mesh,
    MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Points, PointsMaterial, SRGBColorSpace, type Material,
} from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { serverNow } from '../net/clock.ts';
import type { ShownGreeting } from '../../../../packages/protocol/src/greetingTypes.ts';
import { BOARD, LOOP, PLANES, cover, planeAt, rocketsAt } from './plan.ts';
import { greeting, photoUrl, watchGreeting } from './store.ts';

/** Drawn while the player is this near the square (m). */
const NEAR = 1600;
const RISE = 1.2, BURST = 2.6, LIFE = RISE + BURST;
const SPARKS = 90, LIVE = Math.ceil(LIFE / 0.9) + 1;
const INK = ['#ff3b5c', '#ffd34d', '#5cc8ff', '#7dff6a', '#ff7af2', '#ffffff'].map((c) => new Color(c));

function heart(g: CanvasRenderingContext2D, x: number, y: number, s: number, fill: string) {
    g.save(); g.translate(x, y); g.scale(s, s); g.beginPath();
    g.moveTo(0, 0.35); g.bezierCurveTo(-0.05, 0.25, -0.5, 0.05, -0.5, -0.2); g.bezierCurveTo(-0.5, -0.5, -0.1, -0.55, 0, -0.25);
    g.bezierCurveTo(0.1, -0.55, 0.5, -0.5, 0.5, -0.2); g.bezierCurveTo(0.5, 0.05, 0.05, 0.25, 0, 0.35);
    g.fillStyle = fill; g.fill(); g.restore();
}

/** The largest font size (px, up to `max`) at which `text` fits in `w` px. */
function fit(g: CanvasRenderingContext2D, text: string, font: (px: number) => string, max: number, w: number): number {
    g.font = font(max);
    const wide = g.measureText(text).width;
    return wide > w ? Math.floor(max * (w / wide)) : max;
}

/** The billboard's face: the greeting's three lines, with its photo on the left in a gold frame if it has one. */
function drawBoard(c: HTMLCanvasElement, gr: ShownGreeting, photo: HTMLImageElement | null): void {
    const g = c.getContext('2d')!;
    const bg = g.createLinearGradient(0, 0, 0, c.height); bg.addColorStop(0, '#b0102c'); bg.addColorStop(1, '#5e0418');
    g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = '#f3c74b'; g.lineWidth = 26; g.strokeRect(30, 30, c.width - 60, c.height - 60);
    g.lineWidth = 6; g.strokeRect(70, 70, c.width - 140, c.height - 140);
    for (let i = 0; i < 26; i++) heart(g, 120 + ((i * 397) % 1800), 120 + ((i * 251) % 800), 50 + (i % 4) * 22, `rgba(255,190,205,${0.12 + (i % 3) * 0.05})`);
    // the photo: a portrait frame on the left, the text in what is left
    let left = 110, right = c.width - 110;
    if (photo) {
        const fx = 130, fy = 130, fw = 660, fh = c.height - 260, k = cover(photo.naturalWidth, photo.naturalHeight, fw, fh);
        g.fillStyle = '#f3c74b'; g.fillRect(fx - 18, fy - 18, fw + 36, fh + 36);
        g.drawImage(photo, k.sx, k.sy, k.sw, k.sh, fx, fy, fw, fh);
        left = fx + fw + 60;
    }
    const mid = (left + right) / 2, w = right - left;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 18;
    const serif = (style: string) => (px: number) => `${style} ${px}px Georgia, "Times New Roman", serif`;
    if (gr.title) { g.fillStyle = '#fff6e0'; g.font = serif('bold')(fit(g, gr.title, serif('bold'), 150, w)); g.fillText(gr.title, mid, 250); }
    if (gr.big) { g.fillStyle = '#f3c74b'; g.font = serif('bold')(fit(g, gr.big, serif('bold'), photo ? 320 : 380, w - (photo ? 0 : 560))); g.fillText(gr.big, mid, 560); }
    if (gr.names) { g.fillStyle = '#fff6e0'; g.font = serif('italic bold')(fit(g, gr.names, serif('italic bold'), 140, w)); g.fillText(gr.names, mid, 850); }
    g.shadowBlur = 0;
    if (!photo && gr.big) { heart(g, 360, 560, 230, '#ff4d6d'); heart(g, c.width - 360, 560, 230, '#ff4d6d'); }
}

/** The planes' banner. */
function drawBanner(c: HTMLCanvasElement, text: string): void {
    const g = c.getContext('2d')!;
    g.fillStyle = '#fffaf0'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#c8102e'; g.fillRect(0, 0, c.width, 18); g.fillRect(0, c.height - 18, c.width, 18);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#c8102e';
    g.font = `bold ${fit(g, text, (px) => `bold ${px}px Arial, Helvetica, sans-serif`, 150, c.width - 340)}px Arial, Helvetica, sans-serif`;
    g.fillText(text, c.width / 2, c.height / 2 + 6);
    heart(g, 90, c.height / 2, 130, '#ff4d6d'); heart(g, c.width - 90, c.height / 2, 130, '#ff4d6d');
}

function canvasTexture(w: number, h: number, aniso: number): { c: HTMLCanvasElement; t: CanvasTexture } {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = aniso;
    return { c, t };
}

/** A small single-engine plane, nose along +z, about 9 m wingspan. */
function makePlane(mats: { body: Material; wing: Material; dark: Material }): Group {
    const p = new Group();
    const part = (w: number, h: number, d: number, x: number, y: number, z: number, m: Material) => {
        const k = new Mesh(new BoxGeometry(w, h, d), m); k.position.set(x, y, z); p.add(k); return k;
    };
    part(1.1, 1.1, 7, 0, 0, 0, mats.body);            // fuselage
    part(9.5, 0.18, 1.6, 0, 0.35, 0.6, mats.wing);     // wing
    part(3.4, 0.14, 1.0, 0, 0.15, -3.2, mats.wing);    // tailplane
    part(0.14, 1.5, 1.1, 0, 0.9, -3.2, mats.wing);     // fin
    part(0.8, 0.6, 1.2, 0, 0.75, 1.0, mats.dark);      // cockpit
    const prop = part(2.2, 0.18, 0.08, 0, 0, 3.6, mats.dark); prop.name = 'prop';
    return p;
}

export const Halsning = component((ctx) => {
    watchGreeting();
    const root = new Group(); root.name = 'halsning';
    type Scene = ReturnType<typeof build>;
    /** Everything there is to draw: made only while there is a greeting and the player is near, and
     *  let go of after (the two pictures alone are 10 MB of a phone's graphics memory). */
    function build() {
        const disposables: { dispose(): void }[] = [];
        const keep = <T extends { dispose(): void }>(d: T) => { disposables.push(d); return d; };
        const group = new Group();
        // --- the billboard: two legs, a steel frame, a lit face
        const board = new Group(); board.rotation.y = BOARD.yaw; group.add(board);
        const steel = keep(new MeshStandardMaterial({ color: '#4a4f57', roughness: 0.6, metalness: 0.4 }));
        const faceTex = canvasTexture(2048, 1024, 8); keep(faceTex.t);
        const face = keep(new MeshBasicMaterial({ map: faceTex.t, toneMapped: false }));
        const back = keep(new MeshStandardMaterial({ color: '#2b2f36', roughness: 0.8 }));
        const top = BOARD.bottom + BOARD.h;
        for (const lx of [-BOARD.w * 0.28, BOARD.w * 0.28]) {
            const leg = new Mesh(keep(new BoxGeometry(1.4, top, 1.4)), steel); leg.position.set(lx, top / 2, -1.2); board.add(leg);
        }
        const frame = new Mesh(keep(new BoxGeometry(BOARD.w + 1.2, BOARD.h + 1.2, 1.2)), back);
        frame.position.set(0, BOARD.bottom + BOARD.h / 2, -0.7); board.add(frame);
        const screen = new Mesh(keep(new PlaneGeometry(BOARD.w, BOARD.h)), face);
        screen.position.set(0, BOARD.bottom + BOARD.h / 2, 0.02); board.add(screen);
        const walk = new Mesh(keep(new BoxGeometry(BOARD.w + 1.2, 0.25, 1.6)), steel);
        walk.position.set(0, BOARD.bottom - 0.6, 0.3); board.add(walk);

        // --- three planes with banners on a towline
        const planeMats = {
            body: keep(new MeshStandardMaterial({ color: '#f4f4f0', roughness: 0.5 })),
            wing: keep(new MeshStandardMaterial({ color: '#c8102e', roughness: 0.5 })),
            dark: keep(new MeshStandardMaterial({ color: '#22252b', roughness: 0.6 })),
        };
        const bannerTex = canvasTexture(2048, 256, 4); keep(bannerTex.t);
        const bannerMat = keep(new MeshBasicMaterial({ map: bannerTex.t, side: DoubleSide, toneMapped: false }));
        const ropeMat = keep(new MeshBasicMaterial({ color: '#333333' }));
        const bannerGeo = keep(new PlaneGeometry(44, 5.5)), ropeGeo = keep(new BoxGeometry(0.08, 0.08, 14));
        const planes: { g: Group; prop: Mesh; flag: Mesh }[] = [];
        const fleet = new Group(); group.add(fleet);
        for (let i = 0; i < PLANES; i++) {
            const g = new Group(), body = makePlane(planeMats);
            body.traverse((o) => { if (o instanceof Mesh) disposables.push(o.geometry); });
            body.scale.setScalar(1.6); g.add(body);
            const rope = new Mesh(ropeGeo, ropeMat); rope.position.set(0, -0.8, -5.6 - 7); g.add(rope);
            // the banner hangs behind on the line, along the way it flies; its text faces the plane's left,
            // which is the middle of the loop (they fly anticlockwise), so it reads from the square
            const flag = new Mesh(bannerGeo, bannerMat); flag.rotation.y = Math.PI / 2; flag.position.set(0, -2.8, -19.6 - 22); g.add(flag);
            fleet.add(g); planes.push({ g, prop: body.getObjectByName('prop') as Mesh, flag });
        }

        // --- fireworks: a few live rockets, their sparks moved on the CPU (cheap: about 600 points)
        const n = LIVE * SPARKS, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
        const dirs = new Float32Array(SPARKS * 3);
        for (let i = 0; i < SPARKS; i++) {
            const y = 1 - (2 * (i + 0.5)) / SPARKS, r = Math.sqrt(1 - y * y), a = i * 2.39996, v = 0.75 + 0.25 * ((i * 7919) % 97) / 97;
            dirs.set([Math.cos(a) * r * v, y * v, Math.sin(a) * r * v], i * 3);
        }
        const sparkGeo = keep(new BufferGeometry());
        sparkGeo.setAttribute('position', new BufferAttribute(pos, 3)); sparkGeo.setAttribute('color', new BufferAttribute(col, 3));
        const sparkMat = keep(new PointsMaterial({ size: 1.6, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
        const sparks = new Points(sparkGeo, sparkMat); sparks.frustumCulled = false; group.add(sparks);
        return { group, board, faceTex, bannerTex, fleet, planes, sparks, sparkGeo, pos, col, dirs, n, dispose: () => { for (const d of disposables) d.dispose(); } };
    }
    let scene: Scene | null = null;
    const drop = () => { if (!scene) return; root.remove(scene.group); scene.dispose(); scene = null; drawn = ''; };

    let since = 9, ground = 0, drawn = '', gr: ShownGreeting | null = null;
    const tmp = new Color();
    /** Draws the face and the banner again when the greeting changes (its photo once it has come). */
    const redraw = (sc: Scene, g: ShownGreeting) => {
        drawBanner(sc.bannerTex.c, g.banner); sc.bannerTex.t.needsUpdate = true;
        drawBoard(sc.faceTex.c, g, null); sc.faceTex.t.needsUpdate = true;
        if (!g.photo) return;
        const img = new Image();
        img.addEventListener('load', () => { if (gr === g && scene === sc) { drawBoard(sc.faceTex.c, g, img); sc.faceTex.t.needsUpdate = true; } }, { once: true });
        img.src = photoUrl(g);
    };
    useTimedFrame('hälsning', (_, dt) => {
        since += dt;
        if (since > 2) {
            since = 0;
            gr = greeting.g;
            // made within NEAR, let go of a little further out, so walking the edge doesn't make it again and again
            const far = Math.hypot(me.position.x - LOOP.x, me.position.z - LOOP.z);
            if (!gr || far > NEAR + 200) drop();
            else if (!scene && far < NEAR) { scene = build(); root.add(scene.group); }
            if (scene && gr) {
                const key = JSON.stringify(gr);
                if (key !== drawn) { drawn = key; redraw(scene, gr); }
                scene.fleet.visible = !!gr.banner; scene.sparks.visible = gr.fireworks;
                ground = heightAt(BOARD.x, BOARD.z) ?? ground;
                scene.board.position.set(BOARD.x, ground, BOARD.z);
            }
        }
        if (!scene) return;
        const { fleet, planes, sparks, sparkGeo, pos, col, dirs, n } = scene;
        const s = serverNow() / 1000;
        // the planes, round the square
        const loopGround = heightAt(LOOP.x, LOOP.z) ?? ground;
        for (let i = 0; fleet.visible && i < planes.length; i++) {
            const p = planes[i]!, at = planeAt(i, s);
            p.g.position.set(at.x, loopGround + LOOP.up + i * 6, at.z);
            p.g.rotation.set(0, at.yaw, 0); p.g.rotateZ(-at.bank);
            p.prop.rotation.z = s * 60;
            p.flag.position.y = -2.8 + Math.sin(s * 3 + i) * 0.25;
        }
        if (!sparks.visible) return;
        // the rockets: each goes up, bursts, and its sparks fall and fade
        const live = rocketsAt(s, LIFE);
        let k = 0;
        for (const r of live.slice(-LIVE)) {
            const t = s - r.at, gx = r.x, gz = r.z, gy = ground, c = INK[r.ink]!;
            for (let i = 0; i < SPARKS; i++, k++) {
                let x = gx, y = gy, z = gz, b = 0;
                if (t < RISE) {
                    if (i < 6) { const u = t / RISE; y = gy + r.up * (1 - (1 - u) * (1 - u)) - i * 0.6; b = 0.9 - i * 0.12; }
                } else {
                    const q = t - RISE, spread = r.wide * (1 - Math.exp(-2.4 * q));
                    x += dirs[i * 3]! * spread; y += r.up + dirs[i * 3 + 1]! * spread - 2.2 * q * q; z += dirs[i * 3 + 2]! * spread;
                    b = Math.max(0, 1 - q / BURST) * (q < 0.15 ? 1.6 : 1);
                }
                pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
                tmp.copy(t < RISE ? INK[1]! : c).multiplyScalar(b);
                col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
            }
        }
        for (; k < n; k++) { col[k * 3] = col[k * 3 + 1] = col[k * 3 + 2] = 0; pos[k * 3 + 1] = -1e4; }
        sparkGeo.attributes.position!.needsUpdate = true; sparkGeo.attributes.color!.needsUpdate = true;
    });

    ctx.onUnmounted(drop);
    return () => <primitive object={root} />;
});
