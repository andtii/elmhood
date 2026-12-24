import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromSwedish } from './events.ts';
import {
    adAllowed, dayOrder, hashInts, hourPlan, onAir, pickVariant, plays, reportPlays, stationAt, stationHere, townStations, stationOpen,
    GAP, REPORT_EVERY, type RadioAd, type RadioManifest, type RadioStation,
} from './radio.ts';
import { hashString } from './hash.ts';

const HOUR = 3_600_000;
const L = (iso: string) => fromSwedish(Date.parse(iso + 'Z'));

function talk(): Record<string, number> {
    const c: Record<string, number> = {};
    for (let i = 1; i <= 8; i++) c[`ident.0${i}`] = 4 + i / 10;
    for (let i = 1; i <= 12; i++) c[`link.${String(i).padStart(2, '0')}`] = 10 + i;
    for (let h = 0; h < 12; h++) for (let m = 0; m < 60; m += 5) c[`time.${String(h).padStart(2, '0')}.${String(m).padStart(2, '0')}`] = 2;
    for (const p of ['morning', 'day', 'evening', 'night']) for (const d of ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']) c[`greet.${p}.${d}`] = 3;
    for (let t = -30; t <= 35; t++) c[t === 0 ? 'temp.0' : `temp.${t < 0 ? 'm' : 'p'}${String(Math.abs(t)).padStart(2, '0')}`] = 3;
    c['sky.fog'] = 4; c['sky.fog~2'] = 5; c['sky.lightsnow'] = 4;
    c['wind.fresh'] = 3;
    return c;
}

const songs = Array.from({ length: 20 }, (_, i) => ({ id: `s${i}`, title: `Låt ${i}`, artist: 'Band', dur: 150 + (i % 10) * 13, file: `s${i}.mp3` }));

function station(over: Partial<RadioStation> = {}): RadioStation {
    const clips = talk();
    for (const s of songs) { clips[`song.${s.id}.intro`] = 3; clips[`song.${s.id}.intro~2`] = 3.5; clips[`song.${s.id}.outro`] = 2.5; }
    return {
        id: 'mockeln', name: 'Möckeln FM', freq: '94,3', color: '#D9577A', dj: 'Tobbe', ads: true,
        clock: ['ident', 'report', 'song', 'song', 'link', 'song', 'song', 'ads:2', 'ident', 'song', 'song', 'link', 'song', 'report', 'song', 'ads:1', 'ident', 'song', 'song', 'song', 'link'],
        clips, report: 18, songs, ...over,
    };
}

const ads: RadioAd[] = [
    { id: 'pizza', kind: 'parody', dur: 25 }, { id: 'tvatt', kind: 'parody', dur: 30 }, { id: 'ide', kind: 'promo', dur: 20 },
    { id: 'real1', kind: 'real', dur: 20, advertiser: 'Real AB', from: '2026-12-01', to: '2026-12-31', stations: ['mockeln'] },
];
const manifest = (sts: RadioStation[]): RadioManifest => ({ v: 1, stations: sts, ads, adSeconds: 120, adGap: 1800 });

test('hashes are 32-bit, unsigned and stable', () => {
    assert.equal(hashString('mockeln'), hashString('mockeln'));
    assert.notEqual(hashString('mockeln'), hashString('pendel'));
    for (const h of [hashString(''), hashInts(1, 2, 3), hashInts(-5, 2 ** 31)]) assert.ok(Number.isInteger(h) && h >= 0 && h < 2 ** 32);
    assert.equal(hashInts(491234, 7), 2583908207);   // the same in every engine: Math.imul and shifts only
});

test('an hour is full, in order, without overlaps, and ends by the top of the next hour', () => {
    const st = station(), m = manifest([st]);
    for (const iso of ['2026-12-10T08:00:00', '2026-06-21T23:00:00', '2026-03-29T01:00:00', '2026-10-25T02:00:00']) {
        const h = Math.floor(L(iso) / HOUR);
        const items = hourPlan(m, st, h);
        assert.ok(items.length > 10, iso);
        assert.equal(items[0].at, h * HOUR, 'starts on the hour');
        for (let i = 1; i < items.length; i++) {
            const prev = items[i - 1];
            assert.ok(Math.abs(items[i].at - (prev.at + (prev.dur + GAP) * 1000)) < 1e-6, `${iso}: item ${i} follows the one before`);
        }
        const last = items[items.length - 1];
        assert.ok(last.at + last.dur * 1000 <= (h + 1) * HOUR, `${iso}: ends in the hour`);
        // little left over: less than the longest song
        assert.ok((h + 1) * HOUR - (last.at + last.dur * 1000) < 300_000, `${iso}: hour is filled`);
    }
});

test('the same hour gives the same plan, and different hours differ', () => {
    const st = station(), m = manifest([st]);
    const h = Math.floor(L('2026-12-10T08:00:00') / HOUR);
    assert.deepEqual(hourPlan(m, st, h), hourPlan(m, station(), h));
    assert.notDeepEqual(hourPlan(m, st, h).map((i) => i.kind === 'song' ? i.song.id : i.kind), hourPlan(m, st, h + 1).map((i) => i.kind === 'song' ? i.song.id : i.kind));
});

test('no song twice in an hour while there are enough songs', () => {
    const st = station(), m = manifest([st]);
    for (let h = Math.floor(L('2026-12-10T00:00:00') / HOUR), e = h + 24; h < e; h++) {
        const ids = hourPlan(m, st, h).flatMap((i) => (i.kind === 'song' ? [i.song.id] : []));
        assert.ok(ids.length >= 8, `songs in hour ${h}: ${ids.length}`);
        assert.equal(new Set(ids).size, ids.length, `hour ${h}: ${ids}`);
    }
});

test('the day order is a shuffle of every song, seeded by the day', () => {
    const st = station();
    const a = dayOrder(st, 20_000), b = dayOrder(st, 20_001);
    assert.deepEqual([...a].map((s) => s.id).sort(), songs.map((s) => s.id).sort());
    assert.notDeepEqual(a.map((s) => s.id), b.map((s) => s.id));
    assert.deepEqual(a, dayOrder(station(), 20_000));
});

test('ads: at most 2 minutes an hour, never the same ad twice within the gap, none on Skogsradion', () => {
    const st = station(), m = manifest([st]);
    const h = Math.floor(L('2026-12-10T08:00:00') / HOUR);
    const adItems = hourPlan(m, st, h).filter((i) => i.kind === 'ad');
    assert.ok(adItems.length > 0);
    assert.ok(adItems.reduce((s, i) => s + i.dur, 0) <= 120);
    for (const a of adItems) for (const b of adItems) {
        if (a !== b && a.kind === 'ad' && b.kind === 'ad' && a.ad.id === b.ad.id) assert.ok(Math.abs(a.at - b.at) >= 1_800_000);
    }
    const skog = station({ id: 'skogsradion', ads: false });
    assert.equal(hourPlan(manifest([skog]), skog, h).filter((i) => i.kind === 'ad').length, 0);
});

test('a real ad airs only on its days and stations', () => {
    const real = ads[3], st = station();
    assert.ok(adAllowed(real, st, '2026-12-10'));
    assert.ok(!adAllowed(real, st, '2026-11-30'));
    assert.ok(!adAllowed(real, st, '2027-01-01'));
    assert.ok(!adAllowed(real, station({ id: 'pendel' }), '2026-12-10'));
    assert.ok(adAllowed(ads[0], station({ id: 'pendel' }), '2027-01-01'));
    const evening: RadioAd = { id: 'e', kind: 'parody', dur: 20, dayparts: ['evening', 'night'] };
    assert.deepEqual([4, 5, 12, 17, 22, 23].map((h) => adAllowed(evening, st, '2026-12-10', h)), [true, false, false, true, true, true]);
});

test('reports: a fixed slot, at most every 10 minutes', () => {
    const st = station(), m = manifest([st]);
    const h = Math.floor(L('2026-12-10T08:00:00') / HOUR);
    const reps = hourPlan(m, st, h).filter((i) => i.kind === 'report');
    assert.ok(reps.length >= 1);
    for (const r of reps) assert.equal(r.dur, 18);
    for (let i = 1; i < reps.length; i++) assert.ok(reps[i].at - reps[i - 1].at >= REPORT_EVERY);
});

test('talk only: a station without songs still fills its hour, with reports spaced out', () => {
    const st = station({ songs: [] }), m = manifest([st]);
    const h = Math.floor(L('2026-12-10T08:00:00') / HOUR);
    const items = hourPlan(m, st, h);
    assert.ok(items.every((i) => i.kind !== 'song' && i.kind !== 'intro'));
    const idents = items.filter((i) => i.kind === 'ident');
    for (let i = 1; i < idents.length; i++) assert.ok(idents[i].at - idents[i - 1].at >= 90_000, 'idents too close');
    // every link once before any link again
    const links = items.flatMap((i) => (i.kind === 'link' ? [i.key] : []));
    assert.equal(new Set(links.slice(0, 12)).size, 12);
    assert.equal(new Set(links.slice(12, 24)).size, 12);
    const last = items[items.length - 1];
    assert.ok((h + 1) * HOUR - (last.at + last.dur * 1000) < 40_000);
});

test('a report becomes its sentences, in a variant picked by the hour, inside its slot', () => {
    const st = station();
    const at = L('2026-12-10T00:20:00');
    const ps = reportPlays(st, at, { temp: -1.2, symbol: 7, wind: 9 });
    assert.deepEqual(ps.map((p) => p.src.split('/').pop()), ['greet.night.thu.mp3', 'time.00.20.mp3', 'temp.m01.mp3',
        `${encodeURIComponent(pickVariant(st.clips, 'sky.fog', at)!)}.mp3`, 'wind.fresh.mp3']);
    assert.equal(ps[0].at, at);
    for (const p of ps) assert.ok(p.at + p.dur * 1000 <= at + 18_000);
    // without a forecast: greeting and time
    assert.equal(reportPlays(st, at, null).length, 2);
    // a slot too short for everything drops the last sentences
    assert.ok(reportPlays({ ...st, report: 9 }, at, { temp: -1.2, symbol: 7, wind: 9 }).length < 5);
});

test('variants: the same pick within an hour, cycling between hours', () => {
    const c = { 'sky.fog': 1, 'sky.fog~2': 1, 'sky.fog~3': 1, 'x': 1 };
    const at = 500 * HOUR;
    assert.equal(pickVariant(c, 'sky.fog', at), pickVariant(c, 'sky.fog', at + HOUR - 1));
    assert.deepEqual([0, 1, 2, 3].map((i) => pickVariant(c, 'sky.fog', at + i * HOUR)), ['sky.fog~3', 'sky.fog', 'sky.fog~2', 'sky.fog~3']);
    assert.equal(pickVariant(c, 'x', at), 'x');
    assert.equal(pickVariant(c, 'nope', at), null);
});

test('plays: files for every item, songs under /radio/songs/', () => {
    const st = station(), m = manifest([st]);
    const h = Math.floor(L('2026-12-10T08:00:00') / HOUR);
    const ps = plays(st, hourPlan(m, st, h), () => null);
    assert.ok(ps.some((p) => p.src.startsWith('/radio/songs/s')));
    assert.ok(ps.some((p) => p.src.startsWith('/radio/voice/ads/ad.')));
    assert.ok(ps.some((p) => /^\/radio\/voice\/mockeln\/ident\.0\d\.mp3$/.test(p.src)));
    assert.ok(ps.some((p) => p.src.includes(".intro~2.mp3") || p.src.includes('.intro.mp3')));
});

test('onAir finds the item at a moment and the next one, across the hour', () => {
    const st = station(), m = manifest([st]);
    const h = Math.floor(L('2026-12-10T08:00:00') / HOUR);
    const items = hourPlan(m, st, h);
    const mid = items[3].at + 1000;
    assert.deepEqual(onAir(m, st, mid), { item: items[3], next: items[4] });
    const end = (h + 1) * HOUR - 1;
    const r = onAir(m, st, end);
    assert.equal(r.next?.at, (h + 1) * HOUR);
});

test('a station with no DJ yet and two songs plays only its songs, the whole hour, never one twice in a row', () => {
    const two = songs.slice(0, 2);
    const st = station({ id: 'sport', dj: '', ads: false, clock: ['song'], clips: {}, report: 0, songs: two });
    const m = manifest([st]);
    const h = Math.floor(L('2026-12-22T16:00:00') / HOUR);
    const items = hourPlan(m, st, h);
    assert.ok(items.length >= 15, `${items.length} items`);
    assert.ok(items.every((x) => x.kind === 'song'), 'nothing but songs');
    const last = items[items.length - 1];
    assert.ok(h * HOUR + 3_600_000 - (last.at + last.dur * 1000) < 200_000, 'the hour is filled');
    for (let i = 1; i < items.length; i++) {
        const a = items[i - 1], b = items[i];
        if (a.kind === 'song' && b.kind === 'song') assert.notEqual(a.song.id, b.song.id, `item ${i}`);
    }
});

test('a place\'s station is open only there; the one to play falls back to the one before, then off', () => {
    const everywhere = station({ id: 'mockeln' }), sport = station({ id: 'sport', places: ['paradisfjallet', 'skatepark'] });
    assert.ok(stationOpen(everywhere, []));
    assert.ok(!stationOpen(sport, []));
    assert.ok(stationOpen(sport, ['skatepark']));
    const all = [everywhere, sport];
    assert.deepEqual(townStations(all), [everywhere]);
    assert.equal(stationAt(all, 'skatepark'), sport);
    assert.equal(stationAt(all, 'badhuset'), null);
    assert.equal(stationHere(all, ['paradisfjallet'], 'sport', 'mockeln'), 'sport');
    assert.equal(stationHere(all, [], 'sport', 'mockeln'), 'mockeln');
    assert.equal(stationHere(all, [], 'sport', ''), '');
    assert.equal(stationHere(all, [], 'mockeln', ''), 'mockeln');
    assert.equal(stationHere(all, [], 'gone', 'mockeln'), 'mockeln');
});
