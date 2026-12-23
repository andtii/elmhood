// Real aircraft over Älmhult in the sky (data from our game server, see sky.ts), with contrails
// high up and a faint rumble while one is overhead (sound.ts). Look up at one and a tag follows
// it: flight number, type, where it comes from and goes to (when the route is believable). The tag
// only shows for planes high enough to be against the sky (TAG_SKY).
//
// Planes are kilometres away and the camera sees 1200 m, so a plane further than NEAR is drawn
// on a sphere NEAR metres around the camera, in its true direction, scaled down by the same
// ratio, and then made larger (never smaller than MIN_SIZE): not true to life, but fun to spot.
// They are drawn after the sky, so they fly below the clouds.
// The ground's curve takes far, low planes below the horizon.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { useTimedFrame } from '../meter/timing.ts';
import { DoubleSide, DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Vector3, Euler } from 'three';
import { me } from '../state.ts';
import { environment } from '../sky/environment.ts';
import { planeSky, serverNow, watchPlanes } from './sky.ts';
import { curveDrop, hasContrail, lengthOf, loudness, routeFits, type Place } from './geo.ts';
import type { Plane } from '@elmhood/protocol';
import { planeGeometry, trailFade, trailGeometry } from './model.ts';
import { Glides } from './glide.ts';
import { closeRumble, setRumble } from './sound.ts';

const MAX = 96;
const TAG_ANGLE = 0.2;            // radians: the tag shows for the plane this close to where you look
const TAG_PITCH = 0.2;            // ...only while you look up (about 11°)
const TAG_SKY = 0.26;             // ...and only for a plane at least 15° up, against the sky, not over houses and trees
const NEAR = 1000;               // metres: real place inside this, projected onto it beyond
const TRAIL = 8;                 // contrail length, in plane lengths (it fades out along it)
const MIN_SIZE = 50;             // metres at NEAR: about 3°, bigger than life so planes are fun to spot

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export const Planes = component((ctx) => {
    const three = useThree();
    const geo = planeGeometry(), trailGeo = trailGeometry(TRAIL), fade = trailFade();
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1, fog: false });
    const trailMat = new MeshBasicMaterial({ color: '#ffffff', alphaMap: fade, transparent: true, opacity: 0.8, depthWrite: false, side: DoubleSide, fog: false });
    const planes = new InstancedMesh(geo, mat, MAX), trails = new InstancedMesh(trailGeo, trailMat, MAX);
    for (const im of [planes, trails]) { im.instanceMatrix.setUsage(DynamicDrawUsage); im.frustumCulled = false; im.count = 0; }
    planes.name = 'planes';
    // drawn after the sky, so they fly below the clouds (the sky dome writes no depth)
    planes.renderOrder = 10; trails.renderOrder = 11;
    const root = new Group();
    root.add(planes, trails);

    const stopWatch = watchPlanes();
    // dev builds: for checks from the console (count, matrices)
    if (import.meta.env.DEV) (window as unknown as { __planes: unknown }).__planes = { planes, trails, three };
    const place: Place = { x: 0, y: 0, z: 0, yaw: 0 };
    const v = new Vector3(), pos = new Vector3(), scl = new Vector3(), q = new Quaternion(), e = new Euler(), mtx = new Matrix4();
    const glides = new Glides();
    let soundIn = 0, version = -1;

    // the tag: flight number, from and to, following the plane you look at
    const tag = document.createElement('div');
    tag.className = 'plane-tag';
    tag.style.display = 'none';
    document.body.appendChild(tag);
    const fwd = new Vector3(), dir = new Vector3(), ndc = new Vector3();
    const shown: { p: Plane; at: Vector3 }[] = [];
    for (let i = 0; i < MAX; i++) shown.push({ p: null as unknown as Plane, at: new Vector3() });
    let tagged = '', tagText = '', tagIn = 0;
    const fmt = (p: Plane) => {
        const head = [p.call || p.id.toUpperCase(), p.type].filter(Boolean).join(' · ');
        const r = p.route;
        const way = r && routeFits(p) ? `${r.fromCity || r.from} (${r.from}) → ${r.toCity || r.to} (${r.to})` : 'Rutt okänd';
        const facts = [r && routeFits(p) ? r.airline : '', `${Math.round(p.alt / 100) * 100} m`, `${Math.round(p.gs * 3.6)} km/h`].filter(Boolean).join(' · ');
        return `<b>${esc(head)}</b><span>${esc(way)}</span><small>${esc(facts)}</small>`;
    };

    useTimedFrame('flyg', (_, dt) => {
        const cam = three.camera;
        if (!cam) return;
        trailMat.opacity = 0.08 + 0.72 * environment.daylight;   // lit by the sun
        const t = serverNow();
        if (version !== planeSky.version) { version = planeSky.version; glides.keep(planeSky.planes); }
        let n = 0, nt = 0, loud = 0;
        for (const p of planeSky.planes) {
            if (n >= MAX) break;
            glides.place(p, t, place);
            const dx = place.x - cam.position.x, dz = place.z - cam.position.z, ground = Math.hypot(dx, dz);
            const y = place.y - curveDrop(ground);
            v.set(dx, y - cam.position.y, dz);
            const d = v.length();
            if (y < cam.position.y && ground > 20000) continue;      // below the horizon
            const L = lengthOf(p);
            let s = L;
            if (d > NEAR) {
                const k = Math.min(8, 1.5 + (d - NEAR) / 1500);
                s = Math.max(MIN_SIZE * Math.min(1, L / 30), (L * NEAR / d) * k);
                pos.copy(cam.position).addScaledVector(v, NEAR / d);
            } else pos.set(place.x, y, place.z);
            e.set(0, place.yaw, 0);
            q.setFromEuler(e);
            scl.set(s, s, s);
            mtx.compose(pos, q, scl);
            shown[n]!.p = p; shown[n]!.at.copy(pos);
            planes.setMatrixAt(n++, mtx);
            if (hasContrail(p)) trails.setMatrixAt(nt++, mtx);
            // the rumble: from the real distance to the player, not the camera
            const sd = Math.hypot(place.x - me.position.x, place.y - me.position.y, place.z - me.position.z);
            loud = Math.max(loud, loudness(sd, p.cat));
        }
        planes.count = n; trails.count = nt;
        planes.instanceMatrix.needsUpdate = true; trails.instanceMatrix.needsUpdate = true;
        // the tag for the plane nearest where you look, while you look up
        cam.getWorldDirection(fwd);
        let best = -1, bestA = TAG_ANGLE;
        if (Math.asin(Math.max(-1, Math.min(1, fwd.y))) > TAG_PITCH) {
            for (let i = 0; i < n; i++) {
                dir.copy(shown[i]!.at).sub(cam.position);
                if (dir.y < Math.tan(TAG_SKY) * Math.hypot(dir.x, dir.z)) continue;   // too low: may be behind a roof
                const a = fwd.angleTo(dir);
                if (a < bestA) { bestA = a; best = i; }
            }
        }
        if (best < 0) { if (tagged) { tag.style.display = 'none'; tagged = ''; } }
        else {
            const s = shown[best]!;
            tagIn -= dt;
            if (s.p.id !== tagged || tagIn <= 0) {
                tagged = s.p.id; tagIn = 1;
                const html = fmt(s.p);
                if (html !== tagText) { tag.innerHTML = html; tagText = html; }
            }
            ndc.copy(s.at).project(cam);
            const el = (three.gl as unknown as { domElement: HTMLCanvasElement }).domElement.getBoundingClientRect();
            tag.style.transform = `translate(${el.left + (ndc.x + 1) / 2 * el.width + 18}px, ${el.top + (1 - ndc.y) / 2 * el.height - 12}px)`;
            tag.style.display = '';
        }

        soundIn += dt;
        if (soundIn > 0.25) { soundIn = 0; setRumble(loud); }
    });

    ctx.onUnmounted(() => {
        stopWatch();
        closeRumble();
        tag.remove();
        geo.dispose(); trailGeo.dispose(); fade.dispose(); mat.dispose(); trailMat.dispose();
        planes.dispose(); trails.dispose();
    });
    return () => <primitive object={root} />;
});
