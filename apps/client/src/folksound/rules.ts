// When the townsfolk make a sound, and which: pure, tested (rules.test.ts). FolkSounds.tsx asks
// these ten times a second about the people near the player.

/** What a greeting starts with at a Swedish hour. */
export function greetingAt(hour: number): 'hej.morgon' | 'hej.dag' | 'hej.kvall' | 'hej.natt' {
    return hour >= 5 && hour < 10 ? 'hej.morgon' : hour >= 10 && hour < 17 ? 'hej.dag' : hour >= 17 && hour < 23 ? 'hej.kvall' : 'hej.natt';
}

export type Air = { airTemperature: number; rain: number; snowfall: number; snowCover: number; wind: number; fog: number; cloudCover: number; sunElevation: number };

/** What people say about the weather now, or null when there is nothing to say. The most striking first. */
export function weatherTalk(a: Air): string | null {
    if (a.rain > 0.15) return 'vader.regn';
    if (a.snowfall > 0.2 || (a.snowCover > 0.3 && a.airTemperature < 2)) return 'vader.sno';
    if (a.fog > 0.4) return 'vader.dimma';
    if (a.wind > 10) return 'vader.blasigt';
    if (a.airTemperature < -3) return 'vader.kallt';
    if (a.airTemperature > 20) return 'vader.varmt';
    if (a.cloudCover < 0.35 && a.sunElevation > 3) return 'vader.sol';
    if (a.airTemperature < 8) return 'vader.kyligt';
    if (a.cloudCover > 0.75) return 'vader.gratt';
    return null;
}

/** What somebody says to a player who comes up to them: a greeting by the hour, the weather, a word to them. `u` 0..1. */
export function greetingFor(hour: number, weather: string | null, u: number): string {
    if (hour >= 23 || hour < 5) return u < 0.7 ? 'hej.natt' : 'hej';
    if (weather && u < 0.3) return weather;
    if (u >= 0.3 && u < 0.42) return 'spelare';
    if (u >= 0.42 && u < 0.47) return 'radio';
    return u < 0.75 ? greetingAt(hour) : 'hej';
}

/** Is the point (px, pz) in front of somebody at (x, z) facing (fx, fz), within `deg` either side? */
export function inFront(x: number, z: number, fx: number, fz: number, px: number, pz: number, deg = 70): boolean {
    const dx = px - x, dz = pz - z, d = Math.hypot(dx, dz);
    return d < 0.01 || (dx * fx + dz * fz) / d > Math.cos((deg * Math.PI) / 180);
}

/** A bump: the player (speed m/s) touches somebody `gap` m apart (centre to centre). Hard when they ran. */
export function bump(gap: number, speed: number, touch = 0.75): 'krock' | 'krock.hard' | null {
    if (gap > touch || speed < 0.4) return null;
    return speed > 3.6 ? 'krock.hard' : 'krock';
}

/** Is somebody on a bicycle at (x, z) heading (fx, fz) coming up behind the player at (px, pz), close enough to ring? */
export function ringFor(x: number, z: number, fx: number, fz: number, speed: number, px: number, pz: number, playerFx: number, playerFz: number): boolean {
    if (speed < 2) return false;
    const dx = px - x, dz = pz - z, ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
    if (ahead < 2 || ahead > 9 || side > 1.6) return false;
    // the player walks the same way (or stands): it comes from behind them
    return playerFx * fx + playerFz * fz > -0.3;
}

/** School breaks (Swedish weekday 0 = Monday, minutes since midnight): the yard is full. Preschools are out longer. */
export function schoolOut(kind: 'school' | 'preschool', day: number, min: number): boolean {
    if (day > 4) return false;
    const spans = kind === 'school' ? [[9 * 60 + 30, 9 * 60 + 50], [11 * 60 + 40, 12 * 60 + 30], [14 * 60, 14 * 60 + 20]] : [[9 * 60 + 30, 11 * 60], [14 * 60 + 30, 16 * 60]];
    return spans.some(([a, b]) => min >= a! && min < b!);
}

/** How loud the murmur of a crowd is, 0..1, from how many people are within earshot. */
export const murmur = (people: number) => Math.max(0, Math.min(1, (people - 3) / 12));

/** Small whole-number hash: the same everywhere for the same input. */
export function hash(s: string | number): number {
    let h = 2166136261;
    const t = String(s);
    for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
}

/** Which of `n` voices somebody has, and how high it is (a little each way, so two with one voice differ). */
export function voiceOf(who: string | number, n: number): { voice: number; rate: number } {
    const h = hash(`voice:${who}`);
    return { voice: h % Math.max(1, n), rate: 0.95 + ((h >>> 12) % 1000) / 1000 * 0.1 };
}

/** A dog's size by its owner, and so its bark. */
export const dogOf = (pid: number) => (hash(`dog:${pid}`) % 3 === 0 ? 'hund.stor' : 'hund.liten');

/** Does this car have its radio on, and which station (index of `n`)? About one in five. */
export function carRadio(id: number, n: number): number | null {
    const h = hash(`car:${id}`);
    return n > 0 && h % 5 === 0 ? (h >>> 8) % n : null;
}

/** Remembers when each thing last happened, so nothing repeats too soon. */
export class Cooldown {
    private at = new Map<string, number>();
    /** Whether `key` may happen at `now` (ms), at least `gap` ms after the last time; marks it when it may. */
    take(key: string, now: number, gap: number): boolean {
        const last = this.at.get(key);
        if (last !== undefined && now - last < gap) return false;
        this.at.set(key, now);
        if (this.at.size > 2000) for (const [k, t] of this.at) if (now - t > 600_000) this.at.delete(k);
        return true;
    }
    /** Whether `key` is free at `now`, without marking it. */
    free(key: string, now: number, gap: number): boolean {
        const last = this.at.get(key);
        return last === undefined || now - last >= gap;
    }
}
