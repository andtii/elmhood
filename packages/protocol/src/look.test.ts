import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    ACCESSORIES, BOTTOMS, DEFAULT_LOOK, HAIR, HATS, JACKET, KNIT, PETS, SKIN, STYLES, TOPS, TROUSERS,
    decodeLook, encodeLook, lookFromSeed, randomLook, sanitizeLook, seededRandom, validLook, type CharacterLook,
} from './look.ts';
import { MAX_LOOK } from './limits.ts';

const gen = (seed: number) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

/** The first version's randomLook (apps/client/src/kuller/look.ts before Look v1), to prove seeded
 *  looks (villagers, players without a figure) come out as they always did. */
function randomLookV0(r: () => number) {
    const STYLES_V0 = ['short', 'bob', 'bun', 'curls', 'beanie', 'cap'];
    const p = <T>(opts: { value: T }[]) => opts[Math.floor(r() * opts.length) % opts.length]!.value;
    const accessories = (['glasses', 'scarf', 'beard', 'bag'] as const).filter((a) => r() < (a === 'scarf' ? 0.4 : a === 'beard' ? 0.2 : 0.25));
    return { skin: p(SKIN), style: STYLES_V0[Math.floor(r() * 6) % 6]!, hair: p(HAIR), jacket: p(JACKET), trousers: p(TROUSERS), knit: p(KNIT), accessories };
}

test('a valid look stays as it is; anything unknown falls back to the default', () => {
    assert.deepEqual(sanitizeLook(DEFAULT_LOOK), DEFAULT_LOOK);
    assert.deepEqual(sanitizeLook(null), { ...DEFAULT_LOOK, accessories: [] });
    const l = sanitizeLook({ skin: '#123456', style: 'mohawk', hair: 7, jacket: '<script>', top: 'cape', bottom: 'kilt', hat: 'crown', accessories: ['glasses', 'jetpack', 'glasses'] });
    assert.equal(l.skin, DEFAULT_LOOK.skin);
    assert.equal(l.style, DEFAULT_LOOK.style);
    assert.equal(l.top, 'jacket');
    assert.equal(l.bottom, 'trousers');
    assert.equal(l.hat, 'none');
    assert.deepEqual(l.accessories, ['glasses']);
    assert.equal(sanitizeLook({ ...DEFAULT_LOOK, skin: '#7a4a32' }).skin, '#7A4A32');
});

test('a look saved before hats keeps its figure: beanie and cap become hats over short hair', () => {
    const old = { skin: '#F3C9A5', style: 'beanie', hair: '#5A3B2E', jacket: '#C9503A', trousers: '#3B4A6B', knit: '#F2C14E', accessories: ['scarf'] };
    const l = sanitizeLook(old);
    assert.equal(l.style, 'short');
    assert.equal(l.hat, 'beanie');
    assert.equal(l.top, 'jacket');
    assert.equal(l.bottom, 'trousers');
    assert.equal(sanitizeLook({ ...old, style: 'cap' }).hat, 'cap');
    assert.equal(sanitizeLook({ ...old, style: 'bob' }).hat, 'none');
    // a newer look that has both stays as it is
    assert.equal(sanitizeLook({ ...old, style: 'curls', hat: 'sunhat' }).hat, 'sunhat');
});

test('codes: k2 round-trips every choice; k1 codes from before still decode to the same figure', () => {
    const r = gen(7);
    for (let i = 0; i < 300; i++) {
        const l = randomLook(r, true);
        const c = encodeLook(l);
        assert.match(c, /^k2[a-z0-9]{10}$/);
        assert.deepEqual(decodeLook(c), l);
    }
    // k1: skin, style (4 = beanie, 5 = cap), hair, jacket, trousers, knit, accessory bits
    assert.deepEqual(decodeLook('k11450302'), sanitizeLook({ skin: SKIN[1]!.value, style: 'beanie', hair: HAIR[5]!.value, jacket: JACKET[0]!.value, trousers: TROUSERS[3]!.value, knit: KNIT[0]!.value, accessories: ['scarf'] }));
    assert.equal(decodeLook('k11450302')!.hat, 'beanie');
    assert.equal(decodeLook('k12530000')!.hat, 'cap');
    for (const bad of ['', 'x1234567', 'k1zz', 'k2123', 'k2!!!!!!!!!!', 'k30000000000']) assert.equal(decodeLook(bad), null, bad);
    assert.equal(decodeLook(undefined), null);
    // choices past a list's end draw as the default, but strict (stored codes) refuses them
    assert.ok(decodeLook('k2zzzzzzzzzz'));
    for (const bad of ['k2zzzzzzzzzz', 'k20000000900', 'k2000000z000', 'k10600000']) assert.equal(decodeLook(bad, true), null, bad);
    for (let i = 0; i < 50; i++) { const c = encodeLook(randomLook(gen(i + 1), true)); assert.equal(encodeLook(decodeLook(c, true)!), c); }
    assert.ok(decodeLook('k11450302', true));
});

test('seeded looks are the ones they always were (villagers, players without a figure)', () => {
    for (let seed = 1; seed < 400; seed++) {
        const v0 = randomLookV0(gen(seed));
        const v1 = randomLook(gen(seed));
        // same draws, same figure: a v0 beanie/cap style is the v1 hat over short hair
        assert.deepEqual(v1, sanitizeLook(v0), `seed ${seed}`);
    }
    // lookFromSeed is what RemotePlayers drew for a name without a figure code
    assert.deepEqual(lookFromSeed('Åsa'), randomLook(seededRandom('Åsa')));
    assert.deepEqual(lookFromSeed(''), DEFAULT_LOOK);
});

test('validLook takes only complete looks with known options', () => {
    assert.deepEqual(validLook(DEFAULT_LOOK), DEFAULT_LOOK);
    assert.equal(validLook({ ...DEFAULT_LOOK, top: 'cape' }), null);
    assert.equal(validLook({ ...DEFAULT_LOOK, skin: '#000000' }), null);
    assert.equal(validLook({ ...DEFAULT_LOOK, accessories: ['scarf', 'jetpack'] }), null);
    assert.equal(validLook({ skin: DEFAULT_LOOK.skin }), null);
    assert.equal(validLook('k2000000000'), null);
});

test('the options', () => {
    assert.deepEqual([SKIN, STYLES, HAIR, TOPS, JACKET, BOTTOMS, TROUSERS, HATS, KNIT, ACCESSORIES].map((o) => o.length), [6, 5, 6, 3, 6, 3, 5, 4, 5, 4]);
    const l: CharacterLook = randomLook(gen(3), true);
    assert.deepEqual(sanitizeLook(l), l);
});

test('an animal along: k3 with one digit more; without one the code is as it was', () => {
    for (const { value: pet } of PETS) {
        const l = sanitizeLook({ ...DEFAULT_LOOK, pet }), c = encodeLook(l);
        assert.match(c, pet === 'none' ? /^k2[a-z0-9]{10}$/ : /^k3[a-z0-9]{11}$/);
        assert.ok(c.length <= MAX_LOOK);
        assert.deepEqual(decodeLook(c, true), l);
        assert.deepEqual(validLook({ ...DEFAULT_LOOK, pet }), l);
    }
    const plain = encodeLook(DEFAULT_LOOK);
    assert.equal(decodeLook(`k3${plain.slice(2)}9`, true), null);              // no such animal: not stored
    assert.deepEqual(decodeLook(`k3${plain.slice(2)}9`), DEFAULT_LOOK);        // a newer page's: drawn without it
    assert.equal(validLook({ ...DEFAULT_LOOK, pet: 'drake' }), null);
});
