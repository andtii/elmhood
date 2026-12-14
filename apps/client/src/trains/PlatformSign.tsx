// A platform sign on platform 1 at Älmhult: the next train, its track and whether it is late, in
// the Kuller colours. Reads the same timetable as the departure board (key T); redrawn every 15 s.
// A small two-sided board on two posts, standing on the platform (heightAt), facing along it.
import { component } from 'sigx';
import { useTimedFrame } from '../meter/timing.ts';
import { BoxGeometry, CanvasTexture, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import type { TrainCall } from '@elmhood/protocol';
import { heightAt } from '../world/terrain.ts';
import { figureMaterial } from '../kuller/material.ts';
import { timetable, serverNow, reported } from './timetable.ts';
import { due, newTime, type Due } from './due.ts';

/** On platform 1, north part, between its edges (world x, z); faces along the platform. */
const SPOT = { x: 10.8, z: -15, yaw: Math.atan2(44.15, -247.95) };
const W = 1.9, H = 0.62, TOP = 3.1;

const fmt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', hour: '2-digit', minute: '2-digit' });

/** The next train that stops here (not passing, not cancelled long ago); one that stands there until it has gone. */
export function nextTrain(calls: TrainCall[], now: number, told: boolean) {
    let best: { c: TrainCall } & Due | null = null;
    for (const c of calls) {
        if (c.pass || c.id.startsWith('dev')) continue;
        const d = due(c, c.dep ? 'dep' : 'arr', now, told);
        if (d && (!best || d.est < best.est)) best = { c, ...d };
    }
    return best;
}

function draw(g: CanvasRenderingContext2D, now: number) {
    const cw = g.canvas.width, ch = g.canvas.height;
    g.fillStyle = '#2E3A5C'; g.fillRect(0, 0, cw, ch);
    const n = nextTrain(timetable.trains, now, reported());
    g.textBaseline = 'middle';
    g.fillStyle = '#F2C14E'; g.font = '600 46px Fredoka, Nunito, system-ui, sans-serif';
    g.fillText('Nästa tåg', 28, 40);
    if (!n) {
        g.fillStyle = '#F6EFE4'; g.font = '500 70px Fredoka, Nunito, system-ui, sans-serif';
        g.fillText(timetable.source === 'loading' ? 'Hämtar tågen…' : 'Inga tåg just nu', 28, 108);
        return;
    }
    const where = n.c.dep ? n.c.to || (n.c.dir === 'N' ? 'Norrut' : 'Söderut') : `från ${n.c.from}`;
    const late = newTime(n) ? Math.round((n.est - n.t) / 60000) : 0;
    g.fillStyle = '#F6EFE4'; g.font = '600 88px Fredoka, Nunito, system-ui, sans-serif';
    g.fillText(fmt.format(n.t), 28, 112);
    g.font = '500 76px Fredoka, Nunito, system-ui, sans-serif';
    g.fillText(where, 300, 112, cw - 328);
    // track at the top right, status below it
    g.textAlign = 'right';
    g.fillStyle = '#F6EFE4'; g.font = '600 46px Fredoka, Nunito, system-ui, sans-serif';
    if (n.c.track) g.fillText(`Spår ${n.c.track}`, cw - 28, 40);
    g.textAlign = 'left';
    const status = n.c.canceled ? 'Inställt' : n.late ? 'Försenat' : late > 0 ? `Ny tid ${fmt.format(n.est)} · +${late} min` : 'I tid';
    g.fillStyle = n.c.canceled ? '#F08F86' : n.late || late > 0 ? '#FFB85C' : '#8CC687';
    g.font = '600 48px Fredoka, Nunito, system-ui, sans-serif';
    g.fillText(status, 28, 180);
}

export const PlatformSign = component((ctx) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024; canvas.height = 210;
    const g2 = canvas.getContext('2d')!;
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace; tex.anisotropy = 4;
    const face = new MeshBasicMaterial({ map: tex, toneMapped: false });
    const root = new Group();
    root.name = 'platform-sign';
    root.rotation.y = SPOT.yaw;
    const frameGeo = new BoxGeometry(W + 0.12, H + 0.12, 0.14);
    const postGeo = new BoxGeometry(0.09, TOP, 0.09);
    const faceGeo = new PlaneGeometry(W, H);
    paint(frameGeo, '#2E3A5C'); paint(postGeo, '#3A4766');
    const frame = new Mesh(frameGeo, figureMaterial);
    frame.position.y = TOP - H / 2; frame.castShadow = true;
    root.add(frame);
    for (const s of [-1, 1]) {
        const post = new Mesh(postGeo, figureMaterial);
        post.position.set(s * (W / 2 - 0.15), TOP / 2, 0); post.castShadow = true;
        root.add(post);
        const f = new Mesh(faceGeo, face);
        f.position.set(0, TOP - H / 2, s * 0.071);
        if (s < 0) f.rotation.y = Math.PI;
        root.add(f);
    }
    const redraw = () => { draw(g2, serverNow()); tex.needsUpdate = true; };
    redraw();
    void document.fonts?.load('600 40px Fredoka').then(redraw, () => {});
    let seen = -1, every = 0, placed = false;
    useTimedFrame('tåg', (_, dt) => {
        every -= dt;
        if (seen !== timetable.version || every <= 0) { seen = timetable.version; every = 15; redraw(); }
        if (!placed) {
            const y = heightAt(SPOT.x, SPOT.z);
            root.visible = y != null;
            if (y != null) { root.position.set(SPOT.x, y, SPOT.z); placed = true; }
        }
    });
    ctx.onUnmounted(() => { tex.dispose(); face.dispose(); frameGeo.dispose(); postGeo.dispose(); faceGeo.dispose(); });
    return () => <primitive object={root} />;
});

function paint(geo: BoxGeometry, hex: string) {
    const c = new Color(hex);
    const n = geo.getAttribute('position').count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new Float32BufferAttribute(col, 3));
}
