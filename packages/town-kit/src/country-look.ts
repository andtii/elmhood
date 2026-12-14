// What a house out in the countryside looks like (the light ground between the towns,
// apps/client/src/world/light/houses.ts): mostly falu red with white trim, some yellow or white; barns
// bigger and always red under sheet metal; garages and sheds low. All from its id, so everybody sees the
// same. Pure, tested.
import { Color } from 'three';
import type { GenBuilding } from './types.ts';
import { chance, weighted } from './house-look.ts';
import { parseColour } from './palette.ts';

export type CountryKind = 'house' | 'barn' | 'small' | 'box';

const BARNS = new Set(['barn', 'farm_auxiliary', 'stable', 'cowshed', 'sty', 'agricultural', 'greenhouse_horticulture']);
const SMALL = new Set(['garage', 'garages', 'shed', 'carport', 'hut', 'cabin', 'boathouse', 'kiosk']);

/** A house, a barn (a farm's big building), something small (a garage, a shed), or a flat-roofed box
 *  (a workshop, a shop, a school: clad in sheet or panels, never falu red boards). */
export function countryKind(b: Pick<GenBuilding, 'kind' | 'area'> & { roof?: GenBuilding['roof'] }): CountryKind {
  if (b.roof?.shape === 'flat' && b.area >= 160) return 'box';
  if (BARNS.has(b.kind) || (b.kind === 'yes' && b.area >= 160)) return 'barn';
  if (SMALL.has(b.kind) || (b.kind === 'yes' && b.area < 40)) return 'small';
  return 'house';
}

const HOUSE_WALLS = [['#84291c', 11], ['#7a241a', 4], ['#e6d296', 3], ['#efe2b8', 1], ['#f1eee4', 3]] as const;
const SMALL_WALLS = [['#84291c', 6], ['#7a241a', 2], ['#f1eee4', 2]] as const;
const BARN_WALLS = [['#7f2619', 4], ['#6f2016', 2]] as const;
const BOX_WALLS = [['#cfd1d0', 4], ['#9aa0a3', 3], ['#e2dfd6', 3], ['#6b7f92', 2], ['#545b60', 2], ['#7f927f', 1]] as const;
const BOX_ROOFS = [['#3a3c3e', 3], ['#55585a', 2]] as const;
const TILES = [['#8c5a46', 5], ['#774838', 3], ['#3c3d3f', 3]] as const;
const SHEET = [['#2f3133', 4], ['#4a4c4e', 3], ['#6e2a20', 2]] as const;

export type CountryLook = { kind: CountryKind; wall: Color; roof: Color };

export function countryLook(b: GenBuilding): CountryLook {
  const kind = countryKind(b);
  const walls = kind === 'box' ? BOX_WALLS : kind === 'barn' ? BARN_WALLS : kind === 'small' ? SMALL_WALLS : HOUSE_WALLS;
  // barns under sheet metal; houses mostly under tiles, a third under sheet
  const sheet = kind === 'barn' || chance(b.id, 'country-sheet') < 0.33;
  return {
    kind,
    wall: new Color(parseColour(b.colour) ?? weighted(walls, chance(b.id, 'country-wall'))),
    roof: new Color(parseColour(b.roofColour) ?? weighted(kind === 'box' ? BOX_ROOFS : sheet ? SHEET : TILES, chance(b.id, 'country-roof'))),
  };
}

/** A small building's height (m): a garage or shed stands low, whatever its tags guess. */
export const SMALL_HEIGHT = 2.6;
