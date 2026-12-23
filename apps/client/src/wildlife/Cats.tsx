// Draws the villas' cats near the player (cats.ts): the pets' cat, a draw call for each part, and none while there is no cat about.
import { component } from 'sigx';
import { Color, Euler, Group, Matrix4, Quaternion, Vector3 } from 'three';
import { TOUCH } from '../device.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { serverNow } from '../net/clock.ts';
import { Drawn } from '../pets/drawn.ts';
import { petModel } from '../pets/models.ts';
import { environment } from '../sky/environment.ts';
import { me } from '../state.ts';
import { RIDE_ANIM } from '../trains/ride.ts';
import { mayBeInView } from '../world/asSeen.ts';
import { newLungs, type Lungs } from '../world/breath.ts';
import { contactAt, SMALL_FAR, standsAt, UNDER_FEET } from '../world/contact.ts';
import { heightAt } from '../world/terrain.ts';
import { Cat, whereabouts, type Person, type Whereabouts } from './cats.ts';
import type { Herd } from './herds.ts';
import { catsHere, tileCats } from './tileCats.ts';

/** Nothing is worked out for one farther off (m); so near one throws a shadow. */
const VIEW = TOUCH ? 45 : 60, SHADOW = 20;
/** It comes out or goes in only when nobody stands nearer than this (m): it would be there, or gone, before their eyes. */
const UNSEEN = 30;
const COATS = ['#c28a4e', '#8d8b88', '#3b3735', '#dccdb2', '#7d6650', '#eae6de', '#93694c'].map((c) => new Color(c));
/** `?deer=off`: no animals. */
const OFF = new URLSearchParams(location.search).get('deer') === 'off';

type Here = { cat: Cat; where: Whereabouts; lungs: Lungs; seen: number };

export const Cats = component((ctx) => {
    const root = new Group();
    root.name = 'cats';
    const drawn = new Drawn('cat', root, 4), here = new Map<Herd, Here>();
    const base = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, 'YXZ'), p = new Vector3(), s = new Vector3(), who: Person = { x: 0, z: 0, speed: 0, away: false };
    let frame = 0;

    if (!OFF) useTimedFrame('djur', (_, rawDt) => {
        const dt = Math.min(rawDt, 0.1), t = serverNow() / 1000, at = me.position;
        frame++;
        who.x = at.x; who.z = at.z; who.speed = Math.hypot(me.velocity.x, me.velocity.z);
        let shadows = false;
        for (const cats of tileCats.values()) for (const h of cats) {
            const [hx, hz] = h.spots[0]!;
            if (Math.abs(hx - at.x) > VIEW || Math.abs(hz - at.z) > VIEW) continue;
            let c = here.get(h);
            const far = Math.hypot(hx - at.x, hz - at.z);
            if (far > VIEW) continue;
            if (!c || far > UNSEEN) {
                const where = whereabouts(h.seed, environment);
                if (!c) { here.set(h, c = { cat: new Cat(h, t, where === 'door'), where, lungs: newLungs((h.seed % 13) / 13), seen: frame }); catsHere.set(h, c); }
                c.where = where;
            }
            c.seen = frame;
            if (c.where === 'in') continue;
            const { cat } = c, y = heightAt(cat.x, cat.z);
            if (y === null) continue;
            who.away = Math.abs(at.y - y) > 4 || me.anim === RIDE_ANIM;
            cat.go(dt, t, who, c.where === 'door');
            const { x, z, yaw } = cat, d = Math.hypot(x - at.x, z - at.z);
            standsAt(x, y, z, yaw, 0.1, 0.22, 0.6 * UNDER_FEET * contactAt(d, SMALL_FAR), 0.12);
            if (d < SHADOW) shadows = true;
            else if (!mayBeInView(x, y, z, 0.6)) continue;
            const ahead = heightAt(x - Math.sin(yaw) * 0.3, z - Math.cos(yaw) * 0.3) ?? y, behind = heightAt(x + Math.sin(yaw) * 0.3, z + Math.cos(yaw) * 0.3) ?? y, k = petModel('cat').size * (0.92 + ((h.seed >>> 3) % 5) * 0.04);
            base.compose(p.set(x, y, z), q.setFromEuler(e.set(Math.atan2(ahead - behind, 0.6), yaw, 0)), s.set(k, k, k));
            drawn.push(cat, base, t * 0.8 + h.members[0]!.phase, COATS[(h.seed >>> 4) % COATS.length]!, c.lungs, d, dt);
        }
        for (const [h, c] of here) if (c.seen !== frame) { here.delete(h); catsHere.delete(h); }
        drawn.flush(shadows);
    });
    ctx.onUnmounted(() => { drawn.dispose(); catsHere.clear(); });
    return () => <primitive object={root} />;
});
