// Draws the IKEA commuters (see schedule.ts) as Kuller figures. Routes come from any tile's
// `commuters.ts` (found by path, like tile.tsx), people from the shared timetable and the server
// clock. Only the nearest ones near the player get a figure; the rest are skipped.
import { component } from 'sigx';
import { timed, useTimedFrame } from '../meter/timing.ts';
import { Group } from 'three';
import { me } from '../state.ts';
import { heightAt, platformTopAt } from '../world/terrain.ts';
import { rail } from '../world/rail/railData.ts';
import { serverNow, timetable } from '../trains/timetable.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { randomLook } from '../kuller/look.ts';
import type { Avatar } from '../player/avatar.ts';
import { rng } from '../world/nature/rand.ts';
import { prepRoute, tripPose, tripsAt, type Pose, type Route, type Trip } from './schedule.ts';
import { feed, feedPush, FEED_RANGE } from '../physics/feeds.ts';
import { says } from '../folksound/near.ts';
import { RADIUS, HEIGHT } from '../physics/playerBody.ts';
import { routesFrom, worthRetry, type RoutesModule } from './routes.ts';

const VIEW = 170;          // metres: draw commuters this close to the player
const MAX = 48;            // figures at most
const NEW_PER_TICK = 4;    // new figures per refresh (building one costs a little)
const PLATFORM_H = 0.75;   // see world/ground/platforms.ts

const files = import.meta.glob<RoutesModule>('../../../../town/tiles/*/commuters.ts');

const trackToPlatform = new Map<string, string>();
for (const s of rail.stops) for (const t of s.tracks) trackToPlatform.set(t, s.platform);
const platformOf = (track: string) => trackToPlatform.get(track) ?? null;
// the platform's own surface (pipeline tops); older tiles: the ground + the slab height
const platformTop = (x: number, z: number) => platformTopAt(x, z) ?? (heightAt(x, z) ?? 0) + PLATFORM_H;

export function lookFor(trip: Trip) {
    const r = rng(trip.seed);
    const look = randomLook(r);
    // most commuters carry a bag
    if (r() < 0.6 && !look.accessories.includes('bag')) look.accessories = [...look.accessories, 'bag'];
    return look;
}

export const Commuters = component((ctx) => {
    const root = new Group();
    root.name = 'commuters';
    let routes: Route[] = [];
    let loading = false, loaded = false;
    /** Where the last try found no ground: the next waits until it has some (routes.ts). */
    let missing: [number, number] | null = null;
    const live = new Map<string, { trip: Trip; a: Avatar }>();
    const pose: Pose = { x: 0, y: 0, z: 0, yaw: 0, speed: 0, visible: false };
    const solid = feed('commuters');
    let since = 1;

    async function loadRoutes() {
        loading = true;
        try {
            const mods = await Promise.all(Object.values(files).map((load) => load()));
            // after the await, outside the frame's own timing: counted by itself
            const r = timed('pendlare', () => routesFrom(mods, heightAt));
            if ('missing' in r) missing = r.missing;
            else { missing = null; loaded = true; routes = r.specs.map((s) => prepRoute(s)); }
        } finally {
            loading = false;
        }
    }

    function refresh() {
        if (!routes.length) { if (!loaded && !loading && Object.keys(files).length && worthRetry(missing, heightAt)) void loadRoutes(); return; }
        const t = serverNow();
        const near: { trip: Trip; d: number }[] = [];
        for (const trip of tripsAt(t, timetable.trains, routes, platformOf, platformTop)) {
            tripPose(trip, t, pose);
            if (!pose.visible) continue;
            const d = Math.hypot(pose.x - me.position.x, pose.z - me.position.z);
            if (d < VIEW) near.push({ trip, d });
        }
        near.sort((a, b) => a.d - b.d);
        const keep = new Set(near.slice(0, MAX).map((n) => n.trip.id));
        for (const [id, e] of live) if (!keep.has(id)) { root.remove(e.a.group); e.a.dispose(); live.delete(id); }
        let made = 0;
        for (const { trip } of near.slice(0, MAX)) {
            if (live.has(trip.id) || made >= NEW_PER_TICK) continue;
            const a = makeKullerAvatar(lookFor(trip), undefined, (trip.seed % 1000) / 1000);
            live.set(trip.id, { trip, a });
            root.add(a.group);
            made++;
        }
    }

    useTimedFrame('pendlare', (_, rawDt) => {
        const dt = Math.min(rawDt, 0.1);
        since += dt;
        if (since > 0.5) { since = 0; refresh(); }
        solid.n = 0; solid.t = performance.now();
        if (!live.size) return;
        const t = serverNow();
        for (const e of live.values()) {
            tripPose(e.trip, t, pose);
            e.a.group.visible = pose.visible;
            if (!pose.visible) continue;
            // people: solid near the player, the size of a player (physics/MoverBodies.tsx)
            if (Math.hypot(pose.x - me.position.x, pose.z - me.position.z) < FEED_RANGE) feedPush(solid, e.trip.id, pose.x, pose.y, pose.z, RADIUS, HEIGHT);
            e.a.group.position.set(pose.x, pose.y, pose.z);
            e.a.group.rotation.y = pose.yaw;
            e.a.talk(says(e.trip.id, solid.t));
            e.a.update(dt, pose.speed, pose.speed > 0 ? 'walk' : 'idle', 0);
        }
    });

    ctx.onUnmounted(() => { solid.n = 0; for (const e of live.values()) { root.remove(e.a.group); e.a.dispose(); } live.clear(); });
    return () => <primitive object={root} />;
});
