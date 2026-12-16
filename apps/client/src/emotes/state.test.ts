import { describe, expect, it } from 'vitest';
import { EMOTES, HERO_EMOTE, emoteSeconds, emotes, isEmote, pick, takePicked, toggleWheel, wheelEmotes } from './state.ts';
import { HERO_DAY_END } from '../heroes/day.ts';

describe('emotes', () => {
    it('offers wave, dance, fart and beer, in that order', () => {
        expect(EMOTES.map((e) => e.label)).toEqual(['Vinka', 'Dansa', 'Fisa', 'Dricka en öl']);
        for (const e of EMOTES) expect(emoteSeconds(e.id)).toBeGreaterThan(1);
    });
    it('adds the hero emote to the wheel only while hjältedagen lasts', () => {
        expect(wheelEmotes(HERO_DAY_END - 60_000).map((e) => e.id)).toEqual(['wave', 'dance', 'fart', 'beer', 'iron']);
        expect(wheelEmotes(HERO_DAY_END + 60_000)).toEqual(EMOTES);
        expect(isEmote('iron')).toBe(true);
        expect(emoteSeconds(HERO_EMOTE.id)).toBeGreaterThan(3);
    });
    it('knows which anims are emotes', () => {
        expect(isEmote('dance')).toBe(true);
        expect(isEmote('walk')).toBe(false);
    });
    it('picking closes the wheel and is taken once', () => {
        toggleWheel(true);
        expect(emotes.open).toBe(true);
        pick('beer');
        expect(emotes.open).toBe(false);
        expect(takePicked()).toBe('beer');
        expect(takePicked()).toBe(null);
    });
    it('toggles open and shut', () => {
        toggleWheel(); expect(emotes.open).toBe(true);
        toggleWheel(); expect(emotes.open).toBe(false);
    });
});
