// The arcade (AGENTS.md "Arcade"): the machines tiles declare (town/tiles/<id>/arcade.ts). Only
// their places are here: the machines themselves, their screens and cabinet previews are in scene.ts,
// loaded when the player comes near an arcade and let go when they leave, so the rest of the town
// never pays for them. While one is near its screens run the games' attract loops; walk up to a
// machine and X (or a tap) plays it full screen (ArcadeHud.tsx).
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Group } from 'three';
import { useThree } from '@sigx/three';
import type { GenTile } from '@elmhood/town-kit';
import { timed, useTimedFrame } from '../meter/timing.ts';
import { stepThrough } from '../world/slots.ts';
import { me } from '../state.ts';
import { serverNow } from '../net/clock.ts';
import { environment } from '../sky/environment.ts';
import { TOUCH } from '../device.ts';
import { tileData } from '../world/tileIndex.ts';
import { addLamps, removeLamps } from '../sky/lamps.ts';
import { machineInReach } from './reach.ts';
import { PROBE } from '../physics/debug.ts';
import { arcadePress, arcadeSpot, arcadeUi } from './store.ts';
import type { Arcade as Hall, ArcadeModule } from './types.ts';
import type { Scene } from './scene.ts';
import { followTop } from './top.ts';
import { yawOf } from './crew.ts';
import { offerSeats, withdrawSeats } from '../seats/state.ts';
import { sitting } from '../seats/sitting.ts';
import { otherOn } from '../seats/others.ts';
import { hallUi } from '../hall/notes.ts';
import { tellRoom } from '../hall/shown.ts';
import { arcadeShows, DROP, LOAD, sightOf } from './shown.ts';
import type { NamedSeat } from '../seats/types.ts';
import { watched } from '../version/watch.ts';

const modules = import.meta.glob<ArcadeModule['arcade']>('../../../../town/tiles/*/arcade.ts', { import: 'arcade', eager: true });
/** Each tile's arcade maker, by tile id. */
export const arcadesByTile = new Map<string, ArcadeModule['arcade']>();
for (const [p, f] of Object.entries(modules)) arcadesByTile.set(p.match(/tiles\/([^/]+)\/arcade\.ts$/)?.[1] ?? '', f);


type Scenes = typeof import('./scene.ts');
/** `failed`: making its scene threw, so it isn't tried again (fetching its code is, as before). */
type Built = { id: string; hall: Hall; scene: Scene | null; loading: boolean; failed?: boolean; shown: boolean; floor: number; quiet: () => void };

/** The arcade's stools and sofas are seats for players too (seats/): a guest on one makes it taken,
 *  and no guest comes to one a player sits on. */
function offerHallSeats(id: string, hall: Hall, people: { seated(): Set<number>; playerOn: (spot: number) => boolean }) {
    const spots = hall.crew?.spots ?? [];
    const seats: NamedSeat[] = [];
    spots.forEach((s, i) => { if (s.y > 0) seats.push({ key: `room/${hall.id}/${i}`, x: s.x, z: s.z, y: s.floor, h: s.y, yaw: yawOf(s.fx, s.fz) }); });
    const index = (key: string) => Number(key.slice(key.lastIndexOf('/') + 1));
    offerSeats(`arcade-${id}`, seats, (key) => key.startsWith(`room/${hall.id}/`) && people.seated().has(index(key)));
    people.playerOn = (spot) => {
        const s = seats.find((q) => q.key === `room/${hall.id}/${spot}`);
        return !!s && (sitting.seat?.key === s.key || otherOn(s.key));
    };
}

export const Arcade = component((ctx) => {
    const st = ctx.signal({ v: 0 });
    const three = useThree();
    const root = new Group();
    root.name = 'arcade';
    const seen = new Set<string>();
    const halls: Built[] = [];
    let mod: Scenes | null = null, gone = false;

    function load(b: Built) {
        b.loading = true;
        watched(() => import('./scene.ts'))().then(async (m) => {
            mod = m;
            // a part a step (world/slots.ts): the machines, the screens' first pictures, the meshes
            let made: Scene | null = null, ok = false;
            try {
                ok = await stepThrough((function* () { made = yield* m.sceneParts(b.hall); })(), () => gone || !!b.scene, (f) => timed('arcade', f, b.id));
            } catch (e) {
                b.loading = false; b.failed = true;
                console.warn('arcade: could not make its machines', e);
                return;
            }
            b.loading = false;
            const sc = made as Scene | null;
            if (!ok || gone || b.scene || !sc) { sc?.dispose(); return; }
            b.scene = sc;
            b.scene.root.visible = b.shown;
            root.add(b.scene.root);
            offerHallSeats(b.id, b.hall, b.scene.people);
            // the glow of the screens on the floor in front of the machines, at night
            addLamps(`arcade-${b.id}`, b.hall.machines.filter((_, i) => i % 2 === 0).map((mc) => ({ x: mc.x + mc.fx * 0.8, z: mc.z + mc.fz * 0.8, y: mc.y + 2.2, r: 4.5, k: 0.5 })));
            followTop(true);
            st.v++;
        }, (e) => { b.loading = false; console.warn('arcade: could not load its machines', e); });
    }
    function drop(b: Built) {
        if (!b.scene) return;
        root.remove(b.scene.root);
        b.scene.dispose();
        b.scene = null;
        removeLamps(`arcade-${b.id}`);
        withdrawSeats(`arcade-${b.id}`);
        if (!halls.some((h) => h.scene)) followTop(false);
        st.v++;
    }

    if (PROBE) (window as unknown as { __arcade: unknown }).__arcade = { ui: arcadeUi, built: halls, atlas: () => halls.find((b) => b.scene)?.scene!.screens.sheet().toDataURL(), people: () => halls.find((b) => b.scene)?.scene!.people.count ?? 0 };

    let lookIn = 0;
    useTimedFrame('arcade', (_, dt) => {
        for (const [id, fn] of arcadesByTile) {
            if (seen.has(id) || !tileData.has(id)) continue;
            seen.add(id);
            const h = fn(tileData.get(id) as GenTile);
            if (!h) continue;
            const b: Built = { id, hall: h, scene: null, loading: false, shown: false, floor: Math.min(...h.machines.map((m) => m.y)), quiet: () => {} };
            // a table game standing in it (hall/shown.ts) is drawn and offered only with it
            b.quiet = tellRoom(h.name, () => b.shown);
            halls.push(b);
        }
        if (!halls.length) return;
        const px = me.position.x, py = me.position.y, pz = me.position.z;
        // the nearest arcade; drawn only where one can look into it (shown.ts), its machines made a
        // step before and let go far off
        let nearest = Infinity, here: Built | null = null;
        for (const b of halls) {
            const d = Math.hypot(px - b.hall.near.x, pz - b.hall.near.z) - b.hall.near.r;
            if (d < nearest) { nearest = d; here = b; }
            const at = sightOf(b.hall.door, b.floor, px, py, pz, hallUi.hall === b.hall.name || arcadeUi.open);
            const shown = arcadeShows(at, b.shown);
            if (shown !== b.shown) { b.shown = shown; if (b.scene) b.scene.root.visible = shown; }
            if (!b.scene && !b.loading && !b.failed && arcadeShows(at, false, LOAD)) load(b);
            else if (b.scene && !at.inside && at.distance > DROP) drop(b);
        }
        const inside = nearest < -b0(here);
        if (arcadeUi.inside !== inside) arcadeUi.inside = inside;
        // the screens: a game near the player many times a second, one farther off seldom; nothing
        // while it isn't drawn or a game is open full screen
        const scene = here?.scene;
        if (scene && here!.shown && !arcadeUi.open) {
            const near = new Map<string, number>();
            for (const s of scene.shownAt) { const d = Math.hypot(px - s.x, pz - s.z); if (d < (near.get(s.game) ?? Infinity)) near.set(s.game, d); }
            const slow = TOUCH ? 2 : 1;
            scene.screens.update(dt, (id) => { const d = near.get(id) ?? 99; return slow * (!inside ? 0.5 : d < 9 ? 1 / 24 : d < 22 ? 1 / 10 : 1 / 4); });
            scene.people.update(Math.min(dt, 0.1), serverNow() / 1000, environment.hour, environment.weekday, three.camera ?? null, px, py, pz);
        }
        lookIn -= dt;
        if (lookIn <= 0) {
            lookIn = 0.12;
            const m = scene && mod && nearest < 0 && !arcadeUi.open ? machineInReach(here!.hall.machines, px, py, pz, me.yaw) : null;
            const id = m?.id ?? '', game = m?.game ?? '';
            if (arcadeUi.near !== id) arcadeUi.near = id;
            if (m && !arcadeUi.open) Object.assign(arcadeSpot, { machine: `${here!.hall.id}:${m.id}`, x: m.x, z: m.z, seats: mod?.seatsOf(m.game) ?? 1 });
            if (arcadeUi.game !== game && (game || !arcadeUi.open)) {
                arcadeUi.game = game;
                const t = mod?.titleOf(game);
                arcadeUi.title = t?.title ?? ''; arcadeUi.tag = t?.tag ?? '';
            }
        }
        if (arcadePress.pressed) {
            arcadePress.pressed = false;
            if (arcadeUi.near && arcadeUi.game) arcadeUi.open = true;
        }
    });
    /** How far inside the circle counts as inside the arcade (its walls are near its edge). */
    function b0(b: Built | null) { return b ? Math.min(10, b.hall.near.r * 0.2) : 0; }

    ctx.onUnmounted(() => {
        gone = true;
        for (const b of halls) { drop(b); b.quiet(); }
        arcadeUi.open = false; arcadeUi.near = '';
    });

    return () => {
        void st.v;
        return (
            <group>
                <primitive object={root} />
                {halls.filter((b) => b.scene).map((b) => <Collider key={b.id} shape="trimesh" args={[b.scene!.collider.vertices, b.scene!.collider.indices]} />)}
            </group>
        );
    };
});
