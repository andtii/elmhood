// Taxås drawn and solid near the player: the klint with its railing and stairs, the pier, the cist, the tables (seats too), the board by the
// farm, and the posts along the trails. The trails themselves lie on the ground: world/light/trailWays.ts.
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { MeshBuilder } from '@elmhood/town-kit';
import { loadTrails } from '../map/trails.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { dropCollider } from '../physics/dropCollider.ts';
import { solidMesh } from '../physics/solidMesh.ts';
import { offerSeats, withdrawSeats } from '../seats/state.ts';
import { me } from '../state.ts';
import { waterAt } from '../world/light/state.ts';
import { dropPostSign, postSign } from '../world/postSign.ts';
import { heightAt } from '../world/terrain.ts';
import { cist, klint, markPost, markPosts, pier, rest, type Made } from './model.ts';
import { AREA, CIST, KLINT, PIER, REST, TAXAS_TRAILS } from './places.ts';

const NEAR = 260, DROP = 330, SEATS = 40, POSTS = 150;   // m
const ground = (x: number, z: number) => { const y = heightAt(x, z); if (y === null) throw new Error('no ground yet'); return y; };

type Part = { at: readonly [number, number]; build(): { made: Made; y: number }; board?: { x: number; z: number; yaw: number }; group?: Group; sign?: Group; collider?: number; seats?: Made['seats']; offered?: boolean };

function paint(d: CanvasRenderingContext2D) {
    d.fillStyle = '#f3efe2'; d.fillRect(0, 0, 512, 256);
    d.fillStyle = '#2f4a36'; d.fillRect(0, 0, 512, 62);
    d.fillStyle = '#f3efe2'; d.font = '700 34px Fredoka, sans-serif'; d.fillText('Naturreservatet Taxås', 22, 43);
    d.font = '600 24px Nunito, sans-serif';
    [['#2f6fd6', 'Taxås klint och hamnen, 1,7 km'], ['#ef7d1a', 'Hagarna och ekskogen, 1,2 km'], ['#d9a400', 'Till den andra rastplatsen, 390 m']].forEach(([c, t], i) => {
        const y = 100 + i * 42;
        d.fillStyle = c!; d.fillRect(24, y - 20, 34, 24); d.fillStyle = '#26302a'; d.fillText(t!, 74, y);
    });
    d.font = '500 19px Nunito, sans-serif'; d.fillText('Elda inte i reservatet. Gå försiktigt vid branten.', 24, 232);
}

export const Taxas = component((ctx) => {
    const root = new Group(), rapier = useRapier(), stuff = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    root.name = 'taxas';
    const solo = (at: readonly [number, number], f: (g: typeof ground) => Made) => ({ at, build: () => ({ made: f(ground), y: ground(...at) }) });
    const parts: Part[] = [
        solo(KLINT.stairs[0], klint), solo([CIST.x, CIST.z], cist),
        { at: PIER.from, build: () => { const y = waterAt(...PIER.to); if (y === null) throw new Error('no lake yet'); return { made: pier(y, ground), y }; } },
        ...REST.map((r, i) => ({ ...solo([r.x, r.z], (g) => rest(i, g)), board: r.board })),
    ];
    const marks: { x: number; z: number; c: Color }[] = [];
    let posts: Mesh | null = null, shown = '', asked = false, lookIn = 0;
    const offer = (p: Part, on: boolean) => { if (!!p.offered === on || !p.seats?.length) return; p.offered = on; const k = `taxas-${parts.indexOf(p)}`; if (on) offerSeats(k, p.seats); else withdrawSeats(k); };
    const drop = (p: Part) => {
        if (!p.group) return;
        offer(p, false); dropCollider(rapier.world, p.collider!);
        if (p.sign) dropPostSign(p.sign);
        for (const o of p.group.children) (o as Mesh).geometry.dispose();
        p.group.removeFromParent(); p.group = p.sign = undefined;
    };
    const make = (p: Part) => {
        const R = rapier.rapier, world = rapier.world;
        if (!R || !world) return;
        let got: ReturnType<Part['build']>;
        // (the cells it reaches over come one by one)
        try { got = p.build(); if (p.board) ground(p.board.x, p.board.z); } catch { return; }
        const { made: { m, solid, seats }, y } = got, all = solid.trimesh(), body = new Mesh(m.geometry(), stuff);
        for (let i = 0; i < all.vertices.length; i += 3) { all.vertices[i]! += p.at[0]; all.vertices[i + 1]! += y; all.vertices[i + 2]! += p.at[1]; }
        body.castShadow = body.receiveShadow = true;
        p.group = new Group(); p.group.position.set(p.at[0], y, p.at[1]); p.group.add(body);
        root.add(p.group);
        if (p.board) { const s = p.sign = postSign({ w: 1.9, y: 1.45, at: 0.85, top: 1.98 }, stuff, paint); s.position.set(p.board.x, ground(p.board.x, p.board.z), p.board.z); s.rotation.y = p.board.yaw; root.add(s); }
        p.seats = seats; p.collider = solidMesh(world, R, all);
    };
    const mark = (x: number, z: number) => {
        const near = marks.filter((p) => Math.hypot(p.x - x, p.z - z) < POSTS && heightAt(p.x, p.z) !== null), now = near.map((p) => marks.indexOf(p)).join();
        if (now === shown) return;
        shown = now;
        if (posts) { posts.geometry.dispose(); posts.removeFromParent(); posts = null; }
        if (!near.length) return;
        const m = new MeshBuilder(), o = near[0]!;
        for (const p of near) markPost(m, p.x - o.x, heightAt(p.x, p.z)!, p.z - o.z, p.c);
        posts = new Mesh(m.geometry(), stuff);
        posts.position.set(o.x, 0, o.z); posts.castShadow = posts.receiveShadow = true;
        root.add(posts);
    };
    useTimedFrame('taxas', (_, dt) => {
        if ((lookIn -= dt) > 0) return;
        lookIn = 0.5;
        const { x, z } = me.position;
        const by = x > AREA.minX - DROP && x < AREA.maxX + DROP && z > AREA.minZ - DROP && z < AREA.maxZ + DROP;
        if (by && !asked) {
            asked = true;
            loadTrails().then((f) => { for (const t of f.trails) if (TAXAS_TRAILS.includes(t.id)) for (const l of t.lines) marks.push(...markPosts(l).map((p) => ({ ...p, c: new Color(t.colour) }))); }, () => { asked = false; });
        }
        for (const p of parts) {
            const d = Math.hypot(p.at[0] - x, p.at[1] - z);
            if (p.group ? d > DROP : by && d < NEAR) (p.group ? drop : make)(p);
            if (p.group) offer(p, d < SEATS);
        }
        mark(x, z);
    });
    ctx.onUnmounted(() => { parts.forEach(drop); posts?.geometry.dispose(); stuff.dispose(); });
    return () => <primitive object={root} />;
});
