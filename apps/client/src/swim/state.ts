// What the water is like now and what the player's swimming says on the screen (SwimHud.tsx). The swimming itself is
// swimmer.ts'.
import { btn, type By } from '../input/playing.ts';
import { signal } from 'sigx';
import { surfaceAt } from '../world/water/surface.ts';
import { environment } from '../sky/environment.ts';
import { heightAt } from '../world/terrain.ts';
import { shoreNear, waterAt } from '../world/light/state.ts';
import { AIR } from './dive.ts';
import { COLD, REACH, waterTemp } from './rules.ts';
import { DECK_UP, over, upOn } from './jetty.ts';
import { BATHS } from './places.ts';
import { RIM_PUSH, SPRING, bottomAt, inPool, onSpring, outOf, poolLevel, type Pool } from './pool.ts';
import { loadedHalls } from '../hall/found.ts';
import { decksAfloat } from '../boat/riding.ts';
import type { Lake, Swimmer } from './swimmer.ts';

/** The last local impact, for the spray. Remote impacts use their last two positions. */
export const entry = { speed: 0 };

/** The line under the banner: '' none. */
export const swimUi = signal({ line: '', small: '', swimming: false, down: false, air: AIR, offer: false, suit: false });

const DECKS = BATHS.flatMap((b) => b.decks);
let day = '', temp = 20, coldLine = '';
/** How warm the lakes are today (°C). */
export function lakeTemp(): number {
    if (environment.date !== day) { day = environment.date; temp = waterTemp(day); coldLine = `Vattnet är ${Math.round(temp)} grader`; }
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
    wave: (x, z, seconds, depth, level) => poolAt(x, level, z) ? 0 : surfaceAt(x, z, seconds, depth, level),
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

/** Loan a suit on shore or on a jetty. Return it when leaving the beach. */
export function atBath(x: number, z: number, radius: number) {
    for (let i = 0; i < DECKS.length; i++) {
        const j = DECKS[i]!;
        if (Math.hypot(j.x - x, j.z - z) < j.len + radius && over(j, x, z, radius)) return true;
    }
    return false;
}

/** Change only the text that changes, including one update per second of air. */
function lines(line: string, small: string) {
    if (swimUi.line !== line) swimUi.line = line;
    if (swimUi.small !== small) swimUi.small = small;
}

export function swimLines(s: Swimmer, by: By, first: boolean) {
    if (!s.on && !swimUi.swimming) return;
    if (swimUi.swimming !== s.on) swimUi.swimming = s.on;
    if (swimUi.down !== s.dive.down) swimUi.down = s.dive.down;
    const air = s.on ? Math.ceil(s.dive.air) : AIR;
    if (swimUi.air !== air) swimUi.air = air;
    if (!s.on) return lines('', '');
    if (s.home) return lines('Brr! In till land', 'Vattnet är för kallt att bada länge i');
    if (s.far) return lines('Nu är du långt ut', 'Simma in mot land igen');
    if (s.dive.down) return lines(s.chill ? 'Brr!' : '', { touch: 'Titta dit du vill simma', keys: 'Titta dit du vill simma · Mellanslag upp', pad: `Titta dit du vill simma · ${btn('A')} upp` }[by]);
    if (s.chill > 0) return lines('Brr!', coldLine);
    if (first) return lines('Du simmar', { touch: 'Håll Dyk för att gå djupare', keys: 'Mellanslag för att dyka', pad: `${btn('A')} för att dyka` }[by]);
    lines('', '');
}
