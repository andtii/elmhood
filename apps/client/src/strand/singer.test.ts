import { beforeEach, expect, test, vi } from 'vitest';

const log: string[] = [];
let now = 0;
const node = { gain: { value: 0 }, pan: { value: 0 }, frequency: { value: 0 }, connect: (to: unknown) => to, disconnect: () => { log.push('out'); } };
vi.mock('../ambience/bus.ts', () => ({ ambienceBus: () => ({ ac: { createGain: () => node, createStereoPanner: () => node, createBiquadFilter: () => node }, outdoors: {} }) }));
vi.mock('../radio/ownMusic.ts', () => ({ takeMusic: () => { log.push('take'); return () => { log.push('back'); }; } }));
vi.mock('../net/clock.ts', () => ({ serverNow: () => now }));
vi.mock('../radio/deck.ts', () => ({ unlockDecks: () => () => {}, Deck: class { el = {}; dispose() { log.push('dispose'); } } }));
vi.mock('../radio/inStep.ts', () => ({
    STEP: 250,
    onDeck: (play: { at: number }) => { log.push(`load ${play.at}`); return { play, el: { paused: true }, stop: () => { log.push('stop'); } }; },
    keepInStep: () => { log.push('keep'); },
}));
const { Singer } = await import('./singer.ts');
const { REST_S, roundAt, SONG_S } = await import('./lido.ts');
beforeEach(() => { log.length = 0; });

test('he plays as one steps in, in the round that is on, and the next one after a rest; the radio gets its turn back as one leaves', () => {
    const at = roundAt(1_800_000_000_000), next = roundAt(at + (SONG_S + 1) * 1000);
    now = at + 60_000;
    const s = new Singer('song.mp3');
    s.tick();
    expect(log).toEqual(['take', `load ${at}`, 'keep']);
    now += 100; s.tick();                    // four times a second
    now += 200; s.tick();
    expect(log.slice(3)).toEqual(['keep']);  // the same round: it isn't begun again
    now = at + (SONG_S + 1) * 1000; s.tick();
    expect(log.slice(4)).toEqual(['stop', `load ${next}`, 'keep']);
    now = next + REST_S * 1000; s.tick();
    expect(log.slice(7)).toEqual(['keep']);
    s.dispose();
    expect(log.slice(8)).toEqual(['back', 'stop', 'dispose', 'out', 'out', 'out']);
});

test('with no song nobody sings, and the radio plays on', () => {
    const s = new Singer('');
    s.tick(); s.dispose();
    expect(log).toEqual([]);
});
