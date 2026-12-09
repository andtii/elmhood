import { describe, expect, test } from 'vitest';
import { showBubble, stateTalks, talkFlag } from './talkFlag.ts';

describe('talk flag', () => {
    test('sent only while on air and heard speaking', () => {
        expect(talkFlag({ talking: true, speaking: true, muted: false })).toBe(true);
        expect(talkFlag({ talking: true, speaking: false, muted: false })).toBeUndefined(); // open mic, silent
        expect(talkFlag({ talking: false, speaking: false, muted: false })).toBeUndefined();
        expect(talkFlag({ talking: true, speaking: true, muted: true })).toBeUndefined();
        // left out of the JSON when not talking: nothing extra on the wire
        expect(JSON.stringify({ anim: 'idle', talk: talkFlag({ talking: false, speaking: false, muted: false }) })).toBe('{"anim":"idle"}');
    });
    test('a remote player talks when their latest state says so', () => {
        expect(stateTalks(undefined)).toBe(false);
        expect(stateTalks({ samples: [] })).toBe(false);
        expect(stateTalks({ samples: [{ e: { talk: true } }, { e: {} }] })).toBe(false); // stopped
        expect(stateTalks({ samples: [{ e: {} }, { e: { talk: true } }] })).toBe(true);
    });
    test('the bubble shows when the flag says so even with no audio, never while hiding', () => {
        expect(showBubble(false, true, false)).toBe(true); // no audio reaches us: the flag alone
        expect(showBubble(true, false, false)).toBe(true); // an older client without the flag
        expect(showBubble(false, false, false)).toBe(false);
        expect(showBubble(true, true, true)).toBe(false);
    });
});
