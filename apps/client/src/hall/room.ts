// The inside of a small hall (a pub), for its building.tsx: made when somebody first comes near its
// door, a step at a time (world/slots.ts), and drawn only near. Until then, and from farther off, dark
// panes stand in its windows and doorways (`lid`). Its light goes by the place's opening hours: full
// while it is open, only a few lamps when it is shut, when one can still walk in (AGENTS.md section 18).
import { BufferAttribute, BufferGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { loadPlaces, openNow, places } from '../places/store.ts';
import { me } from '../state.ts';
import { inSlots } from '../world/slots.ts';

/** How light the room is when its place is shut, for a part without colours of its own for that
 *  (`userData.shut`, town-kit's bakeOpenAndShut and shutGlow): what its lamps light, a floor of boards,
 *  what shines by itself, its pictures. */
export const SHUT = { lit: 0.62, floor: 0.62, glow: 0.35, art: 0.45 } as const;
export type RoomKind = keyof typeof SHUT;

/** Drawn within `reach` of the door, and let be until a little farther off, so it doesn't flicker on the line. */
export const roomShows = (distance: number, reach: number, shown: boolean) => distance < (shown ? reach + 6 : reach);

/** A finished part of a room: `picture` for `art`, and `when` for a part not drawn to everybody near
 *  (a cellar: only to somebody who is inside, or about to be). */
export type RoomPart = { picture?: CanvasTexture; when?: (at: { x: number; y: number; z: number }) => boolean };

export type RoomOptions = {
    name: string;
    /** the middle of its way in (world x, z) */
    door: readonly [number, number];
    /** drawn within this far of the door (m) */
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
    const group = new Group(), inside = new Group(), reach = o.reach ?? 40;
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
    const twice: { geometry: BufferGeometry; open: BufferAttribute; shut: BufferAttribute }[] = [], once = new Set<RoomKind>();
    let isOpen: boolean | null = null;
    const some: { mesh: Mesh; when: NonNullable<RoomPart['when']> }[] = [];
    const add = (kind: RoomKind, geometry: BufferGeometry, { picture, when }: RoomPart = {}) => {
        if (picture) { pictures.push(picture); mats[kind].map = picture; }
        const mesh = new Mesh(geometry, mats[kind]), shut = geometry.userData.shut as BufferAttribute | undefined;
        if (shut) twice.push({ geometry, open: geometry.getAttribute('color') as BufferAttribute, shut });
        else once.add(kind);
        isOpen = null;
        mesh.name = `${o.name} ${kind}`;
        if (when) some.push({ mesh, when });
        inside.add(mesh);
    };
    void loadPlaces();
    useTimedFrame('hallar', (_, dt) => {
        if ((wait -= dt) > 0) return;
        wait = 0.3;
        const show = roomShows(Math.hypot(me.position.x - o.door[0], me.position.z - o.door[1]), reach, inside.visible);
        if (show && state === 'none') {
            state = 'making';
            inSlots(o.steps(add).map((s) => () => { if (!gone) s(); })).then(() => { state = 'made'; });
        }
        inside.visible = show && state === 'made';
        lid.visible = !inside.visible;
        if (!inside.visible) return;
        for (const s of some) s.mesh.visible = s.when(me.position);
        const p = places.list.find((q) => q.id === o.place), open = !p || openNow(p);
        if (open === isOpen) return;
        isOpen = open;
        for (const k of once) mats[k].color.setScalar(open ? 1 : SHUT[k]);
        for (const t of twice) t.geometry.setAttribute('color', open ? t.open : t.shut);
    });
    return {
        group,
        dispose() {
            gone = true;
            o.lid.dispose(); lidMat.dispose();
            for (const c of inside.children) (c as Mesh).geometry.dispose();
            for (const m of Object.values(mats)) m.dispose();
            for (const t of pictures) t.dispose();
        },
    };
}
