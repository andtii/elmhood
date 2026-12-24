// Liatorp Adventures in the world, while the player is in it (store.ts): the people who give the
// quests, with a '!' or '?' over their heads, the garden behind ICA, what the quests under way ask
// for (things to pick up, spots to go to with a beam of light over them, the long grass on the
// pitch and the mower), and the ducks on the pond. Picking up and going to a spot is done by walking
// there; a person is talked to with J (AdventureHud.tsx). Nothing is sent: it is this player's own.
import { component } from 'sigx';
import { Group, InstancedMesh, Mesh, Object3D, type Sprite } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { settled, standOn } from '../world/ground/standOn.ts';
import { heightAt } from '../world/terrain.ts';
import { serverNow } from '../net/clock.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { lookFromSeed } from '../kuller/look.ts';
import type { Avatar } from '../player/avatar.ts';
import { feed, feedPush, FEED_RANGE } from '../physics/feeds.ts';
import { RADIUS, HEIGHT } from '../physics/playerBody.ts';
import { adv, commit, line } from './store.ts';
import { BEDS, CUCUMBERS, NPCS, POND_DUCKS, TOMATOES, type Npc } from './places.ts';
import { waterAt } from '../world/light/state.ts';
import { activeQuests, mark, markOf, snagStarted, stepOf, tally, type Errand, type Item, type Quest } from './quests.ts';
import { snagNote } from './Snags.tsx';
import { CELLS, cellAt, cellsUnder, onField } from './mow.ts';
import { drakeGeometry, fowlMaterial, henGeometry } from '../wildlife/waterfowlModel.ts';
import { makeBeacon, makeBed, makeErrand, makeItem, makeMower, makePlant, markMat, markSprite, sparkle, TUFT, tuftMat } from './models.ts';
import { pickSound, snagSound } from './sound.ts';
import { inLiatorp } from './zone.ts';

/** How near a thing is picked up, a spot is reached, a person can be talked to (m). */
const PICK = 1.6, REACH = 2.8, TALK = 3.5;

const ITEM_NAME: Record<Item, string> = { gurka: 'Gurka', tomat: 'Tomat', bok: 'Bok', skrap: 'Skräp', nalle: 'Nalle' };
const ERRAND_DONE: Record<Errand, (label: string) => string> = {
    brandpost: (l) => `Brandposten på ${l} är fri`,
    pizza: (l) => `Pizzan lämnad på ${l}`,
    brod: (l) => `Änderna vid ${l} är matade`,
};

type Ref = { q: Quest; i: number };
type Pick = { key: string; x: number; z: number; y?: number; item: Item; refs: Ref[]; g: Group };
type Visit = { key: string; x: number; z: number; y?: number; label: string; errand: Errand; refs: Ref[]; done: boolean; g: Group; beam: Mesh };
type Person = { n: Npc; a: Avatar; sign: Sprite };
/** The lakes' own (wildlife/Waterfowl.tsx): a drake and a hen by turns. */
const DUCKS = [drakeGeometry(), henGeometry()].map((g) => [g, fowlMaterial] as const);
type Duck = { g: Mesh; cx: number; cz: number; r: number; w: number; p: number };

const ground = (x: number, z: number) => standOn(x, z)?.y ?? me.position.y;
const gotten = (q: Quest) => adv.save.quests[q.id]?.got ?? [];
/** A quest held up by its snag: nothing of its goal is shown or counted till it is put right. */
const held = (q: Quest) => !!stepOf(q, adv.save.quests[q.id]);

export const AdventureWorld = component((ctx) => {
    const root = new Group();
    root.name = 'adventure';
    const things = new Group(), garden = new Group();
    root.add(things, garden);
    const people = new Map<string, Person>();
    let picks: Pick[] = [], visits: Visit[] = [], ducks: Duck[] = [];
    let grass: InstancedMesh | null = null, grassCells: number[] = [];
    let mower: Group | null = null;
    let built = -1, gardenBuilt = false, since = 1, t = 0;
    const solid = feed('adventure');
    const o3 = new Object3D();

    function clearThings() {
        for (const c of [...things.children]) things.remove(c);
        if (grass) { root.remove(grass); grass.dispose(); grass = null; }
        picks = []; visits = []; grassCells = [];
    }

    function clearAll() {
        clearThings();
        for (const p of people.values()) { root.remove(p.a.group); p.a.dispose(); }
        people.clear();
        for (const c of [...garden.children]) garden.remove(c);
        gardenBuilt = false;
        if (mower) { root.remove(mower); mower = null; }
        ducks = [];
        built = -1;
    }

    /** One person a refresh: building a figure costs a little. */
    function addPerson() {
        const n = NPCS.find((p) => !people.has(p.id));
        if (!n) return;
        const a = makeKullerAvatar({ ...lookFromSeed(n.seed), jacket: n.jacket }, n.name, (n.id.length * 0.173) % 1);
        a.group.position.set(n.x, ground(n.x, n.z), n.z);
        a.group.rotation.y = n.yaw;
        const sign = markSprite();
        sign.position.set(0, 2.55, 0);
        a.group.add(sign);
        root.add(a.group);
        people.set(n.id, { n, a, sign });
    }

    function buildGarden() {
        gardenBuilt = true;
        const len = BEDS.x1 - BEDS.x0, cx = (BEDS.x0 + BEDS.x1) / 2;
        for (const z of BEDS.z) { const b = makeBed(len, BEDS.w); b.position.set(cx, ground(cx, z), z); garden.add(b); }
        for (const [x, z] of CUCUMBERS) { const p = makePlant('gurka'); p.position.set(x, ground(x, z), z); garden.add(p); }
        for (const [x, z] of TOMATOES) { const p = makePlant('tomat'); p.position.set(x, ground(x, z), z); garden.add(p); }
        // the ducks on the pond, swimming slow circles
        POND_DUCKS.forEach(([cx, cz, r], i) => {
            const g = new Mesh(...DUCKS[i % 2]!);
            garden.add(g);
            ducks.push({ g, cx, cz, r, w: (i % 2 ? -1 : 1) * (0.12 + 0.03 * i), p: i * 1.7 });
        });
    }

    /** What the quests under way ask for now, built again when the save changes. */
    function buildThings() {
        built = adv.version;
        clearThings();
        const byKey = new Map<string, Pick>(), visitByKey = new Map<string, Visit>();
        let mow = false;
        let n = 0;
        for (const q of activeQuests(adv.save)) {
            const g = q.goal, got = gotten(q);
            if (held(q) && g.kind !== 'mow') continue;
            if (g.kind === 'collect') {
                const t = tally(q, adv.save.quests[q.id]);
                if (t.got >= t.need) continue;
                g.at.forEach(([x, z], i) => {
                    if (got.includes(i)) return;
                    const item: Item = g.item === 'gronsak' ? (i < CUCUMBERS.length ? 'gurka' : 'tomat') : g.item;
                    const key = `${x},${z}`;
                    let p = byKey.get(key);
                    if (!p) {
                        const grp = makeItem(item, n++);
                        grp.position.set(x, ground(x, z), z);
                        grp.rotation.y = (x * 7 + z) % 6.28;
                        const sp = sparkle();
                        sp.position.y = item === 'tomat' ? 1.5 : 0.8;
                        grp.add(sp);
                        things.add(grp);
                        p = { key, x, z, item, refs: [], g: grp };
                        byKey.set(key, p);
                    }
                    p.refs.push({ q, i });
                });
            } else if (g.kind === 'visit') {
                g.at.forEach((s, i) => {
                    const key = `${s.x},${s.z}`, done = got.includes(i);
                    let v = visitByKey.get(key);
                    if (!v) {
                        const grp = makeErrand(g.errand), beam = makeBeacon();
                        const y = ground(s.x, s.z);
                        grp.position.set(s.x, y, s.z);
                        beam.position.set(s.x, y, s.z);
                        things.add(grp, beam);
                        v = { key, x: s.x, z: s.z, label: s.label, errand: g.errand, refs: [], done, g: grp, beam };
                        visitByKey.set(key, v);
                    }
                    v.refs.push({ q, i });
                    // a pizza box only once it is there
                    v.g.visible = g.errand !== 'pizza' || done;
                    v.beam.visible = !done;
                    v.done = done;
                });
            } else if (g.kind === 'mow') mow = true;
        }
        picks = [...byKey.values()];
        visits = [...visitByKey.values()];
        if (mow) buildGrass();
    }

    function buildGrass() {
        const mowQ = activeQuests(adv.save).find((q) => q.goal.kind === 'mow');
        const cut = new Set(mowQ ? gotten(mowQ) : []);
        grassCells = [];
        for (let i = 0; i < CELLS; i++) if (!cut.has(i)) grassCells.push(i);
        const per = 14;
        grass = new InstancedMesh(TUFT, tuftMat, grassCells.length * per);
        grass.frustumCulled = false;
        let k = 0;
        for (const i of grassCells) {
            for (let j = 0; j < per; j++) {
                const a = ((i * 13 + j * 7) % 17) / 17, b = ((i * 5 + j * 11) % 19) / 19;
                const { x, z } = cellAt(i, 0.05 + 0.9 * a, 0.05 + 0.9 * b);
                o3.position.set(x, (heightAt(x, z) ?? me.position.y) - 0.05, z);
                o3.rotation.set(0, a * 6, 0);
                o3.scale.set(1.4 + b, 0.8 + a * 0.6, 1.4 + b);
                o3.updateMatrix();
                grass.setMatrixAt(k++, o3.matrix);
            }
        }
        grass.count = k;
        root.add(grass);
    }

    /** Marks spot or cell `i` of quest `q` done; says how far it has got. */
    function tick(refs: Ref[], say: (q: Quest) => string) {
        const before = adv.save;
        let s = before;
        for (const r of refs) s = mark(s, r.q, r.i, CELLS);
        if (s === before) return;
        commit(s);
        const r = refs[0]!, tl = tally(r.q, s.quests[r.q.id], CELLS);
        const snag = refs.find((x) => snagStarted(before, s, x.q));
        if (snag) { snagSound(); snagNote(snag.q.id); return; }
        line(`${say(r.q)} ${tl.got}/${tl.need}${tl.got >= tl.need ? ` · Gå tillbaka till ${NPCS.find((n) => n.id === r.q.giver)!.name}` : ''}`);
    }

    useTimedFrame('äventyr', (_, rawDt) => {
        const dt = Math.min(rawDt, 0.1);
        t += dt;
        solid.n = 0; solid.t = performance.now();
        const px = me.position.x, pz = me.position.z;
        const on = adv.on && inLiatorp(px, pz, -200);
        if (!on) { if (people.size || gardenBuilt) clearAll(); if (adv.near) adv.near = ''; return; }
        since += dt;
        if (since > 0.3) {
            since = 0;
            if (people.size < NPCS.length) addPerson();
            else if (!gardenBuilt) buildGarden();
        }
        if (built !== adv.version) buildThings();
        const now = serverNow();

        // the people: idle, turned to the player when near, the sign over their heads
        let near = '' as typeof adv.near, best = TALK;
        for (const p of people.values()) {
            const dx = px - p.n.x, dz = pz - p.n.z, d = Math.hypot(dx, dz);
            if (d < 8) p.a.group.rotation.y = Math.atan2(-dx, -dz) + Math.PI;
            p.a.update(dt, 0, adv.talk === p.n.id ? 'wave' : 'idle');
            const m = markOf(p.n.id, adv.save, now, CELLS);
            p.sign.visible = m !== '';
            if (m) { p.sign.material = markMat(m); p.sign.position.y = 2.55 + 0.08 * Math.sin(t * 3 + p.n.x); }
            if (d < best) { best = d; near = p.n.id; }
            if (d < FEED_RANGE) feedPush(solid, `adv-${p.n.id}`, p.n.x, p.a.group.position.y, p.n.z, RADIUS, HEIGHT);
        }
        if (adv.near !== near) adv.near = near;

        // things to pick up: walk over them
        for (const p of picks) {
            if (!p.g.visible) continue;
            p.g.position.y = settled(p) ?? me.position.y;
            const sp = p.g.children[p.g.children.length - 1]!;
            sp.position.y = (p.item === 'tomat' ? 1.5 : 0.8) + 0.1 * Math.sin(t * 3 + p.x);
            sp.scale.setScalar(0.4 + 0.08 * Math.sin(t * 5 + p.z));
            if (Math.hypot(px - p.x, pz - p.z) < PICK) {
                p.g.visible = false;
                pickSound();
                tick(p.refs, () => ITEM_NAME[p.item]);
                return;     // the save changed: built again next frame
            }
        }
        // spots to go to
        for (const v of visits) {
            if (v.done) continue;
            v.g.position.y = v.beam.position.y = settled(v) ?? me.position.y;
            v.beam.rotation.y = t * 0.5;
            if (Math.hypot(px - v.x, pz - v.z) < REACH) {
                v.done = true;
                pickSound();
                tick(v.refs, () => ERRAND_DONE[v.errand](v.label) + ':');
                return;
            }
        }
        // mowing: the mower is out on the field while a mowing quest is under way
        const mowing = grass !== null && onField(px, pz, 3);
        if (mowing && !mower) { mower = makeMower(); root.add(mower); }
        if (!mowing && mower) { root.remove(mower); mower = null; }
        if (mower) {
            const yaw = me.yaw, fx = px - Math.sin(yaw) * 0.7, fz = pz - Math.cos(yaw) * 0.7;
            mower.position.set(fx, ground(fx, fz), fz);
            mower.rotation.y = yaw;
            const q = activeQuests(adv.save).find((x) => x.goal.kind === 'mow');
            if (q && !held(q)) {
                const got = gotten(q), fresh = cellsUnder(fx, fz).filter((i) => !got.includes(i));
                if (fresh.length) { tick(fresh.map((i) => ({ q, i })), () => 'Klippt:'); return; }
            }
        }
        // the ducks
        for (const d of ducks) {
            const a = d.p + t * d.w;
            const x = d.cx + Math.cos(a) * d.r, z = d.cz + Math.sin(a) * d.r;
            d.g.position.set(x, (waterAt(x, z) ?? ground(x, z)) + 0.02 * Math.sin(t * 2 + d.p), z);
            // swimming along the circle: its heading is the circle's tangent
            const tx = -Math.sin(a) * Math.sign(d.w), tz = Math.cos(a) * Math.sign(d.w);
            d.g.rotation.y = Math.atan2(-tx, -tz);
        }
    });

    ctx.onUnmounted(() => { solid.n = 0; clearAll(); });
    return () => <primitive object={root} />;
});
