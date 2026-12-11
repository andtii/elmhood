// What the title screen's painted Älmhult looks like at a moment: the sky's three colours, how
// dark it is (windows and lamps light up), how white the roofs are, where the sun and the moon
// stand over the town. From the same `environment` the game uses (sky/environment.ts), so the
// title shows the hour and the weather it really is in Älmhult. Pure, tested (title.test.ts).

export type SkyInput = {
    sunElevation: number; daylight: number; cloudCover: number; fog: number;
    snowCover: number; snowfall: number; rain: number;
};

export type TitleSky = {
    /** the sky's gradient, top to the horizon */
    top: string; mid: string; low: string;
    /** 0 day .. 1 night: stars */
    night: number;
    /** 0..1: lit windows, street lamps, the train's windows */
    glow: number;
    /** 0..1: snow on roofs, trees and the ground */
    snow: number;
    /** 0..1: how grey the day is (clouds, fog, rain, snow) */
    grey: number;
    /** 0..1: how much the town is shaded towards the night's blue */
    dark: number;
    /** 0..1: daylight (the plane's contrail, the sun's glow) */
    day: number;
};

type RGB = [number, number, number];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const hex = (c: RGB) => '#' + c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
const mix3 = (a: RGB[], b: RGB[], k: number): RGB[] => a.map((c, i) => c.map((v, j) => v + (b[i][j] - v) * k) as RGB);

// the Kuller palette's skies: skymning at night, smörgul and kind at dusk, möckeln by day
const NIGHT = ['#151C36', '#243259', '#34406A'].map(rgb);
const DUSK = ['#3B4A7A', '#D9909A', '#FFC16E'].map(rgb);
const DAY = ['#4D9AC6', '#86C3E0', '#D4EBF3'].map(rgb);
const GREY_DAY = ['#7E8898', '#A4ACB7', '#C8CDD3'].map(rgb);
const GREY_NIGHT = ['#1E2336', '#2A3048', '#373D57'].map(rgb);

export function titleSky(e: SkyInput): TitleSky {
    const day = clamp(e.daylight);
    // dusk is strongest with the sun just under the horizon
    const dusk = clamp(1 - Math.abs(e.sunElevation + 1) / 8);
    const grey = clamp(e.cloudCover * 0.75 + e.fog * 0.7 + e.snowfall * 0.5 + e.rain * 0.5);
    let sky = mix3(NIGHT, DAY, day);
    sky = mix3(sky, DUSK, dusk * 0.8 * (1 - grey * 0.7));
    sky = mix3(sky, mix3(GREY_NIGHT, GREY_DAY, day), grey * 0.85);
    const [top, mid, low] = sky.map(hex);
    return {
        top, mid, low,
        night: clamp((0.5 - day) / 0.5) * (1 - grey * 0.8),
        glow: clamp((0.65 - day) / 0.4),
        snow: clamp(Math.max(e.snowCover * 1.4, e.snowfall > 0.05 ? 0.5 : 0)),
        grey,
        dark: clamp(1 - day) * 0.68,
        day,
    };
}

/** The painted town's colours by day (the Kuller palette and a few of its own). */
export const BASE = {
    red: '#C9503A', yellow: '#F2C14E', white: '#F6EFE4', blue: '#6FB3D2', moss: '#6FA36B', ink: '#2E3A5C', pink: '#F08F86',
    roof: '#4A4E5E', roofred: '#9E3B2C', far: '#6E9886', forest: '#3E6B4E', forest2: '#2F5541', lawn: '#86B66F',
    road: '#5A6178', walk: '#D3CBBB', gravel: '#8E8A84', snow: '#F4F7FB', glass: '#4B5A82', trunk: '#6B4A3A', lake: '#6FB3D2',
    cloud: '#FFFFFF', sign: '#1F5FA8', orange: '#E8772E',
    // the water tower's "Regndans": ochre ribs, rust circles, the dancers' blue
    ochre: '#D8A24E', rust: '#C0623E', rain: '#3D7FD6', mint: '#7CC7B2',
} as const;

/** The night's blue the town is shaded towards. */
const NIGHT_TINT: RGB = [0.30, 0.36, 0.62];

/** Each of BASE as it looks under this sky, as CSS custom properties (`--c-red` …), plus the
 *  windows (`--c-win`: dark glass by day, lit at night). */
export function palette(s: TitleSky): Record<string, string> {
    const low = rgb(s.low), mid = rgb(s.mid);
    const out: Record<string, string> = {};
    for (const [k, h] of Object.entries(BASE)) {
        let c = rgb(h);
        // far things and water take the sky's colour; clouds even more so
        const air = k === 'far' ? 0.4 : k === 'lake' ? 0.45 : k === 'cloud' ? 0.25 + s.grey * 0.3 + s.night * 0.4 : 0;
        c = c.map((v, i) => v + (low[i] * 0.5 + mid[i] * 0.5 - v) * air) as RGB;
        const lum = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15;
        c = c.map((v) => v + (lum - v) * s.grey * 0.3) as RGB;
        c = c.map((v, i) => v + (v * NIGHT_TINT[i] - v) * s.dark) as RGB;
        out[`--c-${k}`] = hex(c);
    }
    const glass = rgb(out['--c-glass']), lit = rgb('#FFB85C');
    out['--c-win'] = hex(glass.map((v, i) => v + (lit[i] - v) * s.glow) as RGB);
    return out;
}

/** Where a body at (elevation, azimuth) stands on the title's sky, in % of the scene: the view
 *  looks south over the town, so east is on the left. The horizon is at 66 %. */
export function skySpot(elevation: number, azimuth: number): { x: number; y: number } {
    return { x: clamp(50 + (azimuth - 180) / 1.5, -10, 110), y: clamp(66 - elevation * 1.5, 4, 80) };
}

/** A word for the weather on the live strip. */
export function weatherWord(e: SkyInput & { airTemperature: number }): string {
    if (e.snowfall > 0.05) return 'snöfall';
    if (e.rain > 0.05) return 'regn';
    if (e.fog > 0.4) return 'dimma';
    if (e.cloudCover > 0.7) return 'mulet';
    if (e.cloudCover > 0.35) return 'halvklart';
    return e.daylight > 0.3 ? 'sol' : 'klart';
}
