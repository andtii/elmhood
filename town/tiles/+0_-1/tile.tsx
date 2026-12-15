// Hand-placed things for tile +0_-1: the bus terminal south of Älmhult station, the Hallandsvägen
// bridge (hallandsbron.ts) and what stands along the streets (street.ts) and in the yards (yards.ts,
// and Rikets sal's terrace in riketssal.ts). A departure display at the north
// end of the shelter island shows the next buses from "Älmhult station" (the same data as the B
// board: timetable, live delays when the server has a Trafiklab key), redrawn every 15 s.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { CanvasTexture, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { LocalFrame, MeshBuilder, SignSheet, frameBox, placeChance, type GenTile, type Yard } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { buses, busNow, busPlan, busDelays, startBuses, BUSES_OFF } from '../../../apps/client/src/buses/store.ts';
import { departures } from '../../../apps/client/src/buses/plan.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { buildTrees } from '../../../apps/client/src/world/nature/trees.ts';
import type { TreeInst } from '../../../apps/client/src/world/nature/placement.ts';
import { BoardSheet } from '../-2_+0/boards.ts';
import { bridgeScreens } from '../-1_-1/screens.ts';
import { hallandsbron } from './hallandsbron.ts';
import { roundabout } from './roundabout.ts';
import { STREET_TREES, corners, esplanaden, hallandsvagen } from './street.ts';
import { BOARD, buildTerminal } from './terminal.ts';
import { esplanadenYard, knutsgatan, smallGardens, southLawns, torggatan } from './yards.ts';
import { riketsSal, riketsSouth, riketsTrees } from './riketssal.ts';
import { inParts } from '../../../apps/client/src/world/steps.ts';

export default component<TileLayerProps>((ctx) => {
    const heightAt = ctx.props.heightAt;
    const t = buildTerminal(heightAt);
    const root = new Group();
    root.name = 'bus-terminal';
    const solidMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: DoubleSide });
    const glassMat = new MeshStandardMaterial({ color: '#a9bcc4', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.3, side: DoubleSide, depthWrite: false });
    const solid = new Mesh(t.solid, solidMat), glass = new Mesh(t.glass, glassMat);
    solid.castShadow = solid.receiveShadow = true;
    root.add(solid, glass);

    // the streets' furniture: one mesh, its signs, the street trees, and one collider
    // the streets round the terminal, built a part a frame (world/steps.ts): they are a lot for one
    const street = new Group();
    street.name = 'streets';
    root.add(street);
    const ui = ctx.signal({ collider: null as null | { vertices: Float32Array; indices: Uint32Array } });
    const made: { dispose(): void }[] = [];
    void inParts(ctx, street, (function* () {
        const b: Yard = { m: new MeshBuilder(), solid: new MeshBuilder(), y: paved(heightAt, ctx.props.tile), month: Number(environment.date.slice(5, 7)) };
        const signs = new SignSheet(), boards = new BoardSheet();
        made.push(signs, boards);
        // not where the tile is mounted: the bus terminal is built there already
        yield;
        esplanaden(b); yield;
        hallandsvagen(b, signs); yield;
        hallandsbron(b, boards); yield;
        const screens = bridgeScreens(ctx.props.tile.bounds.minX, ctx.props.tile.bounds.maxX);
        made.push(screens);
        const ring = yield* roundabout(b, heightAt, ctx.props.tile);
        made.push(ring);
        yield;
        corners(b);
        for (const yard of [torggatan, esplanadenYard, knutsgatan, southLawns, smallGardens]) { yard(b); yield; }
        riketsSal(b, ctx.props.tile, heightAt); riketsSouth(b, ctx.props.tile, heightAt); yield;
        const trees = buildTrees(ctx.props.tile, [...STREET_TREES.map(([x, z]) => {
            const s = 0.45 * (0.9 + 0.2 * placeChance(x, z)), y = b.y(x, z);
            frameBox(b.solid, new LocalFrame(x, z, 0, y), -0.15, 0.15, -0.15, 0.15, -0.2, 2, BARK);
            return { sp: 'linden', x, y: y - 0.1, z, yaw: placeChance(x, z, 1) * 6.28, s, sy: s * 1.4, hsl: [0.21 + 0.04 * placeChance(x, z, 2), 0.4, 0.66] } satisfies TreeInst;
        }), ...riketsTrees(b, ctx.props.tile)]);
        if (trees) made.push(trees);
        yield;
        const streetGeo = b.m.geometry(), streetMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: DoubleSide });
        made.push(streetGeo, streetMat);
        const streetMesh = new Mesh(streetGeo, streetMat);
        streetMesh.castShadow = streetMesh.receiveShadow = true;
        yield;
        const sheet = signs.build(), faces = boards.build();
        street.add(streetMesh, ring.object, screens.object, ...(faces ? [faces] : []), ...(sheet ? [sheet] : []), ...(trees ? [trees.object] : []));
        ui.collider = b.solid.trimesh();
    })(), `${ctx.props.tile.id} tile`).catch((e) => console.warn('+0_-1: not built', e));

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
        for (const d of made) d.dispose();
        screenGeo.dispose(); screenMat.dispose(); tex.dispose(); textGeo.dispose(); textMat.dispose(); textTex.dispose();
    });
    return () => (
        <group>
            <primitive object={root} />
            {ui.collider && <Collider shape="trimesh" args={[ui.collider.vertices, ui.collider.indices]} />}
        </group>
    );
});

const BARK = new Color('#5a4a3c');

/** The ground with the paving on it where there is some (the client's kerb and road lift, ground/roads.ts). */
function paved(heightAt: (x: number, z: number) => number, tile: GenTile) {
    const rings = tile.areas.filter((a) => a.kind === 'paved').map((a) => a.ring);
    const inside = (ring: readonly (readonly [number, number])[], x: number, z: number) => {
        let on = false;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const [ax, az] = ring[i], [bx, bz] = ring[j];
            if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) on = !on;
        }
        return on;
    };
    return (x: number, z: number) => heightAt(x, z) + (rings.some((r) => inside(r, x, z)) ? 0.18 : 0.03);
}
