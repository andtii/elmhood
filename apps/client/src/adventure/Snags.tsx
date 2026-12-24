// The quests' snags in the world (twists.ts), while the player is in Liatorp Adventures: the thing
// to fetch with a beam over it, the spots to go to, the bag the wind takes and the toy car that rolls
// off (they keep away from you, inside their ring, until you catch up), and Sigge or the duckling,
// who follow you once you are near, to where they belong. The timing game is on screen
// (Timing.tsx): here only who stands at it. Nothing is sent.
import { component } from 'sigx';
import { Group, type Mesh } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { standOn } from '../world/ground/standOn.ts';
import { adv, commit, line, note } from './store.ts';
import { activeQuests, advance, stepOf, useSpot, type Quest } from './quests.ts';
import { twistOf, type Step, SNOWED } from './twists.ts';
import { makeBeacon, sparkle } from './models.ts';
import { makeBookUp, makeDrift, makeFollower, makeRunaway, makeTool } from './snagModels.ts';
import { doneSound, pickSound } from './sound.ts';
import { inLiatorp } from './zone.ts';

/** How near a thing is fetched or a spot reached, a runaway caught, the timing game stood at (m). */
const REACH = 2.4, CATCH = 1.3, AT = 3.2;
/** A runaway flees when you are this near, this fast (m/s); you run at 7, walk at 3. */
const SCARE = 7, FLEE = 4.2;
/** A follower comes when you are this near, and is home this near its home. */
const COME = 10, HOME = 3.5;

type Live = {
    key: string; q: Quest; st: Step; g: Group; beams: Mesh[];
    /** a runaway's or a follower's place, heading and gait */
    x: number; z: number; yaw: number; phase: number; legs: Group[]; tail: Group | null;
    /** how long a runaway has been chased: it tires, so that walking catches it in the end */
    tired: number;
};

const ground = (x: number, z: number) => standOn(x, z)?.y ?? me.position.y;

const stop = (say: string) => (say.endsWith('.') || say.endsWith('!') ? say : `${say}.`);

/** The snag is put right: the quest goes on. */
function finished(q: Quest, say: string) {
    doneSound();
    note(`Löst! ${stop(say)} Nu kan du fortsätta: ${q.task.toLowerCase()}.`, 5000);
}

/** Puts the step right: the next one, or the quest goes on. */
function solved(q: Quest, say: string) {
    const s = advance(adv.save, q);
    commit(s);
    if (!stepOf(q, s.quests[q.id])) finished(q, say);
    else { pickSound(); line(stop(say), 3000); }
}

export const Snags = component((ctx) => {
    const root = new Group();
    root.name = 'adventure-snags';
    let lives: Live[] = [], built = -1, t = 0;

    function clear() { for (const l of lives) root.remove(l.g); lives = []; }

    function build() {
        built = adv.version;
        const want = new Map<string, { q: Quest; st: Step }>();
        for (const q of activeQuests(adv.save)) {
            const rec = adv.save.quests[q.id], st = stepOf(q, rec);
            if (st && st.k !== 'talk') want.set(`${q.id}:${rec!.tw}:${(rec!.tg ?? []).join(',')}`, { q, st });
        }
        // what moves keeps where it is; the rest is built again
        const keep = lives.filter((l) => want.has(l.key));
        for (const l of lives) if (!want.has(l.key)) root.remove(l.g);
        lives = keep;
        for (const [key, { q, st }] of want) {
            if (lives.some((l) => l.key === key)) continue;
            const g = new Group(), beams: Mesh[] = [];
            const beam = (x: number, z: number) => { const b = makeBeacon(); b.position.set(x, ground(x, z), z); g.add(b); beams.push(b); };
            const live: Live = { key, q, st, g, beams, x: 0, z: 0, yaw: 0, phase: 0, legs: [], tail: null, tired: 0 };
            if (st.k === 'fetch') {
                const tool = makeTool(st.tool);
                tool.position.set(st.at[0], ground(st.at[0], st.at[1]), st.at[1]);
                g.add(tool); beam(st.at[0], st.at[1]);
            } else if (st.k === 'use') {
                const tg = adv.save.quests[q.id]!.tg ?? [];
                st.at.forEach(([x, z], i) => {
                    if (tg.includes(i)) return;
                    beam(x, z);
                    if (q.id === 'brandposter' && x === SNOWED[0]) { const d = makeDrift(); d.position.set(x, ground(x, z), z); g.add(d); }
                    if (q.id === 'bocker') { const b = makeBookUp(3.4); b.position.set(x, ground(x, z), z); g.add(b); }
                });
            } else if (st.k === 'timing') {
                beam(st.at[0], st.at[1]);
                if (q.id === 'brandposter') { const d = makeDrift(); d.scale.setScalar(0.4); d.position.set(st.at[0], ground(st.at[0], st.at[1]) - 0.1, st.at[1]); g.add(d); }
            } else if (st.k === 'chase') {
                const r = makeRunaway(st.what), sp = sparkle();
                sp.position.y = 0.95;
                r.add(sp);
                g.add(r);
                live.x = st.from[0]; live.z = st.from[1];
            } else if (st.k === 'escort') {
                const f = makeFollower(st.who);
                g.add(f.g);
                live.legs = f.legs; live.tail = f.tail;
                live.x = st.from[0]; live.z = st.from[1];
                beam(st.to[0], st.to[1]);
            }
            root.add(g);
            lives.push(live);
        }
    }

    useTimedFrame('äventyr-hinder', (_, rawDt) => {
        // a slow frame still moves a follower or a runaway as far as it would have gone
        const dt = Math.min(rawDt, 0.3);
        t += dt;
        const px = me.position.x, pz = me.position.z;
        if (!adv.on || !inLiatorp(px, pz, -200)) { if (lives.length) clear(); built = -1; if (adv.timing) adv.timing = ''; return; }
        if (built !== adv.version) build();
        let timing = '';
        for (const l of lives) {
            for (const b of l.beams) b.rotation.y = t * 0.5;
            const st = l.st;
            if (st.k === 'fetch') {
                if (Math.hypot(px - st.at[0], pz - st.at[1]) < REACH) { solved(l.q, st.got); return; }
            } else if (st.k === 'use') {
                const tg = adv.save.quests[l.q.id]!.tg ?? [];
                for (let i = 0; i < st.at.length; i++) {
                    if (tg.includes(i) || Math.hypot(px - st.at[i]![0], pz - st.at[i]![1]) >= REACH) continue;
                    const s = useSpot(adv.save, l.q, i), next = stepOf(l.q, s.quests[l.q.id]);
                    commit(s);
                    if (!next) finished(l.q, st.done);
                    else { pickSound(); line(next === st ? `${st.done} · ${st.at.length - (s.quests[l.q.id]!.tg ?? []).length} kvar` : st.done, 3000); }
                    return;
                }
            } else if (st.k === 'timing') {
                if (Math.hypot(px - st.at[0], pz - st.at[1]) < AT) timing = l.q.id;
            } else if (st.k === 'chase') {
                const dx = l.x - px, dz = l.z - pz, d = Math.hypot(dx, dz);
                if (d < CATCH) { solved(l.q, st.got); return; }
                let vx = 0, vz = 0;
                if (d < SCARE) {
                    l.tired += dt;
                    // away from you, wobbling on the wind; inside the ring, sliding along its edge
                    const w = Math.sin(t * 2.3 + l.phase) * 0.6;
                    vx = (dx / d) * Math.cos(w) - (dz / d) * Math.sin(w);
                    vz = (dz / d) * Math.cos(w) + (dx / d) * Math.sin(w);
                    const ox = l.x - st.from[0], oz = l.z - st.from[1], od = Math.hypot(ox, oz);
                    if (od > st.r * 0.8) {
                        const nx = ox / od, nz = oz / od, out = vx * nx + vz * nz;
                        if (out > 0) { vx -= nx * out * (od > st.r ? 2 : 1); vz -= nz * out * (od > st.r ? 2 : 1); }
                    }
                    const vl = Math.hypot(vx, vz) || 1;
                    const speed = FLEE * Math.max(0.5, 1 - l.tired / 25);
                    vx = (vx / vl) * speed; vz = (vz / vl) * speed;
                }
                l.x += vx * dt; l.z += vz * dt;
                if (vx || vz) l.yaw = Math.atan2(-vx, -vz);
                const hop = st.what === 'pase' ? 0.25 + 0.35 * Math.abs(Math.sin(t * 4 + l.phase)) : 0;
                l.g.position.set(l.x, ground(l.x, l.z) + hop, l.z);
                l.g.rotation.set(st.what === 'pase' ? Math.sin(t * 3) * 0.4 : 0, l.yaw, 0);
            } else if (st.k === 'escort') {
                const dx = px - l.x, dz = pz - l.z, d = Math.hypot(dx, dz);
                let speed = 0;
                if (d < COME && d > 1.4) {
                    speed = Math.min(6.5, (d - 1.2) * 3);
                    l.x += (dx / d) * speed * dt; l.z += (dz / d) * speed * dt;
                    l.yaw = Math.atan2(-dx, -dz);
                }
                l.phase += dt * (speed > 0.2 ? 10 + speed * 2 : 0);
                l.legs.forEach((leg, i) => { leg.rotation.x = speed > 0.2 ? Math.sin(l.phase + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.6 : 0; });
                if (l.tail) l.tail.rotation.z = Math.sin(t * 12) * 0.6;
                l.g.position.set(l.x, ground(l.x, l.z), l.z);
                l.g.rotation.y = l.yaw;
                if (Math.hypot(l.x - st.to[0], l.z - st.to[1]) < HOME) { solved(l.q, st.done); return; }
            }
        }
        if (adv.timing !== timing) adv.timing = timing;
    });

    ctx.onUnmounted(clear);
    return () => <primitive object={root} />;
});

/** The timing game won: the step is done. */
export function timingWon(questId: string) {
    const q = activeQuests(adv.save).find((x) => x.id === questId);
    const st = q && stepOf(q, adv.save.quests[q.id]);
    if (!q || st?.k !== 'timing') return;
    adv.timing = '';
    solved(q, `${st.title}: det gick!`);
}

/** Says what has gone wrong, when a quest has just run into its snag. */
export function snagNote(questId: string) {
    const tw = twistOf(questId);
    if (tw) note(`${tw.title} ${tw.text}`, 8000);
}
