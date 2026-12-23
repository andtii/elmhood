import { type Color, SRGBColorSpace } from 'three';
import { FacadeStyle } from '../facade.ts';
import type { FacadeVertex } from '../mesh-builder.ts';

/** Too flat for tiles: rise per metre. */
const TILES_FROM = 0.19, GREY_TILES_FROM = 0.35;
const hsl = { h: 0, s: 0, l: 0 };

/**
 * What a roof drawn by hand lies in when nobody says: tiles or sheet metal, by its colour and its slope (rise per metre).
 * Red and brown ones are tiles, black and dark grey ones too where they are steep, the paler greys, the green ones and all
 * that lies too flat are sheet metal; a white one is no roof but a canopy, and stays plain. Where it was seen, say so: the
 * roofs' own `cover`.
 */
export function roofCover(colour: Color, slope: number): number {
    const { h, s, l } = colour.getHSL(hsl, SRGBColorSpace);
    if (l > 0.78) return FacadeStyle.None;
    if (l < 0.55 && s > 0.12 && (h < 0.12 || h > 0.95)) return slope >= TILES_FROM ? FacadeStyle.Tiles : FacadeStyle.Sheet;
    return l < 0.3 && s < 0.12 && slope >= GREY_TILES_FROM ? FacadeStyle.Tiles : FacadeStyle.Sheet;
}

/** The corners of a slope so covered: how far along it, and how far up from its eave, of `run` in all. Undefined, so plain, without a cover. */
export function covering(cover: number, run: number, seed = 0.5): (along: number, up: number) => FacadeVertex | undefined {
    return (along, up) => (cover ? [along, up, run, 0, cover, 0, 0, seed] : undefined);
}
