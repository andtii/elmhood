// The kommun's trails (trails.ts): both sources read, names a person would say, one trail where both have it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { clipTrails, colourOf, fromNv, fromOsm, mergeTrails, NO_MARK, nvName, overlap, parseNv, reserveOf, simplify, tidyOsmName, type Trail, type TrailsFile } from './trails.ts';
import type { XZ } from './osm.ts';

// 1° of latitude ≈ 111 km: a plain projection is enough here
const toWorld = (lon: number, lat: number): XZ => [(lon - 14) * 61500, -(lat - 56.5) * 111300];
const swe = (e: number, n: number): XZ => [e - 446939, 6267733 - n];

test('the marking gives the colour; an unknown one a colour of its own', () => {
  assert.equal(colourOf('Blå'), '#2f6fd6');
  assert.equal(colourOf('orange'), '#ef7d1a');
  assert.equal(colourOf('#123abc'), '#123abc');
  assert.equal(colourOf(''), NO_MARK);
  assert.equal(colourOf('rutig'), NO_MARK);
});

test('simplify keeps the corners and drops points on a straight line', () => {
  const l: XZ[] = [[0, 0], [5, 0.5], [10, 0], [10, 10], [10, 20]];
  assert.deepEqual(simplify(l, 2), [[0, 0], [10, 0], [10, 20]]);
  assert.deepEqual(simplify(l, 0.1), [[0, 0], [5, 0.5], [10, 0], [10, 20]]);
});

test('OpenStreetMap: a route relation is one trail of its member ways, a named track way one too', () => {
  const raw = { elements: [
    { type: 'relation', id: 7, tags: { name: 'Klöxhult mossarundan', route: 'foot', colour: 'orange' }, members: [
      { type: 'way', ref: 1, role: '', geometry: [{ lat: 56.5, lon: 14 }, { lat: 56.501, lon: 14 }] },
      { type: 'way', ref: 1, role: '', geometry: [{ lat: 56.5, lon: 14 }, { lat: 56.501, lon: 14 }] },   // the same way twice
      { type: 'way', ref: 2, role: '', geometry: [{ lat: 56.501, lon: 14 }, null, { lat: 56.501, lon: 14.002 }] },
      { type: 'node', ref: 3, role: 'guidepost' },
    ] },
    { type: 'way', id: 9, tags: { name: 'Elljusspåret', highway: 'path' }, geometry: [{ lat: 56.51, lon: 14.01 }, { lat: 56.511, lon: 14.01 }] },
    { type: 'relation', id: 6, tags: { name: 'Höö Nature Reserve Blue', route: 'hiking' }, members: [{ type: 'way', ref: 4, role: '', geometry: [{ lat: 56.52, lon: 14 }, { lat: 56.521, lon: 14 }] }] },
    { type: 'relation', id: 8, tags: { route: 'hiking' }, members: [] },                                   // no name: left out
  ] };
  const t = fromOsm(raw, toWorld);
  assert.equal(t.length, 3);
  assert.equal(t.find((q) => q.id === 'osm-r6')!.colour, '#2f6fd6');   // no colour tag: the name says blue
  const m = t.find((q) => q.id === 'osm-r7')!;
  assert.equal(m.kind, 'led'); assert.equal(m.colour, '#ef7d1a'); assert.equal(m.src, 'osm');
  assert.equal(m.lines.length, 2);
  assert.equal(m.len, Math.round((111.3 + 123) / 10) * 10);
  assert.ok(m.lines.every((l) => l.every(Number.isInteger)));
  const e = t.find((q) => q.id === 'osm-w9')!;
  assert.equal(e.kind, 'spår'); assert.equal(e.colour, NO_MARK);
});

test('OpenStreetMap\'s English route names read in Swedish', () => {
  assert.equal(tidyOsmName('Höö Nature Reserve Blue'), 'Höö naturreservat, blå');
  assert.equal(tidyOsmName('Västra Bökhult Trail - Orange'), 'Västra Bökhult, orange');
  assert.equal(tidyOsmName('Västra Bökhult Blå'), 'Västra Bökhult, blå');
  assert.equal(tidyOsmName('Grytleden - Blue main route'), 'Grytleden – blå huvudled');
  assert.equal(tidyOsmName('Tvärleden'), 'Tvärleden');
});

const gml = (id: string, name: string, mark: string, area: string, kommun: string, pos: string) => `<wfs:member><Leder_friluftsliv_WFS:LED gml:id="LED.${id}">`
  + `<Leder_friluftsliv_WFS:Led_ID>${id}</Leder_friluftsliv_WFS:Led_ID><Leder_friluftsliv_WFS:Lednamn>${name}</Leder_friluftsliv_WFS:Lednamn>`
  + `<Leder_friluftsliv_WFS:Ledmarkering>${mark}</Leder_friluftsliv_WFS:Ledmarkering><Leder_friluftsliv_WFS:Typ_av_led>Vandringsled</Leder_friluftsliv_WFS:Typ_av_led>`
  + `<Leder_friluftsliv_WFS:Skyddat_område>${area}</Leder_friluftsliv_WFS:Skyddat_område><Leder_friluftsliv_WFS:Kommun>${kommun}</Leder_friluftsliv_WFS:Kommun>`
  + `<Leder_friluftsliv_WFS:SHAPE><gml:MultiCurve><gml:curveMember><gml:LineString><gml:posList>${pos}</gml:posList></gml:LineString></gml:curveMember></gml:MultiCurve></Leder_friluftsliv_WFS:SHAPE></Leder_friluftsliv_WFS:LED></wfs:member>`;

test('Naturvårdsverket: posList is north then east, one trail per Led_ID, only the kommun\'s', () => {
  const doc = '<wfs:FeatureCollection>'
    + gml('1', 'Vandringsled (Längd: 1,7 kilometer)', 'Blå', 'Centrala Möckeln (SE0320014), Taxås (2002360)', 'Älmhult', '6267733 446939 6267833 446939')
    + gml('1', 'Vandringsled (Längd: 1,7 kilometer)', 'Blå', 'Centrala Möckeln (SE0320014), Taxås (2002360)', 'Älmhult', '6267733 446939 6267833 446939')
    + gml('2', 'Murgrönevägen (Längd: 900 meter)', 'Gul', 'Granhultsberget (2014931)', 'Olofström, Älmhult', '6267733 446939 6267733 447039')
    + gml('3', 'Vandringsled', 'Orange', 'Någonstans (1)', 'Ljungby', '6267733 446939 6267733 447039')
    + '</wfs:FeatureCollection>';
  const leds = parseNv(doc, swe);
  assert.equal(leds.length, 4);
  assert.deepEqual(leds[0]!.lines[0], [[0, 0], [0, -100]]);   // 100 m north is −z
  const t = fromNv(leds, 'Älmhult');
  assert.deepEqual(t.map((q) => q.id), ['nv-1', 'nv-2']);
  assert.equal(t[0]!.name, 'Taxås, blå led');
  assert.equal(t[0]!.lines.length, 1);                        // the same line twice is drawn once
  assert.equal(t[0]!.len, 100);
  assert.equal(t[1]!.name, 'Murgrönevägen');
});

test('a register name: its own, or the reserve and the marking', () => {
  assert.equal(reserveOf('Centrala Möckeln (SE0320014), Taxås (2002360)'), 'Taxås');
  assert.equal(reserveOf('Tångarne (SE0320223), Östra Tångarne (2040941)'), 'Östra Tångarne');
  assert.equal(nvName({ name: 'Vandringsled gul', marking: '', area: 'Tångarne (SE0320223), Östra Tångarne (2040941)' }), 'Östra Tångarne, gul led');
  assert.equal(nvName({ name: 'Genväg (Längd: 120 meter)', marking: 'Blå', area: 'Siggaboda (2002349)' }), 'Siggaboda, blå genväg');
  assert.equal(nvName({ name: 'Vandringsled (1,1 Kilometer)', marking: 'Orange', area: 'Kronan (2002356)' }), 'Kronan, orange led');
});

const trail = (id: string, src: 'osm' | 'nv', pts: number[]): Trail => ({ id, name: id, kind: 'led', colour: NO_MARK, len: 0, src, lines: [pts] });

test('a register trail along an OpenStreetMap one is the same trail, kept once', () => {
  const osm = [trail('osm-r1', 'osm', [0, 0, 500, 0])];
  const same = trail('nv-1', 'nv', [0, 12, 250, 8, 500, 15]);
  const other = trail('nv-2', 'nv', [0, 200, 500, 200]);
  assert.equal(overlap(same, osm), 1);
  assert.equal(overlap(other, osm), 0);
  assert.deepEqual(mergeTrails(osm, [same, other]).map((t) => t.id), ['nv-2', 'osm-r1']);
});

test('trails are cut at the map\'s edge: a line leaving it ends there, one wholly outside goes, the length stays', () => {
  const box = { minX: 0, minZ: 0, maxX: 100, maxZ: 100 };
  const inside = trail('osm-r1', 'osm', [10, 10, 90, 90]);
  const out = trail('osm-r2', 'osm', [200, 10, 300, 10]);
  // in, out across the east edge, back in across it, and out again
  const across = { ...trail('osm-r3', 'osm', [50, 50, 150, 50, 150, 80, 50, 80, 50, 90]), len: 999 };
  const corner = trail('nv-4', 'nv', [-50, 60, 60, -50]);
  const touch = trail('nv-5', 'nv', [-50, 50, 50, -50]);   // meets the box at one corner only
  const got = clipTrails([inside, out, across, corner, touch], box);
  assert.deepEqual(got.map((t) => t.id), ['osm-r1', 'osm-r3', 'nv-4']);
  assert.deepEqual(got[0]!.lines, inside.lines);
  assert.deepEqual(got[1]!.lines, [[50, 50, 100, 50], [100, 80, 50, 80, 50, 90]]);
  assert.equal(got[1]!.len, 999);
  assert.deepEqual(got[2]!.lines, [[0, 10, 10, 0]]);
  for (const t of got) for (const l of t.lines) for (const v of l) assert.ok(v >= 0 && v <= 100);
});

test('the committed trails: well formed, sorted, in the kommun', { skip: !existsSync(join(import.meta.dirname, '../../../town/trails.gen.json')) }, () => {
  const f: TrailsFile = JSON.parse(readFileSync(join(import.meta.dirname, '../../../town/trails.gen.json'), 'utf8'));
  const region = JSON.parse(readFileSync(join(import.meta.dirname, '../../../town/region.json'), 'utf8'));
  assert.ok(f.trails.length >= 10);
  assert.ok(f.sources.some((s) => s.includes('OpenStreetMap')) && f.sources.some((s) => s.includes('Naturvårdsverket')));
  const ids = f.trails.map((t) => t.id);
  assert.deepEqual(ids, ids.toSorted());
  assert.equal(new Set(ids).size, ids.length);
  for (const t of f.trails) {
    assert.ok(t.name && t.len > 0 && /^#[0-9a-f]{6}$/.test(t.colour), t.id);
    for (const l of t.lines) {
      assert.ok(l.length >= 4 && l.length % 2 === 0, t.id);
      // the kommun lies within some 35 km of the station
      for (const v of l) assert.ok(Number.isInteger(v) && Math.abs(v) < 40000, t.id);
      // and inside the region, which the map shows
      for (let i = 0; i + 1 < l.length; i += 2) assert.ok(l[i]! >= region.minX && l[i]! <= region.maxX && l[i + 1]! >= region.minZ && l[i + 1]! <= region.maxZ, t.id);
    }
  }
  assert.ok(f.trails.some((t) => /mossarundan/i.test(t.name)));
});
