// Hand-placed things for tile +0_-1: the bus terminal south of Älmhult station and the
// Hallandsvägen bridge over Knutsgatan. Geometry in terminal.ts. A departure display at the north
// end of the shelter island shows the next buses from "Älmhult station" (the same data as the B
// board: timetable, live delays when the server has a Trafiklab key), redrawn every 15 s.
import { component } from 'sigx';
import { CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { buses, busNow, busPlan, busDelays, startBuses, BUSES_OFF } from '../../../apps/client/src/buses/store.ts';
import { departures } from '../../../apps/client/src/buses/plan.ts';
import { BOARD, buildTerminal } from './terminal.ts';

export default component<TileLayerProps>((ctx) => {
    const heightAt = ctx.props.heightAt;
    const t = buildTerminal(heightAt, ctx.props.tile);
    const root = new Group();
    root.name = 'bus-terminal';
    const solidMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: DoubleSide });
    const glassMat = new MeshStandardMaterial({ color: '#a9bcc4', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.3, side: DoubleSide, depthWrite: false });
    const solid = new Mesh(t.solid, solidMat), glass = new Mesh(t.glass, glassMat);
    solid.castShadow = solid.receiveShadow = true;
    root.add(solid, glass);

    // "BUSS" painted at the entry of each bay, read by the driver pulling in
    const tc = document.createElement('canvas');
    tc.width = 256; tc.height = 80;
    const tg = tc.getContext('2d');
    if (tg) { tg.fillStyle = '#efeee8'; tg.font = 'bold 72px Arial, Helvetica, sans-serif'; tg.textAlign = 'center'; tg.textBaseline = 'middle'; tg.fillText('BUSS', 128, 44); }
    const textTex = new CanvasTexture(tc);
    textTex.colorSpace = SRGBColorSpace;
    textTex.anisotropy = 8;
    const textGeo = new PlaneGeometry(2.3, 0.72);
    const textMat = new MeshStandardMaterial({ map: textTex, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const p of t.texts) {
        const q = new Mesh(textGeo, textMat);
        q.position.set(p.x, p.y, p.z);
        q.rotation.set(-Math.PI / 2, Math.atan2(-p.dx, -p.dz), 0, 'YXZ');
        q.receiveShadow = true;
        root.add(q);
    }

    // departure display
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 312;
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    const screenGeo = new PlaneGeometry(BOARD.w, BOARD.h);
    const screenMat = new MeshBasicMaterial({ map: tex, toneMapped: false });
    const screen = new Mesh(screenGeo, screenMat);
    const y0 = heightAt(BOARD.x, BOARD.z) + 0.15;
    screen.position.set(BOARD.x + Math.sin(BOARD.yaw) * 0.09, y0 + BOARD.up + BOARD.h / 2, BOARD.z + Math.cos(BOARD.yaw) * 0.09);
    screen.rotation.y = BOARD.yaw;
    root.add(screen);

    const draw = () => {
        const g = canvas.getContext('2d');
        if (!g) return;
        g.fillStyle = '#0d1116'; g.fillRect(0, 0, canvas.width, canvas.height);
        g.fillStyle = '#f2c230'; g.font = 'bold 30px system-ui, sans-serif';
        g.fillText('Avgående bussar', 18, 40);
        const p = busPlan();
        const now = busNow();
        const d = new Date(now);
        g.fillStyle = '#e8e8e8'; g.font = '26px ui-monospace, monospace'; g.textAlign = 'right';
        g.fillText(d.toLocaleTimeString('sv-SE', { timeZone: 'Europe/Stockholm', hour: '2-digit', minute: '2-digit' }), 494, 40);
        g.textAlign = 'left';
        g.fillStyle = '#39424d'; g.fillRect(14, 54, 484, 2);
        if (!p) { g.fillStyle = '#9aa3ad'; g.font = '24px system-ui, sans-serif'; g.fillText('Laddar tidtabell…', 18, 100); tex.needsUpdate = true; return; }
        const stops = new Set(p.tt.stops.map((s, i) => (s.name === 'Älmhult station' ? i : -1)).filter((i) => i >= 0));
        const list = departures(p, stops, now, busDelays(), 6);
        g.font = '24px system-ui, sans-serif';
        list.forEach((dep, k) => {
            const y = 92 + k * 36;
            const canceled = Number.isNaN(dep.delay);
            const at = dep.time + (canceled ? 0 : dep.delay * 1000);
            const mins = Math.round((at - now) / 60000);
            g.fillStyle = '#f2c230'; g.font = 'bold 24px system-ui, sans-serif'; g.fillText(dep.line, 18, y);
            g.fillStyle = '#e8e8e8'; g.font = '24px system-ui, sans-serif';
            let head = dep.head;
            while (g.measureText(head).width > 270 && head.length > 3) head = head.slice(0, -2);
            if (head !== dep.head) head += '…';
            g.fillText(head, 84, y);
            g.fillStyle = '#9aa3ad'; g.fillText(p.tt.stops[dep.stop].code, 372, y);
            g.textAlign = 'right';
            g.fillStyle = canceled ? '#e05a4f' : '#e8e8e8';
            g.fillText(canceled ? 'Inställd' : mins <= 0 ? 'Nu' : `${mins} min`, 494, y);
            g.textAlign = 'left';
        });
        if (!list.length) { g.fillStyle = '#9aa3ad'; g.fillText('Inga fler avgångar i kväll', 18, 100); }
        g.fillStyle = '#5d6772'; g.font = '18px system-ui, sans-serif';
        g.fillText(buses.source === 'live' ? 'Realtid · Länstrafiken Kronoberg' : 'Enligt tidtabell · Länstrafiken Kronoberg', 18, 300);
        tex.needsUpdate = true;
    };
    if (!BUSES_OFF) startBuses();
    draw();
    const timer = window.setInterval(draw, 15000);
    let lastVersion = -1;
    const poll = window.setInterval(() => { if (buses.version !== lastVersion) { lastVersion = buses.version; draw(); } }, 1000);

    ctx.onUnmounted(() => {
        clearInterval(timer); clearInterval(poll);
        t.solid.dispose(); t.glass.dispose(); solidMat.dispose(); glassMat.dispose();
        screenGeo.dispose(); screenMat.dispose(); tex.dispose(); textGeo.dispose(); textMat.dispose(); textTex.dispose();
    });
    return () => <primitive object={root} />;
});
