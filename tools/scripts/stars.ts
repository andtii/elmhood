// The stars of the sky over Älmhult and the lines of the constellations: apps/client/src/sky/starData.ts, made from the
// Yale Bright Star Catalogue (5th ed., Hoffleit & Warren 1991, free to use). By hand, when a constellation is changed:
//
//   node tools/scripts/stars.ts <bsc5.dat.gz>     (http://tdc-www.harvard.edu/catalogs/bsc5.dat.gz, 0.6 MB; keep it in data/raw/stars/)
//
// The brightest that ever rise here, and the fainter ones the constellations need, where they stand in EPOCH: the turning
// of the Earth's axis moves them 0.014 degrees a year, so this is good for decades.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';

const EPOCH = 2027, BRIGHTEST = 250, SOUTHERNMOST = -33;
const RAD = Math.PI / 180;

/** Each constellation's lines, by the stars' Greek letters (or Flamsteed numbers). `Bet:Tau`: a neighbour's star. */
export const FIGURES: Record<string, string> = {
    UMa: 'Alp Bet Gam Del Eps Zet Eta, Del Alp 23 Omi, 23 Ups The Iot, Bet Ups, Gam Chi Psi Mu, Chi Nu Xi',
    UMi: 'Alp Del Eps Zet Bet Gam Eta Zet',
    Cas: 'Bet Alp Gam Del Eps',
    Cep: 'Alp Bet Gam Iot Zet Alp, Bet Iot',
    Dra: 'Bet Gam Xi Nu Bet, Xi Del Eps Chi Zet Eta The Iot Alp Kap Lam',
    Ori: 'Alp Gam Del Eps Zet Alp, Zet Kap Bet Del, Alp Lam Gam',
    Tau: 'Zet Alp The Gam Del Eps Bet, Gam Lam',
    Gem: 'Alp Tau Eps Mu Eta, Alp Bet Del Zet Gam',
    Aur: 'Alp Bet The Bet:Tau Iot Eta Eps Alp',
    Per: 'Eta Gam Alp Del Eps Xi Zet, Alp Kap Bet Rho',
    And: 'Alp Del Bet Gam, Bet Mu Nu',
    Peg: 'Alp Bet Alp:And Gam Alp, Alp Zet The Eps, Bet Eta',
    Ari: 'Gam Bet Alp 41',
    Tri: 'Alp Bet Gam Alp',
    Cyg: 'Alp Gam Eta Bet, Zet Eps Gam Del Iot Kap',
    Lyr: 'Alp Zet Del Gam Bet Zet',
    Aql: 'Bet Alp Gam Zet, Alp Del Lam, Del Eta The Bet',
    Del: 'Eps Bet Alp Gam Del Bet',
    Her: 'Eps Zet Eta Pi Eps Lam Del, Zet Bet Gam, Pi The Iot, Eta Sig Tau',
    CrB: 'The Bet Alp Gam Del Eps',
    Boo: 'Alp Eps Del Bet Gam Rho Alp, Eta Alp Zet',
    Leo: 'Alp Eta Gam Zet Mu Eps, Gam Del Bet The Alp, Del The',
    Vir: 'Alp Gam Eta Bet, Gam Del Eps, Alp Zet Del',
    CMa: 'Bet Alp Omi Del Eta, Del Eps',
    CMi: 'Alp Bet',
    Lep: 'Alp Bet Eps Mu Alp Del Gam Bet',
    Cnc: 'Alp Del Bet, Del Gam Iot',
    Cet: 'Alp Gam Del Omi Zet The Eta Bet Tau Zet',
    Oph: 'Alp Kap Del Eps Zet Eta Bet Alp',
    Sco: 'Bet Del Pi, Del Sig Alp Tau',
    Lib: 'Gam Bet Alp Sig',
    Crv: 'Gam Del Bet Eps Gam',
    Cap: 'Alp Bet Psi Ome Zet Del Gam Iot The Alp',
    Aqr: 'Eps Bet Alp Gam Zet Eta, Alp The Lam',
    CVn: 'Alp Bet',
};

export type Star = { greek: string; flamsteed: string; con: string; ra: number; dec: number; mag: number; bv: number };

/** The catalogue's rows (fixed columns), in degrees at EPOCH; those without a place or a brightness are novae and the like. */
export function readCatalogue(text: string): Star[] {
    const out: Star[] = [];
    for (const l of text.split('\n')) {
        const part = (from: number, to: number) => l.slice(from - 1, to).trim();
        if (!part(76, 77) || !part(103, 107)) continue;
        const years = EPOCH - 2000;
        const dec0 = (l[83] === '-' ? -1 : 1) * (Number(part(85, 86)) + Number(part(87, 88)) / 60 + Number(part(89, 90)) / 3600);
        const ra0 = (Number(part(76, 77)) + Number(part(78, 79)) / 60 + Number(part(80, 83)) / 3600) * 15;
        // (the catalogue's own motion of each star, in seconds of arc a year along both ways)
        const dec1 = dec0 + Number(part(155, 160)) * years / 3600, ra1 = ra0 + Number(part(149, 154)) * years / 3600 / Math.cos(dec0 * RAD);
        const [ra, dec] = precess(ra1, dec1, years / 100);
        out.push({ flamsteed: part(5, 7), greek: part(8, 10), con: part(12, 14), ra, dec, mag: Number(part(103, 107)), bv: Number(part(110, 114)) || 0 });
    }
    return out;
}

/** From J2000 to `T` centuries later (Meeus, ch. 21). */
export function precess(ra: number, dec: number, T: number): [number, number] {
    const s = RAD / 3600, zeta = (2306.2181 * T + 0.30188 * T * T) * s, z = (2306.2181 * T + 1.09468 * T * T) * s, th = (2004.3109 * T - 0.42665 * T * T) * s;
    const a = ra * RAD + zeta, d = dec * RAD;
    const A = Math.cos(d) * Math.sin(a), B = Math.cos(th) * Math.cos(d) * Math.cos(a) - Math.sin(th) * Math.sin(d), C = Math.sin(th) * Math.cos(d) * Math.cos(a) + Math.cos(th) * Math.sin(d);
    return [((Math.atan2(A, B) + z) / RAD + 360) % 360, Math.asin(C) / RAD];
}

/** The stars there are to draw, the brightest first, and each line as two of them. */
export function choose(all: Star[]): { stars: Star[]; lines: [number, number][] } {
    const seen = all.filter((s) => s.dec > SOUTHERNMOST).sort((a, b) => a.mag - b.mag);
    const find = (name: string, con: string) => {
        const [n, c = con] = name.split(':') as [string, string?];
        // (of a pair with one letter, the brighter)
        const s = seen.find((q) => q.con === c && (q.greek === n || q.flamsteed === n));
        if (!s) throw new Error(`no star ${n} in ${c}`);
        return s;
    };
    const pairs: [Star, Star][] = [];
    for (const [con, ways] of Object.entries(FIGURES)) for (const way of ways.split(',')) {
        const on = way.trim().split(' ').map((n) => find(n, con));
        for (let i = 1; i < on.length; i++) pairs.push([on[i - 1]!, on[i]!]);
    }
    const want = new Set([...seen.slice(0, BRIGHTEST), ...pairs.flat()]);
    const stars = seen.filter((s) => want.has(s)), at = new Map(stars.map((s, i) => [s, i]));
    return { stars, lines: pairs.map(([a, b]) => [at.get(a)!, at.get(b)!]) };
}

/** Rows of so many numbers, some on each line of the file. */
const rows = (v: number[][], each: number) => {
    const out: string[] = [];
    for (let i = 0; i < v.length; i += each) out.push(`    ${v.slice(i, i + each).map((r) => r.join(',')).join(', ')},`);
    return out.join('\n');
};

if (import.meta.main) {
    const file = process.argv[2];
    if (!file) { console.error('node tools/scripts/stars.ts <bsc5.dat.gz>'); process.exit(1); }
    const { stars, lines } = choose(readCatalogue(gunzipSync(readFileSync(file)).toString('latin1')));
    writeFileSync(join(import.meta.dirname, '../../apps/client/src/sky/starData.ts'), `// Made by tools/scripts/stars.ts from the Yale Bright Star Catalogue: change it there, not here.

/** Each star: right ascension and declination (degrees, ${EPOCH}), magnitude (small: bright), colour (B-V: blue below 0, red over 1.4). The brightest first. */
export const STARS: readonly number[] = [
${rows(stars.map((s) => [Number(s.ra.toFixed(2)), Number(s.dec.toFixed(2)), s.mag, s.bv]), 6)}
];

/** The constellations' lines: from one star to another, by their places in STARS. */
export const LINES: readonly number[] = [
${rows(lines, 16)}
];
`);
    console.log(`${stars.length} stars down to magnitude ${stars.at(-1)!.mag}, ${lines.length} lines`);
}
