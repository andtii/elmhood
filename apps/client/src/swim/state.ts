// What the water is like now and what the player's swimming says on the screen (SwimHud.tsx). The swimming itself is
// swimmer.ts'.
import { signal } from 'sigx';
import { environment } from '../sky/environment.ts';
import { heightAt } from '../world/terrain.ts';
import { shoreNear, waterAt } from '../world/light/state.ts';
import { COLD, REACH, waterTemp } from './rules.ts';
import { DECK_UP, over, upOn } from './jetty.ts';
import { BATHS } from './places.ts';
import { RIM_PUSH, SPRING, bottomAt, inPool, onSpring, outOf, poolLevel, type Pool } from './pool.ts';
import { loadedHalls } from '../hall/found.ts';
import { decksAfloat } from '../boat/riding.ts';
import type { Lake } from './swimmer.ts';

/** The line under the banner: '' none. */
export const swimUi = signal({ line: '', small: '' });

const DECKS = BATHS.flatMap((b) => b.decks);
let day = '', temp = 20;
/** How warm the lakes are today (°C). */
export function lakeTemp(): number {
    if (environment.date !== day) { day = environment.date; temp = waterTemp(day); }
    return temp;
}

/** The pool somebody at (x, y, z) is in or right over, if any. */
export function poolAt(x: number, y: number, z: number): Pool | null {
    for (const h of loadedHalls()) if (h.pool && y < h.ceilingY && inPool(h.pool, x, z)) return h.pool;
    return null;
}

/** The world as a swimmer asks for it: a pool where there is one, else the lakes. */
export const lake: Lake = {
    level: (x, z, y) => { const p = poolAt(x, y, z); return p ? poolLevel(p) : waterAt(x, z); },
    ground: (x, z, y) => { const p = poolAt(x, y, z); return p ? bottomAt(p, x, z) : heightAt(x, z); },
    shore: (x, z, y) => (poolAt(x, y, z) ? null : shoreNear(x, z, heightAt, REACH + 30)),
    deck(x, z, dx, dz, y) {
        const p = poolAt(x, y, z);
        if (p) { const to = outOf(p, x, z, dx, dz); return to && { x: to[0], y: p.y, z: to[1], push: RIM_PUSH }; }
        for (const j of DECKS) {
            const to = Math.hypot(j.x - x, j.z - z) < j.len + 3 ? upOn(j, x, z, dx, dz) : null, l = to && waterAt(x, z);
            if (to && l != null) return { x: to[0], y: l + DECK_UP, z: to[1] };
        }
        for (const { j, top } of decksAfloat()) { const to = upOn(j, x, z, dx, dz); if (to) return { x: to[0], y: top, z: to[1] }; }
        return null;
    },
    over(x, z) {
        for (const { j, top } of decksAfloat()) if (over(j, x, z)) return top;
        const l = DECKS.some((j) => over(j, x, z)) ? waterAt(x, z) : null;
        return l == null ? null : l + DECK_UP;
    },
    // (a pool is warm all year)
    cold: (x, z, y) => lakeTemp() < COLD && !poolAt(x, y, z),
    spring: (x, y, z) => { const p = poolAt(x, y, z); return p && onSpring(p, x, y, z) ? SPRING : 1; },
};

/** The two lines for a swimmer. */
export function swimLines(s: { on: boolean; far: boolean; home: boolean; chill: number }, touch: boolean, first: boolean): [string, string] {
    if (!s.on) return ['', ''];
    if (s.home) return ['Brr! In till land', 'Vattnet är för kallt att bada länge i'];
    if (s.far) return ['Nu är du långt ut', 'Simma in mot land igen'];
    if (s.chill > 0) return ['Brr!', `Vattnet är ${Math.round(lakeTemp())} grader`];
    return first ? ['Du simmar', touch ? 'Hoppa: dyk' : 'Mellanslag: dyk'] : ['', ''];
}
