// Shared colours. Swedish small-town defaults: falu red / yellow / white wooden houses,
// brick and render for town buildings, dark tile and metal roofs.
import { Color } from 'three';

const HOUSE_WALLS = ['#8e2b20', '#e8d9a8', '#f2efe6', '#d9c48a', '#9c3a2c', '#c9c2b0', '#e6e1d3', '#6f8a8c'];
const TOWN_WALLS = ['#b5654a', '#c8b9a0', '#d8d2c4', '#a5927a', '#9a5a44', '#e0dccf'];
const ROOFS = ['#3b3a39', '#5a2f26', '#2f3437', '#6b3a2a', '#454a4d'];
const NAMED: Record<string, string> = { red: '#8e2b20', yellow: '#e8d9a8', white: '#f2efe6', grey: '#8d8d8d', gray: '#8d8d8d', brown: '#6b4a35', black: '#2a2a2a' };

export function hashString(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
const pick = (list: string[], id: string, salt: string) => list[hashString(id + salt) % list.length];

export function parseColour(c: string | undefined): string | undefined {
  if (!c) return undefined;
  return NAMED[c.toLowerCase()] ?? (/^#?[0-9a-f]{6}$/i.test(c) ? (c.startsWith('#') ? c : '#' + c) : undefined);
}

export function wallColour(b: { id: string; kind: string; colour?: string }): Color {
  const tagged = parseColour(b.colour);
  if (tagged) return new Color(tagged);
  const houseish = ['house', 'detached', 'semidetached_house', 'terrace', 'bungalow', 'garage', 'shed', 'yes'].includes(b.kind);
  return new Color(pick(houseish ? HOUSE_WALLS : TOWN_WALLS, b.id, 'w'));
}

export function roofColour(b: { id: string; roofColour?: string; roof: { shape: string } }): Color {
  const tagged = parseColour(b.roofColour);
  if (tagged) return new Color(tagged);
  return new Color(b.roof.shape === 'flat' ? '#55585a' : pick(ROOFS, b.id, 'r'));
}

export const GROUND: Record<string, string> = {
  base: '#6f8f4e', residential: '#7a9358', commercial: '#8f8f86', industrial: '#8a877f', farmland: '#a3a05a',
  cemetery: '#6d8a55', grass: '#6aa24c', forest: '#3f6b35', sand: '#d4c59a', railway: '#7d756a',
  parking: '#6b6b6b', bus_station: '#6b6b6b', pitch: '#4f9a4a', water: '#3d6f8e', platform: '#9a9894', paved: '#8f8b84',
};
export const ROAD: Record<string, string> = { drive: '#4a4b4d', walk: '#a59f93', steps: '#9b968c', track: '#8a7b62' };
