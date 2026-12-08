// Ground cover polygons (grass, forest, water, parking, ...) from OSM areas.
import type { OsmArea, Tags } from './osm.ts';

// Lower draws first; higher kinds paint over lower ones on the ground.
export const LAND_ORDER = ['residential', 'commercial', 'industrial', 'farmland', 'cemetery', 'grass',
  'forest', 'sand', 'railway', 'parking', 'pitch', 'water'] as const;
export type LandKind = (typeof LAND_ORDER)[number];

export function landKind(t: Tags): LandKind | null {
  if (t.building) return null;
  if (t.natural === 'water' || t.waterway === 'riverbank' || t.landuse === 'reservoir' || t.landuse === 'basin') return 'water';
  if (t.amenity === 'parking' && t.parking !== 'underground' && t.parking !== 'multi-storey') return 'parking';
  if (t.leisure === 'pitch' || t.leisure === 'track') return 'pitch';
  if (t.landuse === 'forest' || t.natural === 'wood') return 'forest';
  if (t.natural === 'sand' || t.natural === 'beach' || t.leisure === 'playground') return 'sand';
  if (['grass', 'meadow', 'village_green', 'recreation_ground', 'allotments', 'orchard', 'flowerbed'].includes(t.landuse)
    || ['park', 'garden', 'golf_course', 'dog_park', 'common'].includes(t.leisure)
    || ['grassland', 'scrub', 'heath', 'wetland'].includes(t.natural)) return 'grass';
  if (t.landuse === 'cemetery' || t.amenity === 'grave_yard') return 'cemetery';
  if (t.landuse === 'farmland' || t.landuse === 'farmyard') return 'farmland';
  if (t.landuse === 'railway') return 'railway';
  if (t.landuse === 'residential') return 'residential';
  if (t.landuse === 'commercial' || t.landuse === 'retail') return 'commercial';
  if (t.landuse === 'industrial' || t.landuse === 'construction' || t.landuse === 'brownfield') return 'industrial';
  return null;
}

export function landAreas(areas: OsmArea[]) {
  const out: { area: OsmArea; kind: LandKind }[] = [];
  for (const a of areas) { const k = landKind(a.tags); if (k) out.push({ area: a, kind: k }); }
  return out;
}
