// No weather for what is on out of doors, and the Swedish day and minute it goes by.
import { expect, it } from 'vitest';
import { LIMITS } from '../balloon/flight.ts';
import { badWeather, dayMin, momentOf, weekdayOf } from './badWeather.ts';

const T0 = Date.UTC(2027, 1, 6, 12);

it('the balloon stays down in a gale, heavy rain, thunder and fog, by the forecast', () => {
    const row = (d: object, h = 0) => ({ time: new Date(T0 + h * 3_600_000).toISOString(), data: { air_temperature: 3, symbol_code: 3, wind_speed: 4, visibility_in_air: 30, ...d } });
    expect(badWeather([row({})], T0, LIMITS)).toBe('');
    expect(badWeather([row({ wind_speed: 10 })], T0, LIMITS)).toBe('för blåsigt');
    expect(badWeather([row({ precipitation_amount_mean: 2 }, 1)], T0, LIMITS)).toBe('för mycket regn');
    expect(badWeather([row({ symbol_code: 11 })], T0, LIMITS)).toBe('åska');
    expect(badWeather([row({ visibility_in_air: 0.4 })], T0, LIMITS)).toBe('dimma');
    expect(badWeather([row({ wind_speed: 20 }, 3)], T0, LIMITS)).toBe('');
    expect(badWeather([], T0, LIMITS)).toBe('');
});

it('fog stops only what it is said to stop', () => {
    const fog = [{ time: new Date(T0).toISOString(), data: { air_temperature: 3, symbol_code: 7, wind_speed: 1, visibility_in_air: 0.3 } }];
    expect([badWeather(fog, T0, LIMITS), badWeather(fog, T0, { ...LIMITS, fog: false })]).toEqual(['dimma', '']);
});
it('a day and minute and back, over the change to summer time', () => {
    for (const at of [Date.UTC(2027, 2, 26, 18), Date.UTC(2027, 3, 2, 17), Date.UTC(2026, 11, 25, 18)]) {
        const { day, min } = dayMin(at);
        expect([weekdayOf(day), min, momentOf(day, min)]).toEqual([4, 1140, at]);
    }
});
