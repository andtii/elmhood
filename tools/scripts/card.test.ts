import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { icoOf, iconSvg } from './cardFiles.ts';
import { jpegSize } from './newsFiles.ts';

const CLIENT = resolve(import.meta.dirname, '../../apps/client'), PUBLIC = join(CLIENT, 'public'), SITE = 'https://elmhood.com';
const html = readFileSync(join(CLIENT, 'index.html'), 'utf8');
const meta = (name: string) => [...html.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]*)"/g)].filter((m) => m[1] === name).map((m) => m[2]!);
const one = (name: string) => { const all = meta(name); assert.equal(all.length, 1, name); return all[0]!; };
const file = (address: string) => { assert.ok(address.startsWith(`${SITE}/`), address); return join(PUBLIC, address.slice(SITE.length)); };
const pngSize = (b: Buffer) => { assert.equal(b.subarray(1, 4).toString(), 'PNG'); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

describe('what a shared link shows', () => {
    it('is Swedish, short enough not to be cut off, and names the game and the town', () => {
        assert.ok(html.includes('<html lang="sv">'));
        const title = /<title>(.+)<\/title>/.exec(html)![1]!;
        for (const t of [title, one('og:title'), one('twitter:title')]) { assert.match(t, /Elmhood.*Älmhult/); assert.ok(t.length < 60, t); }
        for (const d of ['description', 'og:description', 'twitter:description'].map(one)) assert.ok(d.length > 60 && d.length < 155, d);
        assert.deepEqual([one('og:type'), one('og:site_name'), one('og:locale'), one('og:url'), one('twitter:card')], ['website', 'Elmhood', 'sv_SE', `${SITE}/`, 'summary_large_image']);
        assert.ok(html.includes(`<link rel="canonical" href="${SITE}/" />`));
        assert.equal(one('og:image:alt'), one('twitter:image:alt'));
    });
    it('has a picture of the size it says, small enough for WhatsApp', () => {
        const address = one('og:image'), jpg = readFileSync(file(address));
        assert.equal(one('twitter:image'), address);
        assert.match(address, /\/share\/elmhood-[0-9a-f]{10}\.jpg$/);
        assert.equal(readdirSync(join(PUBLIC, 'share')).length, 1);   // the one before it is gone
        assert.deepEqual(jpegSize(jpg), { w: Number(one('og:image:width')), h: Number(one('og:image:height')) });
        assert.deepEqual(jpegSize(jpg), { w: 1200, h: 630 });
        assert.ok(jpg.length < 300_000);
        assert.equal(one('og:image:type'), 'image/jpeg');
    });
});

describe('the icons', () => {
    it('are there, as large as the manifest and the page say', () => {
        const m = JSON.parse(readFileSync(join(PUBLIC, 'manifest.webmanifest'), 'utf8')) as { name: string; lang: string; start_url: string; display: string; icons: { src: string; sizes: string; type: string; purpose?: string }[] };
        assert.deepEqual([m.name, m.lang, m.start_url, m.display], ['Elmhood', 'sv', '/', 'standalone']);
        assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
        for (const i of m.icons) {
            const b = readFileSync(join(PUBLIC, i.src));
            if (i.type !== 'image/png') continue;
            assert.equal(`${pngSize(b)[0]}x${pngSize(b)[1]}`, i.sizes);
        }
        assert.deepEqual(pngSize(readFileSync(join(PUBLIC, 'apple-touch-icon.png'))), [180, 180]);
        assert.equal(readFileSync(join(PUBLIC, 'favicon.ico')).readUInt16LE(2), 1);
        for (const [, href] of html.matchAll(/<link rel="(?:icon|apple-touch-icon|manifest)"[^>]* href="([^"]+)"/g)) assert.ok(existsSync(join(PUBLIC, href!)), href);
    });
    it('lose their corners where the phone cuts them itself', () => {
        const svg = readFileSync(join(PUBLIC, 'favicon.svg'), 'utf8');
        assert.ok(iconSvg(svg, 'round').includes('rx="14"'));
        assert.ok(!iconSvg(svg, 'full').includes('rx="14"'));
        assert.ok(iconSvg(svg, 'maskable').includes('viewBox="-10 -18 84 84"'));
        assert.doesNotMatch(iconSvg(svg, 'maskable'), /clip-?path/i);
    });
    it('make an .ico of one PNG', () => {
        const ico = icoOf(Buffer.from('png'), 32);
        assert.deepEqual([ico.readUInt16LE(2), ico.readUInt16LE(4), ico[6], ico.readUInt32LE(14), ico.subarray(ico.readUInt32LE(18)).toString()], [1, 1, 32, 3, 'png']);
    });
});
