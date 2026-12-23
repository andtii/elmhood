// The tag over the place you look at: its name, what it is and whether it is open ("Kagan",
// "Kafé", "Öppet till 17"). Like the planes' tag it follows something in the world, so it is no
// HUD piece.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { useTimedFrame } from '../meter/timing.ts';
import { Vector3 } from 'three';
import { hoursText, isOpen, placeWord, type TownPlace } from '@elmhood/protocol';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { view } from '../hud/view.ts';
import { searchUi } from '../search/Search.tsx';
import { loadPlaces, places, placeTime, PLACES_OFF } from './store.ts';
import { inHouse, lookedAt } from './fronts.ts';
import { tileData } from '../world/tileIndex.ts';
import { loadedHalls } from '../hall/found.ts';
import { inHall } from '../hall/geom.ts';
import { atTable } from '../games/boards.ts';
import { advPromptShown } from '../adventure/store.ts';
import { myGame } from '../games/state.ts';

const EVERY = 0.2, UP = 3.2;             // seconds between looks; metres above the ground at the door

/** For checks (probe.ts): the tag shown, or ''. */
export const tagProbe = { text: '' };

export const PlaceTag = component((ctx) => {
    if (PLACES_OFF) return () => null;
    const three = useThree();
    loadPlaces();
    const tag = document.createElement('div');
    tag.className = 'place-tag';
    tag.setAttribute('data-hud-free', '');
    tag.style.display = 'none';
    const name = document.createElement('b'), word = document.createElement('span'), hours = document.createElement('small');
    tag.append(name, word, hours);
    document.body.appendChild(tag);

    let shown: TownPlace | null = null, clock = 0;
    const fwd = new Vector3(), at = new Vector3();
    const hide = () => { if (shown) { shown = null; tagProbe.text = ''; tag.style.display = 'none'; } };

    useTimedFrame('butiker', (_, dt) => {
        const cam = three.camera;
        if (!cam) return;
        clock += dt;
        if (clock >= EVERY) {
            clock = 0;
            cam.getWorldDirection(fwd);
            const f = Math.hypot(fwd.x, fwd.z) || 1;
            const { x: mx, y: my, z: mz } = me.position;
            const inside = loadedHalls().some((h) => inHall(h, mx, my + 0.5, mz));
            const p = view.photo || advPromptShown() || searchUi.isOpen() || atTable(myGame()) ? null
                : lookedAt(places.list, mx, mz, cam.position.x, cam.position.z, fwd.x / f, fwd.z / f, inside ? (q) => inHouse(q, mx, mz, tileData.get(q.tile)?.buildings) : undefined);
            const y = p?.door ? heightAt(p.door.x + p.door.nx, p.door.z + p.door.nz) : null;
            if (!p || y === null) hide();
            else {
                const t = placeTime();
                const open = isOpen(p, t), text = hoursText(p, t) + (p.guessed ? ' (ungefär)' : '');
                if (shown !== p || hours.textContent !== text) {
                    name.textContent = p.name;
                    word.textContent = placeWord(p);
                    hours.textContent = text;
                    tag.classList.toggle('open', open);
                    tagProbe.text = `${p.name}: ${text}`;
                }
                at.set(p.door!.x, y + UP, p.door!.z);
                if (!shown) tag.style.display = '';
                shown = p;
            }
        }
        if (!shown) return;
        fwd.copy(at).project(cam);
        if (fwd.z > 1) { tag.style.transform = 'translate(-999px, 0)'; return; }
        // kept inside the window, clear of its top corners
        const x = Math.max(90, Math.min(window.innerWidth - 90, (fwd.x + 1) / 2 * window.innerWidth));
        const y = Math.max(130, Math.min(window.innerHeight - 120, (1 - fwd.y) / 2 * window.innerHeight));
        tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    });

    ctx.onUnmounted(() => { tag.remove(); tagProbe.text = ''; });
    return () => null;
});
