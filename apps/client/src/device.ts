// What kind of device this is, decided once at start: how one plays on it (TOUCH, PHONE: controls and layout), and how
// much it can draw (LITE, LITEST: the picture). A choice of what is drawn, how much of it or how far off goes by LITE,
// never by TOUCH: an Xbox has no touch screen and still can't take what a PC does.
import { lightest } from './start/trace.ts';

export type Device = {
    /** a touch-first device: show the on-screen controls */
    touch: boolean;
    /** a phone-sized screen (shortest side under 600 CSS px) */
    phone: boolean;
    /** Edge on an Xbox, if it still says so (#1540) */
    xbox: boolean;
    /** the light picture: fewer pixels, a smaller shadow map, tiles nearer by */
    lite: boolean;
    /** the lightest there is: a phone's budgets */
    litest: boolean;
    /** edges smoothed (four samples a pixel: some 50 MB on the graphics card at 1920 x 1080) */
    smooth: boolean;
    /** the picture's resolution, least and most device pixels a CSS pixel */
    dpr: [number, number];
};
/** What a page can see of its device; `asked`: ?lite=on, ?lite=most or ?lite=off, to try it in any browser, or 'most' after a page that
 *  was thrown away (start/trace.ts). */
export type Signs = { agent: string; coarse: boolean; touchPoints: number; shortSide: number; asked: string | null };

export function deviceOf(s: Signs): Device {
    // iPadOS reports itself as a Mac: tell it apart by its touch points
    const iPad = /Macintosh/.test(s.agent) && s.touchPoints > 1;
    const touch = s.coarse || iPad || /iPhone|iPad|Android/.test(s.agent), phone = touch && s.shortSide < 600;
    // the old Edge there said "Xbox; Xbox One"; nobody has written down what today's says, so this is a guess
    const xbox = /Xbox/.test(s.agent);
    const litest = phone || s.asked === 'most', lite = touch || litest || s.asked === 'on' || (xbox && s.asked !== 'off');
    // retina iPads would otherwise draw 4-5 M pixels a frame; a phone's screen is small, any other gets one a CSS pixel at the lightest
    return { touch, phone, xbox, lite, litest, smooth: touch || !litest, dpr: phone ? [1, 1.5] : litest ? [1, 1] : lite ? [1, 1.25] : [1, 2] };
}

const here = deviceOf({
    agent: navigator.userAgent, touchPoints: navigator.maxTouchPoints,
    coarse: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches,
    // (a worker has no screen)
    shortSide: typeof screen === 'undefined' ? Infinity : Math.min(screen.width, screen.height),
    asked: typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('lite') ?? (lightest ? 'most' : null),
});

/** A touch-first device: show the on-screen controls. */
export const TOUCH = here.touch;
/** A phone-sized screen (shortest side under 600 CSS px). */
export const PHONE = here.phone;
/** The light picture: touch screens, an Xbox. */
export const LITE = here.lite;
/** The lightest picture: phones. */
export const LITEST = here.litest;
/** What the browser calls itself and which picture it got, for a report or a photo of the screen. */
export const deviceLine = () => `${navigator.userAgent.replace(/^Mozilla\/5\.0 |AppleWebKit\/\S+ \(KHTML, like Gecko\) /g, '')} · ${LITEST ? 'lättaste' : LITE ? 'lätta' : 'fulla'} bilden`;
/** Edges are smoothed: not in the lightest picture on a big screen, which is what a page that died there gets next. */
export const SMOOTH = here.smooth;
/** Render resolution cap. */
export const DPR = here.dpr;
