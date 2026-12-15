// Which of the map's pictures is drawn at a zoom (px per metre), so that no picture is ever blown up much
// past its own pixels: at most SHARPEST device pixels to a picture pixel, on a screen of RULE_DPR (a retina
// iPad or computer), until the towns' 1 m chunks (beyond those it is as close as the map goes). Pure, tested.
//
//   region   50 m  the whole region in one small picture (regionmap.ts)
//   wide     16 m  chunks of 16 km    } the region's own levels (countrymap.ts), the towns'
//   middle    4 m  chunks of 4 km     } overviews pasted in where they lie
//   sharp     2 m  the country's 2 km chunks, and the towns' 1 m chunks
import { TOWN_FROM } from './region.ts';

/** Device pixels per picture pixel at most, on a screen of RULE_DPR. */
export const SHARPEST = 1.5, RULE_DPR = 2;
/** Where a picture of `mpp` m a pixel stops being sharp enough (px per metre). */
export const sharpUntil = (mpp: number) => SHARPEST / (RULE_DPR * mpp);

/** From here the wide level is drawn, then the middle, then the sharp chunks (the country's and the towns'). */
export const WIDE_FROM = sharpUntil(50) * 0.99, MIDDLE_FROM = sharpUntil(16) * 0.99, SHARP_FROM = sharpUntil(4) * 0.99;

export type Level = 'region' | 'wide' | 'middle' | 'sharp';

/** The level drawn at zoom `scale`. */
export const levelAt = (scale: number): Level => (scale >= SHARP_FROM ? 'sharp' : scale >= MIDDLE_FROM ? 'middle' : scale >= WIDE_FROM ? 'wide' : 'region');

/** Metres per pixel of what is drawn at `scale`: outside the towns, and in a town (its overview from TOWN_FROM, when it has come). */
export function mppAt(scale: number, inTown: boolean): number {
    const l = levelAt(scale);
    if (inTown && l === 'sharp') return 1;
    if (inTown && scale >= TOWN_FROM) return 4;
    return l === 'sharp' ? 2 : l === 'middle' ? 4 : l === 'wide' ? 16 : 50;
}
