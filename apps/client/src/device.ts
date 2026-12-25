// What kind of device this is, decided once at start: how one plays on it (TOUCH, PHONE: controls and layout), and how
// much it can draw (LITE, LITEST: the picture). A choice of what is drawn, how much of it or how far off goes by LITE,
// never by TOUCH: an Xbox has no touch screen and still can't take what a PC does.
// Whether it is touch-first is worked out in deviceKind.ts.
import { isCar, touchDevice, touchFirst, touchParam, type TouchSigns } from './deviceKind.ts';
import { lightest } from './start/trace.ts';
import { load, save } from './storage.ts';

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
export type Signs = TouchSigns & { shortSide: number; asked: string | null };

export function deviceOf(s: Signs): Device {
    // the controls go by what was chosen (?touch=), the picture by what the device is: a phone draws no more for a choice
    const is = touchDevice(s), small = is && s.shortSide < 600;
    const touch = touchFirst(s), phone = touch && s.shortSide < 600;
    // the old Edge there said "Xbox; Xbox One"; nobody has written down what today's says, so this is a guess
    const xbox = /Xbox/.test(s.agent);
    const litest = small || s.asked === 'most', lite = is || litest || s.asked === 'on' || (xbox && s.asked !== 'off');
    // retina iPads would otherwise draw 4-5 M pixels a frame; a phone's screen is small, any other gets one a CSS pixel at the lightest
    return { touch, phone, xbox, lite, litest, smooth: is || !litest, dpr: small ? [1, 1.5] : litest ? [1, 1] : lite ? [1, 1.25] : [1, 2] };
}

const KEY = 'elmhood:touch', param = typeof location === 'undefined' ? undefined : touchParam(location.search);
if (param !== undefined) save(KEY, param);

const here = deviceOf({
    agent: navigator.userAgent, touchPoints: navigator.maxTouchPoints,
    coarse: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches,
    // (a worker has no screen)
    shortSide: typeof screen === 'undefined' ? Infinity : Math.min(screen.width, screen.height),
    asked: typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('lite') ?? (lightest ? 'most' : null),
    choice: load(KEY),
});

/** A touch-first device: show the on-screen controls. */
export const TOUCH = here.touch;
// the CSS for touch-first devices goes by this class, not by (pointer: coarse), which a car's screen doesn't say
if (TOUCH && typeof document !== 'undefined') document.documentElement.classList.add('touch-first');
/** A car's screen: its browser may give a finger as a mouse, so the touch controls take that too. */
export const CAR_SCREEN = TOUCH && isCar(navigator.userAgent);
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
