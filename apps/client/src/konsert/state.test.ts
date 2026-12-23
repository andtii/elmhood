// What is said of the concert and shown of it: on the day, over, and called off for the weather, settled an hour before.
import { beforeEach, expect, it, vi } from 'vitest';
import type { RadioManifest } from '@elmhood/protocol';
import radioList from '../../../../town/radio/manifest.json';

const at = { ms: 0 }, sky = { rows: [] as { time: string; data: object }[] };
vi.mock('../net/clock.ts', () => ({ serverNow: () => at.ms }));
vi.mock('../sky/environment.ts', async (real) => ({ ...await real<object>(), forecast: () => ({ timeSeries: sky.rows }), overrides: {} }));
const { radio } = await import('../radio/store.ts');
const { calledOff, crowdDoes, drawsCrowd, konsert, konsertTick, mapText, signText, stageAt } = await import('./state.ts');
const { concertBy, endOf, setList } = await import('./program.ts');
const { fromStage, onStageSpot, STAGE } = await import('./place.ts');
const { me } = await import('../state.ts');

const MIN = 60_000, m = radioList as unknown as RadioManifest;
let week = 0;
/** This test's own Friday: what is called off is settled once for each. */
const friday = () => concertBy(Date.UTC(2027, 0, 6) + week * 7 * 86_400_000);
const row = (ms: number, d: object) => ({ time: new Date(ms).toISOString(), data: { air_temperature: 5, symbol_code: 3, wind_speed: 3, visibility_in_air: 20, ...d } });
beforeEach(() => { week++; radio.manifest = m; sky.rows = []; const p = fromStage(0, 6); me.position.x = p.x; me.position.z = p.z; });

it('a mark on the map only on the day, until it is over', () => {
    const c = friday(), end = endOf(setList(m, c), c);
    expect([c.from - MIN, c.from + MIN, c.at + MIN, end + MIN].map((t) => mapText(t))).toEqual(['', 'I kväll 19:00', 'Spelar nu', '']);
    expect(signText(c.from + MIN).rows).toEqual([['Börjar', '19:00']]);
    expect(signText(end + MIN).rows).toEqual([['Tack för i kväll!', ''], ['Nästa', 'Fre 22 jan']]);
});

it('the line, the song and dancing along', () => {
    const c = friday(), set = setList(m, c);
    at.ms = c.at - 10 * MIN; konsertTick(true);
    expect([konsert.line, konsert.prompt]).toEqual(['Konserten börjar 19:00', '']);
    at.ms = set[1]!.at + 5000; konsertTick(true);
    expect([konsert.line, konsert.small, konsert.prompt]).toEqual([set[1]!.song!.title, set[1]!.song!.artist, 'on']);
    konsertTick(false);
    expect(konsert.prompt).toBe('');
    at.ms = c.from - MIN; konsertTick(true);
    expect(konsert.line).toBe('');
});

it('the crowd comes, dances to the songs and waves when one is over, the same on every page', () => {
    const c = friday(), set = setList(m, c), does = (ms: number) => Array.from({ length: 40 }, (_, i) => crowdDoes(i, ms));
    expect(drawsCrowd(c.at - 60 * MIN)).toBe(null);
    expect(drawsCrowd(c.at - 20 * MIN)).toMatchObject({ start: c.at, end: endOf(set, c) });
    const now = does(set[0]!.at + 1000);
    expect(new Set(now)).toEqual(new Set(['dance', 'idle']));
    expect(does(set[0]!.at + 60_000)).toEqual(now);
    expect(new Set(does(set[0]!.at + set[0]!.dur * 1000 + 100))).toEqual(new Set(['wave']));
});

it('called off in a gale, settled an hour before and not changed after; not for fog', () => {
    const c = friday();
    at.ms = c.at - 3 * 60 * MIN; sky.rows = [row(c.at, { symbol_code: 7, visibility_in_air: 0.3 })];
    expect(calledOff(c)).toBe('');
    sky.rows = [row(c.at, { wind_speed: 14 })];
    expect([calledOff(c), stageAt(c.at + 5 * MIN).what, mapText(at.ms), drawsCrowd(c.at)]).toEqual(['för blåsigt', 'off', '', null]);
    expect(signText(at.ms)).toMatchObject({ name: 'Inställd', rows: [['I kväll: för blåsigt', '']] });
    expect(signText(c.to - MIN).rows[1]![0]).toBe('Nästa');
    sky.rows = [row(c.at, {})];
    expect(calledOff(c)).toBe('');              // the forecast got better in time
    at.ms = c.at - 30 * MIN;
    expect(calledOff(c)).toBe('');
    sky.rows = [row(c.at, { wind_speed: 14 })];
    expect(calledOff(c)).toBe('');              // settled: it is on
    konsertTick(true);
    expect(konsert.line).toBe('Konserten börjar 19:00');
});

it('without the radio\'s songs (?radio=off, no answer) nobody is on stage', () => {
    radio.manifest = null;
    const c = friday();
    expect([stageAt(c.at + 5 * MIN).what, signText(c.from + MIN).rows[0]![1]]).toEqual(['off', '19:00']);
});

it('doesn\'t roll in over somebody', () => {
    expect(onStageSpot(STAGE.x, STAGE.z)).toBe(true);
    const floor = fromStage(0, 4); expect(onStageSpot(floor.x, floor.z)).toBe(false);
});
