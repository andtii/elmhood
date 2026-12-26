// What each kind of device gets (device.ts): the light picture is a name of its own, and whoever had a picture keeps it.
import { describe, expect, it } from 'vitest';
import { deviceOf, type Signs } from './device.ts';

const UA = {
    pc: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
    mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',
    iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
    android: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
    // the old Edge's words on an Xbox (Chrome DevTools' list, 2019) with today's Edge's: what today's says is not known
    xbox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox One) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
    tesla: 'Mozilla/5.0 (X11; GNU/Linux) AppleWebKit/537.36 (KHTML, like Gecko) Chromium/108.0.5359.215 Chrome/108.0.5359.215 Safari/537.36 Tesla/2024.44.25.2',
};
const signs = (agent: string, o: Partial<Signs> = {}): Signs => ({ agent, coarse: false, touchPoints: 0, shortSide: 1080, asked: null, ...o });

/** TOUCH, PHONE and DPR as they were worked out while they chose the picture too. */
const before = (s: Signs) => {
    const touch = s.coarse || (/Macintosh/.test(s.agent) && s.touchPoints > 1) || /iPhone|iPad|Android/.test(s.agent), phone = touch && s.shortSide < 600;
    return { touch, phone, dpr: touch ? [1, phone ? 1.5 : 1.25] : [1, 2] };
};
const KNOWN: [string, Signs][] = [
    ['a PC', signs(UA.pc)], ['a PC with a touch screen too', signs(UA.pc, { touchPoints: 10 })], ['a small PC', signs(UA.pc, { shortSide: 500 })], ['a Mac', signs(UA.mac)],
    ['an iPad', signs(UA.mac, { coarse: true, touchPoints: 5, shortSide: 820 })], ['an iPad with a mouse', signs(UA.mac, { touchPoints: 5, shortSide: 820 })],
    ['an iPhone', signs(UA.iphone, { coarse: true, touchPoints: 5, shortSide: 390 })], ['an Android phone', signs(UA.android, { coarse: true, touchPoints: 5, shortSide: 412 })],
];

describe('the picture', () => {
    it.each(KNOWN)('of %s is what it was: light where it was touch, lightest where it was a phone', (_, s) => {
        const d = deviceOf(s), was = before(s);
        expect([d.touch, d.phone, d.dpr]).toEqual([was.touch, was.phone, was.dpr]);
        expect([d.lite, d.litest, d.smooth]).toEqual([was.touch, was.phone, true]);
    });
    it('of an Xbox is the light one, without the touch controls', () => {
        expect(deviceOf(signs(UA.xbox))).toMatchObject({ touch: false, phone: false, xbox: true, lite: true, litest: false, smooth: true, dpr: [1, 1.25] });
    });
    it('is the one asked for in the address, in any browser', () => {
        expect(deviceOf(signs(UA.pc, { asked: 'on' }))).toMatchObject({ touch: false, lite: true, litest: false });
        expect(deviceOf(signs(UA.pc, { asked: 'most' }))).toMatchObject({ touch: false, phone: false, lite: true, litest: true, smooth: false, dpr: [1, 1] });
        expect(deviceOf(signs(UA.xbox, { asked: 'off' }))).toMatchObject({ lite: false, dpr: [1, 2] });
        // a touch screen never gets more than it can take
        expect(deviceOf(signs(UA.iphone, { coarse: true, shortSide: 390, asked: 'off' }))).toMatchObject({ lite: true, litest: true });
    });
    it("on a car's screen is an iPad's, with the touch controls", () => {
        expect(deviceOf(signs(UA.tesla))).toMatchObject({ touch: true, phone: false, lite: true, litest: false, smooth: true, dpr: [1, 1.25] });
    });
    it('goes by the device, not by the controls chosen for it', () => {
        expect(deviceOf(signs(UA.iphone, { coarse: true, shortSide: 390, choice: 'off' }))).toMatchObject({ touch: false, phone: false, lite: true, litest: true, dpr: [1, 1.5] });
        expect(deviceOf(signs(UA.pc, { choice: 'on' }))).toMatchObject({ touch: true, phone: false, lite: false, litest: false, dpr: [1, 2] });
    });
});
