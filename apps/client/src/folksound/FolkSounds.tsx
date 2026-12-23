// The townsfolk's own sounds (town/folk/README.md): people greet you, talk about the weather, say
// "oj!" when you bump into them, chat in pairs, answer their phones; dogs bark at the deer, babies
// babble in their prams, bicycles ring, joggers puff, shop doors tinkle, cafés clatter, schoolyards
// shout at break time, a crowd murmurs, and now and then a passing car has the radio on.
//
// Local to this client, like the emote sounds: what is heard comes from who is near (the townsfolk
// as Townsfolk.tsx draws them, the commuters, the animals and cars) and chance. Ten light updates a
// second; clips are fetched the first time they are heard. Everything goes through the soundscape's
// bus: the menu's "Omgivning", ducked under voices and the radio.
import { component } from 'sigx';
import { useFrame, useThree } from '@sigx/three';
import { Vector3 } from 'three';
import { me } from '../state.ts';
import { feeds, type FeedItem } from '../physics/feeds.ts';
import { environment } from '../sky/environment.ts';
import { serverNow } from '../trains/timetable.ts';
import { traffic } from '../traffic/store.ts';
import { eventsData } from '../events/store.ts';
import { SCREEN_FOOT } from '../events/place.ts';
import { drawing } from '../townsfolk/gather.ts';
import { townMoment } from '../townsfolk/state.ts';
import { loadPlaces, openNow, placeTime, places } from '../places/store.ts';
import { AMBIENCE_OFF, ambienceGain } from '../ambience/store.ts';
import { carry, panOf } from '../ambience/mix.ts';
import type { CarPose } from '@elmhood/traffic';
import { RADIUS } from '../physics/playerBody.ts';
import type { TownPlace } from '@elmhood/protocol';
import { folkNear, saying, talkingTo, type Near } from './near.ts';
import { folk, line, loadFolk, loopOf, sound } from './manifest.ts';
import { FolkOut } from './out.ts';
import { CROWD } from '../konsert/place.ts';
import { farOff, stageAt } from '../konsert/state.ts';
import { CarRadio } from './carRadio.ts';
import { RIDE_ANIM } from '../trains/ride.ts';
import { bump, carRadio, Cooldown, dogOf, greetingFor, hash, inFront, murmur, ringFor, schoolOut, voiceOf, weatherTalk } from './rules.ts';

export const FOLK_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('folk') === 'off';

const TICK = 0.1;            // s between updates
const SPEECH = 22;           // m a voice carries
const TALKERS = 2;           // people talking at once, at most
/** Centre to centre, touching (m): two bodies' radii and a little. */
const TOUCH = 2 * RADIUS + 0.12;
const ANIMALS = ['deer', 'boar', 'rabbit'];
const SHOPS = new Set(['grocery', 'shop', 'pharmacy', 'bank', 'hair', 'service']);
const CAFES = new Set(['cafe', 'restaurant', 'fastfood']);

/** For the probe (probe.ts). */
export const folkProbe = { out: null as FolkOut | null, said: 0 };

/** Somebody who can make a sound: a townsperson, or a commuter. */
type Who = { key: string; voice: string | number; x: number; z: number; d: number };
type Talk = { a: string; b: string; turn: number; turns: number; next: number };
type Commuter = { x: number; z: number; speed: number; seen: number };

export const FolkSounds = component((ctx) => {
    if (FOLK_OFF || AMBIENCE_OFF) return () => null;
    const three = useThree();
    const out = new FolkOut();
    const radio = new CarRadio(out);
    folkProbe.out = out;
    const cool = new Cooldown();
    const talks = new Map<string, Talk>();
    const doors = new Set<string>();                  // walks whose door was heard
    const commuters = new Map<string, Commuter>();
    const fwd = new Vector3();
    const pose: CarPose = { x: 0, z: 0, yaw: 0, v: 0, kind: 0, len: 0 };
    const cars: { id: number; x: number; z: number; v: number; d: number }[] = [];
    let acc = 0, tick = 0, asked = false, rush = 0;
    void loadPlaces();

    const r = Math.random;
    const chance = (p: number) => r() < p;
    const pan = (x: number, z: number) => panOf(x - me.position.x, z - me.position.z, fwd.x, fwd.z);
    const talkingNow = (now: number) => { for (const [k, s] of saying) if (s.until < now) saying.delete(k); return saying.size; };

    /** Somebody says a line of `cat`; false when they (or too many others) are talking already. */
    function say(w: Who, cat: string, now: number, delay = 0): boolean {
        const m = folk.manifest;
        if (!m || w.d > SPEECH || talkingNow(now) >= TALKERS || saying.has(w.key)) return false;
        const v = voiceOf(w.voice, m.voices.length), clip = line(m, v.voice, cat);
        if (!clip) return false;
        saying.set(w.key, { from: now + delay * 1000, until: now + (delay + clip.dur / v.rate + 0.4) * 1000 });
        void out.play(clip.url, 0.95 * carry(w.d, SPEECH), pan(w.x, w.z), w.d, delay, v.rate);
        folkProbe.said++;
        return true;
    }

    /** A sound `cat` at (x, z), `d` m off, carrying `reach` m. */
    function hear(cat: string, x: number, z: number, d: number, reach: number, gain = 0.8, delay = 0, rate = 1): number {
        const m = folk.manifest, clip = m && sound(m, cat);
        if (!clip) return 0;
        const g = gain * carry(d, reach);
        if (g < 0.004) return 0;
        void out.play(clip.url, g, pan(x, z), d, delay, rate);
        return clip.dur;
    }

    const who = (n: Near): Who => ({ key: n.key, voice: n.pid, x: n.x, z: n.z, d: n.d });

    /** The places near (x, z) of these kinds, within `r` m. */
    function placesNear(x: number, z: number, r: number, kinds: Set<string>): TownPlace[] {
        const out: TownPlace[] = [];
        for (const p of places.list) if (kinds.has(p.kind) && Math.abs(p.x - x) < r && Math.abs(p.z - z) < r && Math.hypot(p.x - x, p.z - z) < r) out.push(p);
        return out;
    }

    function carsNear(now: number) {
        cars.length = 0;
        const view = traffic.view;
        if (!view || traffic.mismatch) return;
        for (const id of view.cars.keys()) {
            if (!view.exact(id, now, pose)) continue;
            const d = Math.hypot(pose.x - me.position.x, pose.z - me.position.z);
            if (d < 60) cars.push({ id, x: pose.x, z: pose.z, v: pose.v, d });
        }
    }

    function update(dt: number) {
        const now = performance.now(), sNow = serverNow(), px = me.position.x, pz = me.position.z;
        const people = folkNear.items.slice(0, folkNear.n);
        const cf = feeds.get('commuters');
        if (!folk.manifest) {
            if (!asked && (people.length || cf?.n)) { asked = true; void loadFolk(); }
            return;
        }
        tick++;
        three.camera!.getWorldDirection(fwd);
        // walking into somebody stops you: how fast you came, over the last half second
        const vel = Math.hypot(me.velocity.x, me.velocity.z);
        const aboard = me.anim === RIDE_ANIM;   // on a train (trains/riding.ts): nobody greets or bumps into us
        rush = Math.max(vel, rush * Math.exp(-dt / 0.5));
        const speed = rush;
        const hour = environment.hour, weather = weatherTalk(environment);

        // the commuters, with their speed from where they were
        const near: Who[] = [];
        let platform = 0;
        if (cf) for (let i = 0; i < cf.n; i++) {
            const it: FeedItem = cf.items[i]!;
            const c = commuters.get(it.key) ?? { x: it.x, z: it.z, speed: 0, seen: 0 };
            c.speed = c.speed * 0.6 + 0.4 * (Math.hypot(it.x - c.x, it.z - c.z) / dt);
            c.x = it.x; c.z = it.z; c.seen = tick;
            commuters.set(it.key, c);
            const w: Who = { key: it.key, voice: it.key, x: it.x, z: it.z, d: Math.hypot(it.x - px, it.z - pz) };
            near.push(w);
            if (w.d < 22) platform++;
            // a few pull suitcases
            if (c.speed > 0.6 && w.d < 14 && hash(it.key) % 3 === 0) out.loop(`case:${it.key}`, loopOf(folk.manifest, 'resvaska', hash(it.key))!, 0.35 * carry(w.d, 14), pan(w.x, w.z), 9000);
            // waiting for the train
            if (c.speed < 0.2 && w.d < 14 && chance(0.0025)) say(w, chance(0.5) ? 'tag' : 'telefon', now);
            const b = !aboard && w.d < 1.2 ? bump(w.d, speed, TOUCH) : null;
            if (b && cool.take(`bump:${w.key}`, now, 4000)) say(w, b, now);
        }
        for (const [k, c] of commuters) if (c.seen !== tick) commuters.delete(k);

        // waving back, bumps, greetings
        let greeted = false;
        for (const n of people) {
            if (n.child || n.d > SPEECH || aboard) continue;
            const w = who(n);
            if (n.wave > 0 && n.d < 14 && cool.take(`wave:${n.key}:${n.wave}`, now, 600_000)) { say(w, 'svar', now, Math.max(0, (n.wave - now) / 1000) + 0.25); continue; }
            const b = !n.bike && n.d < 1.2 ? bump(n.d, speed, TOUCH) : null;
            if (b && cool.take(`bump:${n.key}`, now, 4000)) { say(w, b, now); continue; }
            if (!greeted && !n.bike && n.d < 3.4 && inFront(n.x, n.z, n.fx, n.fz, px, pz, 80) && inFront(px, pz, fwd.x, fwd.z, n.x, n.z, 60)
                && cool.free('greet', now, 5000) && cool.take(`greet:${n.key}`, now, 120_000)) {
                greeted = true;
                cool.take('greet', now, 0);
                say(w, n.speed > 2.2 ? 'jogg' : greetingFor(hour, weather, r()), now);
            }
        }
        for (const w of near) {
            if (!greeted && !aboard && w.d < 3 && inFront(px, pz, fwd.x, fwd.z, w.x, w.z, 50) && cool.free('greet', now, 5000) && cool.take(`greet:${w.key}`, now, 120_000)) {
                greeted = true; cool.take('greet', now, 0);
                say(w, greetingFor(hour, weather, r()), now);
            }
        }

        // what each person near does on their own
        let jogger: Near | null = null, crowd = platform, gathered = 0;
        const dogs: Near[] = [];
        for (const n of people) {
            if (n.d < 22) crowd++;
            if (n.pause) gathered++;
            const w = who(n);
            // bicycles: a bell for a player in the way, the freewheel going past
            if (n.bike) {
                if (!aboard && ringFor(n.x, n.z, n.fx, n.fz, n.speed, px, pz, vel > 0.5 ? me.velocity.x / vel : fwd.x, vel > 0.5 ? me.velocity.z / vel : fwd.z) && cool.take(`ring:${n.key}`, now, 20_000)) {
                    const bell = hear('cykelklocka', n.x, n.z, n.d, 40, 0.9);
                    if (chance(0.35)) say(w, 'cykel', now, bell + 0.1);
                } else if (n.d < 4 && n.speed > 3 && cool.take(`wheel:${n.key}`, now, 30_000) && chance(0.6)) hear('frihjul', n.x, n.z, n.d, 15, 0.6);
                continue;
            }
            if (n.speed > 2.2 && n.d < 12 && (!jogger || n.d < jogger.d)) jogger = n;
            // children: giggles and shouts
            if (n.child) { if (n.d < 18 && chance(0.003)) hear(chance(0.6) ? 'barn.skratt' : 'barn.rop', n.x, n.z, n.d, 30, 0.6); continue; }
            if (n.along === 'dog') dogs.push(n);
            if (n.along === 'pram' && n.d < 15) {
                if (chance(0.004) && cool.take(`baby:${n.key}`, now, 8000)) hear('bebis.joller', n.x, n.z, n.d, 15, 0.55);
                else if (chance(0.0006) && cool.take(`baby:${n.key}`, now, 20_000)) { const cry = hear('bebis.grat', n.x, n.z, n.d, 25, 0.6); say(w, 'barnvagn', now, cry + 0.3); }
                else if (chance(0.0015)) say(w, 'barnvagn', now);
            }
            if (n.along === 'child' && n.d < 15) {
                const luck = r();
                if (luck < 0.0025) say(w, 'barn', now);
                else if (luck < 0.005) hear(chance(0.5) ? 'barn.skratt' : 'barn.rop', n.x, n.z, n.d, 25, 0.55);
            }
            // in and out of doors: a shop's bell, keys at home
            const atDoor = n.s < 1.2 ? 'out' : n.len - n.s < 1.2 ? 'in' : null;
            if (atDoor && n.d < 20 && !doors.has(`${n.key}:${atDoor}`)) {
                doors.add(`${n.key}:${atDoor}`);
                if (doors.size > 500) doors.clear();
                if (placesNear(n.x, n.z, 12, SHOPS).length) {
                    hear('dorrklocka', n.x, n.z, n.d, 20, 0.6);
                    if (chance(0.4)) say(w, 'butik', now, 0.4);
                } else if (atDoor === 'in' && chance(0.35)) hear('nycklar', n.x, n.z, n.d, 10, 0.5);
            }
            // standing at the billboard
            if (n.pause && n.d < 15 && Math.hypot(n.x - SCREEN_FOOT[0], n.z - SCREEN_FOOT[1]) < 20 && chance(0.004) && cool.take(`board:${n.key}`, now, 30_000)) say(w, 'skylt', now);
            // small things: a cough, a sneeze, a sigh, a whistle, a phone call, a laugh
            if (n.d < 10 && chance(0.0012) && cool.take(`life:${n.key}`, now, 20_000)) {
                const u = r();
                if (u < 0.2) hear('hosta', n.x, n.z, n.d, 15, 0.6);
                else if (u < 0.28) hear('nysa', n.x, n.z, n.d, 15, 0.6);
                else if (u < 0.45) say(w, 'ljud', now);
                else if (u < 0.65 && n.speed > 0.5) hear(chance(0.5) ? 'vissla' : 'nynna', n.x, n.z, n.d, 14, 0.5);
                else if (u < 0.82) say(w, 'telefon', now);
                else if (u < 0.9) say(w, 'radio', now);
                else say(w, 'skratt', now);
            }
        }
        if (jogger) out.loop('jogger', loopOf(folk.manifest, 'flas', hash(jogger.key))!, 0.45 * carry(jogger.d, 12), pan(jogger.x, jogger.z), 9000);

        dogsBark(dogs, people, now);
        chats(people, now);
        passing(people, now);

        // cars: a radio, and people at the kerb when one goes by fast
        if (tick % 3 === 0) carsNear(sNow);
        let radioCar: (typeof cars)[number] | null = null;
        const stations = radio.stations();
        for (const c of cars) {
            if (c.d < 28 && carRadio(c.id, stations) !== null && (!radioCar || c.d < radioCar.d)) radioCar = c;
            if (c.v > 11 && c.d < 30) for (const n of people) {
                if (n.child || n.bike || n.speed > 0.3 || Math.hypot(n.x - c.x, n.z - c.z) > 4) continue;
                if (cool.take(`car:${n.key}`, now, 60_000) && chance(0.25)) say(who(n), 'trafik', now, 0.3);
            }
        }
        radio.update(radioCar ? { id: radioCar.id, station: carRadio(radioCar.id, stations)!, gain: 0.55 * carry(radioCar.d, 28), pan: pan(radioCar.x, radioCar.z), d: radioCar.d } : null, sNow);

        // a crowd murmurs: on the platform, at an event, on the square
        const event = gathered >= 3 && eventsData.source === 'live' && eventsData.events.some((e) => drawing(e, townMoment(sNow)));
        const kind = event ? 'sorl.evenemang' : platform > crowd - platform ? 'sorl.perrong' : 'sorl.torg';
        const level = murmur(crowd);
        if (level > 0) out.loop('crowd', loopOf(folk.manifest, kind, 0)!, 0.4 * level, 0, 12000);
        if (event && level > 0.3) {
            if (chance(0.002)) say({ key: `ev:${tick}`, voice: tick, x: px, z: pz, d: 6 }, 'evenemang', now);
            if (chance(0.0007)) hear(chance(0.5) ? 'applad' : 'skratt.grupp', px + 8, pz, 8, 40, 0.5);
        }

        // the concert's last note, and hello and goodbye: they clap
        const stage = farOff(px, pz) < 70 ? stageAt(sNow).what : 'off';
        if ((stage === 'clap' || stage === 'hello' || stage === 'bye') && cool.take('konsert', now, 1900)) { const at = CROWD[tick % CROWD.length]!; hear('applad', at.x, at.z, Math.hypot(at.x - px, at.z - pz), 60, 0.7); }

        // cafés open now, schoolyards at break
        placesAround(now);
        // the people's own loops that are no longer near fade out
        out.sweep();
    }

    function placesAround(now: number) {
        const px = me.position.x, pz = me.position.z;
        let cafe: TownPlace | null = null, cd = Infinity;
        for (const p of placesNear(px, pz, 35, CAFES)) {
            const d = Math.hypot(p.x - px, p.z - pz);
            if (d < cd && openNow(p)) { cafe = p; cd = d; }
        }
        if (cafe) {
            const x = cafe.door ? cafe.door.x + cafe.door.nx * 2 : cafe.x, z = cafe.door ? cafe.door.z + cafe.door.nz * 2 : cafe.z;
            const d = Math.hypot(x - px, z - pz);
            out.loop('cafe', loopOf(folk.manifest!, 'kafe', hash(cafe.id))!, 0.45 * carry(d, 35), pan(x, z), 7000);
            if (d < 14 && chance(0.003)) say({ key: `cafe:${cafe.id}:${Math.floor(now / 20_000)}`, voice: hash(`${cafe.id}:${Math.floor(now / 60_000)}`), x, z, d }, 'kafe', now);
        }
        const t = placeTime();
        let yard: TownPlace | null = null, yd = Infinity;
        for (const p of placesNear(px, pz, 160, SCHOOLS)) {
            const d = Math.hypot(p.x - px, p.z - pz);
            if (d < yd && schoolOut(p.kind as 'school' | 'preschool', t.day, t.min)) { yard = p; yd = d; }
        }
        if (yard) out.loop('yard', loopOf(folk.manifest!, 'skolgard', hash(yard.id))!, 0.5 * carry(yd, 160), pan(yard.x, yard.z), 2500 + 9000 * Math.exp(-yd / 50));
    }

    /** Dogs bark at the deer, the boar and the rabbits, at each other, and now and then at nothing. */
    function dogsBark(dogs: Near[], people: Near[], now: number) {
        for (const n of dogs) {
            if (n.d > 40) continue;
            const kind = dogOf(n.pid), w = who(n);
            let why = 0;
            for (const name of ANIMALS) {
                const f = feeds.get(name);
                if (f) for (let i = 0; i < f.n && !why; i++) if (Math.hypot(f.items[i]!.x - n.x, f.items[i]!.z - n.z) < 25) why = 1;
            }
            if (!why) for (const o of dogs) if (o !== n && Math.hypot(o.x - n.x, o.z - n.z) < 7) why = 2;
            if (!why && chance(0.003)) why = 3;
            if (why && cool.take(`dog:${n.key}`, now, why === 3 ? 30_000 : 20_000)) {
                const bark = why === 2 && chance(0.4) ? hear('hund.gny', n.x, n.z, n.d, 40, 0.7) : hear(kind, n.x, n.z, n.d, 60, 0.85);
                if (why < 3 && chance(0.5)) hear(kind, n.x, n.z, n.d, 60, 0.75, bark + 0.2);
                if (chance(0.6)) say(w, 'hund', now, bark + 0.8);
                continue;
            }
            if (n.d < 6 && n.speed > 0.3 && cool.take(`lead:${n.key}`, now, 7000) && chance(0.5)) hear('hund.koppel', n.x, n.z, n.d, 8, 0.5);
            if (n.d < 4 && n.speed < 0.3 && cool.take(`pant:${n.key}`, now, 9000)) hear('hund.flamt', n.x, n.z, n.d, 6, 0.5);
            if (n.d < 15 && chance(0.0015)) say(w, 'hund', now);
            // somebody passing stops to say hello to it
            for (const o of people) {
                if (o === n || o.child || o.bike || o.d > 15 || Math.hypot(o.x - n.x, o.z - n.z) > 2.5) continue;
                if (cool.take(`pat:${o.key}:${n.key}`, now, 120_000) && chance(0.3)) say(who(o), 'hund.folk', now);
            }
        }
    }

    /** Two who stand together talk: a greeting, a few turns, a goodbye. */
    function chats(people: Near[], now: number) {
        const standing = people.filter((n) => !n.child && !n.bike && n.speed === 0 && n.d < 18);
        for (let i = 0; i < standing.length; i++) for (let j = i + 1; j < standing.length; j++) {
            const a = standing[i]!, b = standing[j]!;
            if (Math.hypot(a.x - b.x, a.z - b.z) > 2.6) continue;
            const key = a.key < b.key ? `${a.key}|${b.key}` : `${b.key}|${a.key}`;
            if (!talks.has(key) && cool.take(`chat:${key}`, now, 90_000)) talks.set(key, { a: a.key, b: b.key, turn: 0, turns: 3 + Math.floor(r() * 5), next: now + 300 + r() * 1500 });
        }
        for (const [key, t] of talks) {
            const a = people.find((n) => n.key === t.a), b = people.find((n) => n.key === t.b);
            if (!a || !b || a.speed > 0 || b.speed > 0 || a.d > SPEECH) { over(key, t); continue; }
            talkingTo.set(t.a, b); talkingTo.set(t.b, a);
            if (now < t.next) continue;
            const s = t.turn % 2 ? b : a;
            const cat = t.turn === 0 ? 'hej' : t.turn === 1 ? 'svar' : t.turn >= t.turns ? 'hejda' : r() < 0.12 ? 'skratt' : t.turn % 2 ? 'prat.svar' : 'prat';
            if (!say(who(s), cat, now)) { t.next = now + 700; continue; }
            t.next = (saying.get(s.key)?.until ?? now) + 200 + r() * 600;
            if (++t.turn > t.turns) over(key, t);
        }
    }

    function over(key: string, t: { a: string; b: string }) { talks.delete(key); talkingTo.delete(t.a); talkingTo.delete(t.b); }

    /** Two who pass each other on foot sometimes say hello. */
    function passing(people: Near[], now: number) {
        for (let i = 0; i < people.length; i++) {
            const a = people[i]!;
            if (a.child || a.bike || a.speed < 0.5 || a.d > 16) continue;
            for (let j = i + 1; j < people.length; j++) {
                const b = people[j]!;
                if (b.child || b.bike || b.speed < 0.5 || a.fx * b.fx + a.fz * b.fz > -0.5 || Math.hypot(a.x - b.x, a.z - b.z) > 2.2) continue;
                const key = a.key < b.key ? `${a.key}|${b.key}` : `${b.key}|${a.key}`;
                if (!cool.take(`pass:${key}`, now, 300_000) || !chance(0.3)) continue;
                if (say(who(a), chance(0.7) ? 'hej' : 'hej.dag', now)) say(who(b), 'svar', now, ((saying.get(a.key)?.until ?? now) - now) / 1000 - 0.2);
            }
        }
    }

    useFrame((_, dt) => {
        acc += dt;
        if (acc < TICK) return;
        const step = Math.min(acc, 0.5);
        acc = 0;
        if (ambienceGain() === 0 || document.hidden || !out.alive) { talks.clear(); talkingTo.clear(); out.sweep(); radio.update(null, serverNow()); return; }
        update(step);
    });

    ctx.onUnmounted(() => { saying.clear(); talkingTo.clear(); radio.dispose(); out.dispose(); folkProbe.out = null; });
    return () => null;
});

const SCHOOLS = new Set(['school', 'preschool']);
