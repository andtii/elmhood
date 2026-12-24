// The inside of a small hall (a pub), for its building.tsx: made when somebody first comes near its
// door, a step at a time (world/slots.ts), and drawn only where one can look into it: to those inside,
// from before its front, and a shut one only right by the door. Else dark panes stand in its windows
// and doorways (`lid`). Its light goes by the place's opening hours: full while it is open, only a few
// lamps when it is shut, when one can still walk in (AGENTS.md section 18). By day the light of the sky comes in
// through the same panes (windowLight.ts).
import { BufferAttribute, BufferGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { loadPlaces, openNow, places } from '../places/store.ts';
import { me } from '../state.ts';
import { hallUi } from './notes.ts';
import { tellRoom } from './shown.ts';
import { inSlots } from '../world/slots.ts';
import { environment } from '../sky/environment.ts';
import { addDay, dayStep, skyThrough, windowsOf } from './windowLight.ts';

/** How light the room is when its place is shut, for a part without colours of its own for that
 *  (`userData.shut`, town-kit's bakeOpenAndShut and shutGlow): what its lamps light, a floor of boards,
 *  what shines by itself, its pictures. */
export const SHUT = { lit: 0.62, floor: 0.62, glow: 0.35, art: 0.45 } as const;
export type RoomKind = keyof typeof SHUT;

/** How near its door (m) a shut room is drawn: from farther off its windows are dark, and it costs the street nothing. */
export const SHUT_REACH = 7;

/** Where the player is, seen from a room: how far from its door, how far out in front of its front (m,
 *  negative behind it), whether inside it, and whether its place is open. */
export type RoomSight = { distance: number; front: number; inside: boolean; open: boolean };

/** Whether the room is drawn: to everybody in it; from outside only before its front (a step's
 *  margin in the doorway), within `reach` of an open one's door and SHUT_REACH of a shut one's.
 *  One that is `shown` is let be until a little farther off, so it doesn't flicker on the line. */
export function roomShows(at: RoomSight, reach: number, shown: boolean): boolean {
    if (at.inside) return true;
    if (at.front < -1.5) return false;
    const r = at.open ? reach : Math.min(reach, SHUT_REACH);
    return at.distance < (shown ? r * 1.15 : r);
}

/** A finished part of a room: `picture` for `art`, and `when` for a part not drawn to everybody near
 *  (a cellar: only to somebody who is inside, or about to be). */
export type RoomPart = { picture?: CanvasTexture; when?: (at: { x: number; y: number; z: number }) => boolean };

export type RoomOptions = {
    name: string;
    /** the halls it is the inside of, by name (the tile's halls.ts): `name`'s alone when left out */
    halls?: readonly string[];
    /** the middle of its way in (world x, z) */
    door: readonly [number, number];
    /** the horizontal unit vector out of its front (world x, z) */
    out: readonly [number, number];
    /** drawn within this far of the door while its place is open (m) */
    reach?: number;
    /** the place (town/places.gen.json) whose opening hours its light follows */
    place: string;
    /** dark panes for its windows and doorways while it isn't drawn */
    lid: BufferGeometry;
    /** the steps that make it; each hands over what it has finished (`art`: pictures from one texture) */
    steps: (add: (kind: RoomKind, geometry: BufferGeometry, part?: RoomPart) => void) => (() => void)[];
};

/** Call in a component's setup: the group to draw, and what to call when the building goes. */
export function useRoom(o: RoomOptions): { group: Group; dispose(): void } {
    const group = new Group(), inside = new Group(), reach = o.reach ?? 40, halls = o.halls ?? [o.name];
    group.name = o.name;
    const lidMat = new MeshBasicMaterial({ color: '#15171a' }), lid = new Mesh(o.lid, lidMat);
    const mats: Record<RoomKind, MeshBasicMaterial> = {
        lit: new MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
        floor: new MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
        glow: new MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
        art: new MeshBasicMaterial({ toneMapped: false }),
    };
    inside.visible = false;
    group.add(lid, inside);
    const pictures: CanvasTexture[] = [];
    let state: 'none' | 'making' | 'made' = 'none', gone = false, wait = Math.random() * 0.3;
    // the parts with colours for both, the kinds dimmed as a whole, and what the room shows now
    // (`by`: the day through the windows, the colours it is added to, and what they make together now)
    type Twice = { geometry: BufferGeometry; open: BufferAttribute; shut: BufferAttribute; by: { day: Float32Array; open: BufferAttribute; shut: BufferAttribute; now: BufferAttribute } | null };
    const twice: Twice[] = [], once = new Set<RoomKind>(), windows = windowsOf(o.lid, o.out);
    let isOpen: boolean | null = null, isDay = 0;
    const some: { mesh: Mesh; when: NonNullable<RoomPart['when']> }[] = [];
    const later: (() => void)[] = [];
    const add = (kind: RoomKind, geometry: BufferGeometry, { picture, when }: RoomPart = {}) => {
        if (picture) { pictures.push(picture); mats[kind].map = picture; }
        const mesh = new Mesh(geometry, mats[kind]), shut = geometry.userData.shut as BufferAttribute | undefined;
        if (shut) {
            const t: Twice = { geometry, open: geometry.getAttribute('color') as BufferAttribute, shut, by: null }, bare = geometry.userData.bare as BufferAttribute | undefined;
            delete geometry.userData.bare;
            twice.push(t);
            // (no day in a cellar)
            if (bare && !when) {
                const open = t.open.clone(), own = shut.clone();
                later.push(() => { t.by = { day: skyThrough(geometry, bare, windows), open, shut: own, now: open.clone() }; });
            }
        } else once.add(kind);
        isOpen = null;
        mesh.name = `${o.name} ${kind}`;
        if (when) some.push({ mesh, when });
        inside.add(mesh);
    };
    void loadPlaces();
    // the first hall is seen from the street too; another (a cellar) only by those in it
    const quiet = halls.map((h) => tellRoom(h, () => inside.visible && (h === halls[0] || hallUi.hall === h)));
    useTimedFrame('hallar', (_, dt) => {
        if ((wait -= dt) > 0) return;
        wait = 0.3;
        const p = places.list.find((q) => q.id === o.place), open = !p || openNow(p);
        const dx = me.position.x - o.door[0], dz = me.position.z - o.door[1];
        const at = { distance: Math.hypot(dx, dz), front: dx * o.out[0] + dz * o.out[1], inside: halls.includes(hallUi.hall), open };
        const show = roomShows(at, reach, inside.visible);
        // a shut one is made a little before it shows
        if (state === 'none' && (show || roomShows({ ...at, distance: at.distance / 2 }, SHUT_REACH, false))) {
            state = 'making';
            const run = (steps: (() => void)[]) => inSlots(steps.map((s) => () => { if (!gone) s(); }));
            run(o.steps(add)).then(() => run(later)).then(() => { state = 'made'; });
        }
        inside.visible = show && state === 'made';
        lid.visible = !inside.visible;
        if (!inside.visible) return;
        for (const s of some) s.mesh.visible = s.when(me.position);
        const day = dayStep(environment.daylight);
        if (open === isOpen && day === isDay) return;
        isOpen = open; isDay = day;
        for (const k of once) mats[k].color.setScalar(open ? 1 : SHUT[k]);
        for (const t of twice) {
            const { by } = t, k = open ? 'open' : 'shut';
            t.geometry.setAttribute('color', by && day ? addDay(by[k], by.day, day, by.now) : t[k]);
        }
    });
    return {
        group,
        dispose() {
            gone = true;
            for (const q of quiet) q();
            o.lid.dispose(); lidMat.dispose();
            for (const c of inside.children) (c as Mesh).geometry.dispose();
            for (const m of Object.values(mats)) m.dispose();
            for (const t of pictures) t.dispose();
        },
    };
}
