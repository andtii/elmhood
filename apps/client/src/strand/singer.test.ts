import { beforeEach, expect, test, vi } from 'vitest';

const log: string[] = [];
let ended = () => {};
const node = { gain: { value: 0 }, pan: { value: 0 }, frequency: { value: 0 }, connect: (to: unknown) => to, disconnect: () => { log.push('out'); } };
vi.mock('../ambience/bus.ts', () => ({ ambienceBus: () => ({ ac: { createGain: () => node, createStereoPanner: () => node, createBiquadFilter: () => node }, outdoors: {} }) }));
vi.mock('../radio/ownMusic.ts', () => ({ takeMusic: () => { log.push('take'); return () => { log.push('back'); }; } }));
vi.mock('../radio/deck.ts', () => ({
    unlockDecks: () => () => {},
    Deck: class {
        src = '';
        el = { addEventListener: (_: string, f: () => void) => { ended = f; } };
        load(s: string) { this.src = s; }
        play() { log.push('play'); }
        dispose() { log.push('stop'); }
    },
}));
const { Singer } = await import('./singer.ts');
beforeEach(() => { log.length = 0; });

test('he plays as one comes out, rests, and sings again; the radio gets its turn back as one leaves', () => {
    const s = new Singer('song.mp3');
    s.tick(0);
    expect(log).toEqual(['take', 'play']);
    for (const t of [4, 5, 90]) s.tick(t);
    ended();
    s.tick(91); s.tick(100);
    expect(log).toEqual(['take', 'play']);
    s.tick(106);
    expect(log).toEqual(['take', 'play', 'play']);
    s.dispose();
    expect(log.slice(3)).toEqual(['back', 'stop', 'out', 'out', 'out']);
});

test('with no song nobody sings, and the radio plays on', () => {
    const s = new Singer('');
    s.tick(10); s.dispose();
    expect(log).toEqual([]);
});
