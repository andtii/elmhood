import { beforeEach, expect, it, vi } from 'vitest';

let m: typeof import('./times.ts');
const files = [{ transferSize: 3_000_000 }, { transferSize: 940_000 }, { transferSize: 0 }];
beforeEach(async () => {
    vi.spyOn(performance, 'getEntriesByType').mockReturnValue(files as unknown as PerformanceEntryList);
    vi.resetModules(); m = await import('./times.ts'); });

it('says nothing before anybody is in', () => {
    m.reached('title', 700);
    expect(m.startLine()).toBe('');
});

it('tells each step the first time it came, in the order they came, since Spela', () => {
    m.reached('title', 700); m.pressed(1500); m.pressed(2000);
    m.reached('picture', 4000); m.reached('file', 3000); m.reached('stands', 9250);
    m.reached('press', 9999); m.reached('stands', 9999); m.pressed(9999);
    expect(m.startLine()).toBe('start (s efter Spela): spelets fil 1.00, första bilden 2.00, på marken 7.25; titeln 0.70 s efter att sidan öppnats, Spela 2.00 s; hämtat 3.9 MB till dess');
});

it('an account goes straight in, without the title', () => {
    m.reached('press', 500);
    expect(m.startLine()).toBe('start (s efter Spela): -; Spela 0.50 s; hämtat 0.0 MB till dess');
});
