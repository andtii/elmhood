// What the light is like for a sun height, a moon and a weather: the colours of the sky, the sun's
// or the moon's light, the light from all round, the fog. Pure and tested: Sky.tsx applies it.
//
// Sky and fog colours are what you see on screen (the dome is not tone mapped); night is dark
// blue and as bright as it has to be to find your way, not as dark as it really is.
import { Color } from 'three';

/** Colours at sun heights (degrees): straight up, along the horizon, near the sun; overcast up and along. */
const SKY: [h: number, zenith: string, horizon: string, glow: string, glowK: number, greyUp: string, greyAlong: string][] = [
    [-16, '#070d1b', '#121d33', '#24365c', 0, '#10151f', '#1a212e'],
    // (a June midnight: the sun is no lower than this, and the north stays pale)
    [-9, '#11244a', '#304a70', '#8fa3ac', 0.75, '#18202d', '#2a3443'],
    [-5, '#16305a', '#4d5f86', '#b06a5a', 0.7, '#242d3c', '#3a4453'],
    [-2, '#28497c', '#93899c', '#e88a52', 0.95, '#3f4a59', '#5b6672'],
    [1, '#3c6ba5', '#d3b49c', '#ffa860', 1, '#5e6975', '#7f8890'],
    [6, '#4b82bf', '#d2cfc4', '#ffcf92', 0.7, '#808b96', '#a3abb0'],
    [15, '#4788c9', '#c3d7e5', '#fff0d2', 0.4, '#929da7', '#bac2c7'],
    [40, '#3d7ec6', '#bcd7eb', '#ffffff', 0.3, '#9ba6b0', '#c8cfd3'],
];
/** The sun's own colour at its height. */
const SUN: [h: number, colour: string][] = [[-1, '#ff6a2a'], [2, '#ff9a55'], [7, '#ffcf98'], [16, '#ffe8c6'], [35, '#fff1dc']];
const MOONLIGHT = new Color('#9fb6e6');
/** A full moon's strength, high up in a clear sky: about as much on what faces it as comes from all round, so that its shadows show on snow. */
const MOON = 1.8;

type Row = { h: number; zenith: Color; horizon: Color; glow: Color; glowK: number; greyUp: Color; greyAlong: Color };
const rows: Row[] = SKY.map(([h, z, o, g, k, u, a]) => ({ h, zenith: new Color(z), horizon: new Color(o), glow: new Color(g), glowK: k, greyUp: new Color(u), greyAlong: new Color(a) }));
const suns = SUN.map(([h, c]) => ({ h, c: new Color(c) }));

const clamp = (v: number) => Math.max(0, Math.min(1, v));
export const smooth = (v: number, a: number, b: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export type LightIn = {
    /** degrees above the horizon */
    sun: number; moon: number;
    /** 0..1 */
    moonLit: number; cloud: number; fog: number; rain: number; snowfall: number; snowCover: number;
    /** how used the eyes are to the dark, 0..1: all the way where no lamp is near (lamps.ts' EyesInDark) */
    dark: number;
    /** how much of a cloud is before the sun just now, 0..1 (passing.ts) */
    before: number;
};

export class Light {
    zenith = new Color(); horizon = new Color(); glow = new Color(); fog = new Color();
    glowK = 0;
    /** 0 day .. 1 night: stars, street lamps, lit windows */
    night = 0;
    /** how grey the sky is, 0..1 */
    grey = 0;
    stars = 0;
    /** how much of its colour what lies in the dark has lost to the eye, 0..1 (worldShading.ts) */
    fade = 0;
    /** metres */
    fogNear = 180; fogFar = 900;
    /** the directional light: the sun's, or the moon's at night */
    moonlight = false;
    key = new Color(); keyIntensity = 0;
    /** how dark its shadows are, 0..1: none under a grey sky or a sun on the horizon */
    shadow = 0;
    /** straight up, as the light from all round has it: less blue than the sky one sees, or all that lies in shade is blue */
    above = new Color();
    /** image-based light from the dome, and a fill from above and below */
    envIntensity = 0.75; fillIntensity = 0.15;
    fillUp = new Color(); fillDown = new Color();
    /** light on the plants' shaded side (their materials' own ambient): 1 at noon */
    plants = new Color();
    /** light on figures, cars, buses (drawn flat, not tone mapped): 1 at noon */
    figures = new Color();
}

/** How light what faces up is in the shade of a clear sky, at sun heights: the eye takes the evening's sky for as bright as
 *  noon's, so the ground under it can't lie black. (A clear sky's own light falls to a third of a grey one's.) */
const SHADE: [h: number, light: number][] = [[-16, 0.245], [-9, 0.29], [-5, 0.3], [-2, 0.34], [1, 0.48], [5, 0.52], [12, 0.52], [30, 0.44], [50, 0.42]];
/** How much of a sky's light comes from high up, on what faces up (dome.ts' gradient, summed). */
const FROM_ABOVE = 0.91;
/** How strong the sun is at its height. A low one lights little, but what it does reach, a wall, a tree top, it lights some
 *  four times as much as the sky does, in gold: weaker, and a December afternoon is all shade. From 12 degrees on it falls
 *  to a summer noon's, as the ground takes more and more of it. */
const STRONG: [h: number, key: number][] = [[-0.8, 0], [0, 0.3], [1, 1], [2, 1.9], [3, 2.9], [4, 3.8], [6, 4.9], [8, 5.4], [12, 5.7], [16, 5.4], [20, 4.5], [28, 3.4], [90, 3.4]];
const luma = (c: Color) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;

/** How much colour the dark takes at night: grass and hedges aren't a day's green then (the owner's choice between this, none and 0.75). */
const FADES = 0.4;
/** How much more the light of a night is worth to eyes used to the dark. */
const ADAPT = 1.1;
const NIGHT_PLANTS = new Color('#8ea6da'), NIGHT_FIGURES = new Color('#7f93c8');
const WHITE = new Color(1, 1, 1), DAY_UP = new Color('#f4f0e8'), DAY_DOWN = new Color('#5f6b4a'), NIGHT_UP = new Color('#9db0d8'), NIGHT_DOWN = new Color('#3c4762'), SNOW_DOWN = new Color('#b9c4d0');

export function lightAt(q: LightIn, out: Light): Light {
    let i = 0;
    while (i < rows.length - 2 && q.sun > rows[i + 1].h) i++;
    const a = rows[i], b = rows[i + 1], k = clamp((q.sun - a.h) / (b.h - a.h));
    out.zenith.lerpColors(a.zenith, b.zenith, k);
    out.horizon.lerpColors(a.horizon, b.horizon, k);
    out.glow.lerpColors(a.glow, b.glow, k);

    const falling = Math.max(q.rain, q.snowfall);
    out.grey = Math.max(smooth(q.cloud, 0.6, 1), smooth(q.fog, 0.1, 0.6), smooth(falling, 0, 0.3));
    const day = smooth(q.sun, -6, 8);
    out.night = 1 - smooth(q.sun, -5, 1);
    // under thick cloud dusk comes a little earlier
    out.night = Math.max(out.night, (1 - smooth(q.sun, -2, 5)) * out.grey);
    out.stars = (1 - smooth(q.sun, -16, -6)) * (1 - out.grey);
    out.fade = FADES * out.night;
    out.glowK = mix(a.glowK, b.glowK, k) * (1 - out.grey);
    out.horizon.lerp(tmp.lerpColors(a.greyAlong, b.greyAlong, k), out.grey);
    out.zenith.lerp(tmp.lerpColors(a.greyUp, b.greyUp, k), out.grey);
    out.fog.copy(out.horizon);

    const haze = Math.max(q.fog, q.rain * 0.22, q.snowfall * 0.5);
    out.fogNear = 60 * Math.pow(0.03, haze);
    out.fogFar = 900 * Math.pow(0.07, haze);

    // the sun until it has set, then the moon: whichever it is has no light at the change
    // (none at all through a closed sky: the little that did glittered on the lake in the rain)
    const through = (1 - 0.94 * out.grey) * (1 - smooth(out.grey, 0.7, 1)) * (1 - 0.35 * smooth(q.cloud, 0.2, 0.7));
    const sunK = smooth(q.sun, -0.8, 13);
    out.moonlight = q.sun < -1;
    if (!out.moonlight) {
        let s = 0;
        while (s < suns.length - 2 && q.sun > suns[s + 1].h) s++;
        out.key.lerpColors(suns[s].c, suns[s + 1].c, clamp((q.sun - suns[s].h) / (suns[s + 1].h - suns[s].h)));
        let n = 0;
        while (n < STRONG.length - 2 && q.sun > STRONG[n + 1]![0]) n++;
        const [n0, k0] = STRONG[n]!, [n1, k1] = STRONG[n + 1]!;
        out.keyIntensity = mix(k0, k1, clamp((q.sun - n0) / (n1 - n0))) * through;
        // a cloud goes before the sun: less of its light and softer shadows, and a little more from all round (below)
        const before = q.before * (1 - out.grey);
        out.keyIntensity *= 1 - 0.62 * before;
        // (a sun three degrees up throws clear shadows, the longest of the day: all of a December afternoon)
        out.shadow = smooth(q.sun, 0.8, 5) * (1 - out.grey) * (1 - 0.7 * before);
    } else {
        out.key.copy(MOONLIGHT);
        out.keyIntensity = MOON * q.moonLit * smooth(q.moon, 2, 18) * smooth(-q.sun, 2, 9) * through;
        out.shadow = 0.85 * smooth(out.keyIntensity, 0.3, 1.3);
    }

    // a grey sky gives little sun and much light from all round
    out.fillIntensity = mix(1.8, 0.15 + 0.5 * out.grey + 0.25 * (1 - sunK), day);
    // (what the moon gives from one side comes less from all round: the night is no lighter in its shadows)
    if (out.moonlight) out.fillIntensity *= 1 - 0.25 * out.keyIntensity / MOON;
    out.fillUp.lerpColors(NIGHT_UP, DAY_UP, day);
    out.fillDown.lerpColors(NIGHT_DOWN, DAY_DOWN, day).lerp(SNOW_DOWN, q.snowCover * 0.6 * day);
    out.above.copy(out.horizon).multiplyScalar(0.75).lerp(out.zenith, 0.35 + 0.65 * out.grey);
    let j = 0;
    while (j < SHADE.length - 2 && q.sun > SHADE[j + 1][0]) j++;
    const [h0, s0] = SHADE[j], [h1, s1] = SHADE[j + 1];
    const clear = (mix(s0, s1, clamp((q.sun - h0) / (h1 - h0))) - luma(out.fillUp) * out.fillIntensity / Math.PI) / mix(luma(out.horizon), luma(out.above), FROM_ABOVE);
    out.envIntensity = mix(Math.max(0.6, Math.min(1.5, clear)), mix(0.75, 0.9, 1 - sunK) * (1 + 0.5 * day), out.grey);

    // out where no lamp is lit the eyes get used to the dark: all there is of light is worth more (less on snow,
    // which is bright as it is), and the sky is paler low down, so that woods and hills stand out against it
    const used = 1 + ADAPT * q.dark * (1 - day) * (1 - 0.7 * q.snowCover);
    out.fillIntensity *= used; out.envIntensity *= used; out.keyIntensity *= out.moonlight ? 1 + 0.35 * (used - 1) : 1;
    out.horizon.multiplyScalar(1 + 0.5 * (used - 1)); out.fog.copy(out.horizon);
    if (!out.moonlight) out.envIntensity *= 1 + 0.08 * q.before * day * (1 - out.grey);

    // snow throws the light back up at everything
    out.envIntensity *= 1 + 0.35 * q.snowCover * day;
    const lit = day * mix(mix(0.72, 1, sunK), 0.82, out.grey);
    out.plants.copy(NIGHT_PLANTS).multiplyScalar(0.24 * (1 + 0.6 * (used - 1))).lerp(WHITE, lit);
    out.figures.copy(NIGHT_FIGURES).multiplyScalar(0.8 + 0.1 * (used - 1)).lerp(WHITE, lit);
    return out;
}
const tmp = new Color();

/** The colour of a cloud's underside: the sky's, but nearly grey by day, or it is a hole in the cloud (at night a grey one looked brown), darker when it is all grey. */
export function cloudBottom(l: Light, out: Color): Color {
    out.copy(l.zenith).lerp(l.horizon, 0.65);
    const grey = luma(out);
    return out.lerp(tmp.setRGB(grey * 1.02, grey, grey * 0.96), 0.7 * (1 - l.night)).multiplyScalar(mix(0.96, 0.84, l.grey));
}

/** The share of homes' windows that are lit at an hour (Swedish time), 0..1. */
const AWAKE: [h: number, share: number][] = [[0, 0.12], [2, 0.05], [5, 0.06], [6.5, 0.4], [9, 0.3], [15, 0.35], [17, 0.6], [19.5, 0.68], [21.5, 0.6], [23, 0.28], [24, 0.12]];
export function litShare(hour: number): number {
    let i = 0;
    while (i < AWAKE.length - 2 && hour > AWAKE[i + 1][0]) i++;
    const [h0, a] = AWAKE[i], [h1, b] = AWAKE[i + 1];
    return mix(a, b, clamp((hour - h0) / (h1 - h0)));
}

/** Has the light changed so much since `was` that the image-based light should be baked again? */
export class BakedLook {
    private v: number[] | null = null;
    private now(sun: number, l: Light) { return [sun / 0.8, l.zenith.r * 40, l.horizon.r * 40, l.horizon.b * 40, l.grey * 12]; }
    /** Is it so? */
    differs(sun: number, l: Light): boolean { return !this.v || this.now(sun, l).some((x, i) => Math.abs(x - this.v![i]) >= 1); }
    /** Is it so, and if it is: baked now. */
    changed(sun: number, l: Light): boolean {
        if (!this.differs(sun, l)) return false;
        this.v = this.now(sun, l);
        return true;
    }
}

/** What reaches a cellar of its lamps by way of its walls, from above and from below, and how light people and plants are there. */
const CELLAR_UP = new Color('#fff1dc'), CELLAR_DOWN = new Color('#8f8577'), CELLAR_SEEN = new Color(0.86, 0.8, 0.72);

/** Down in a cellar the sky has no part in the light, whatever the hour: only its lamps, on as in the evening. `k`: how far down one
 *  is, 0..1 (Sky.tsx lets it come and go). */
export function inCellar(l: Light, k: number): Light {
    if (k <= 0) return l;
    l.keyIntensity *= 1 - k; l.shadow *= 1 - k; l.envIntensity *= 1 - k;
    l.fillIntensity = mix(l.fillIntensity, 1.5, k);
    l.fillUp.lerp(CELLAR_UP, k); l.fillDown.lerp(CELLAR_DOWN, k);
    l.plants.lerp(CELLAR_SEEN, k); l.figures.lerp(CELLAR_SEEN, k);
    l.night = mix(l.night, 1, k);
    l.fade *= 1 - k; // its lamps show every colour
    return l;
}

/** How much farther than light.ts' fog (900 m on a clear day) the haze closes when the camera sees
 *  `view` m: all the way on a clear day, no farther in fog, rain and snow. */
export function fogReach(q: Pick<LightIn, 'fog' | 'rain' | 'snowfall'>, view: number): number {
    const haze = Math.min(1, Math.max(q.fog, q.rain * 0.22, q.snowfall * 0.5));
    return Math.pow(Math.max(1, view / 900), 1 - haze);
}

/** How far one goes in thick fog for it to take all but a third of the light (of the haze's end), and in the hardest rain and snow (m). */
const FOG_REACH = 0.48, RAIN_REACH = 420, SNOW_REACH = 120;

/** What fog, rain and snow take of the light for every metre, from the first one (worldShading.ts' `thickFog`): `share`: how much of the haze goes by that
 *  and not by three's own curve, `per`: 1 / the metres that leave a third. Rain is thin: the far hills go first, by how hard it falls, a drizzle
 *  changes next to nothing. Falling snow hides far more: the end of the street goes. `far`: where the haze ends (m). */
export function veilOf(fog: number, rain: number, snowfall: number, far: number): { share: number; per: number } {
    const thick = smooth(fog, 0.2, 0.6), wet = smooth(rain, 0.05, 0.4), white = smooth(snowfall, 0.05, 0.4);
    return { share: Math.max(thick, wet, white), per: thick / (far * FOG_REACH) + wet * rain / RAIN_REACH + white * snowfall / SNOW_REACH };
}
