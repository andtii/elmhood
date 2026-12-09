import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkName, nameKey, parseBlocklist } from './names.ts';

const ok = (n: string) => { const r = checkName(n); assert.ok(r.ok, `${n}: ${r.ok ? '' : r.error}`); return r.ok ? r.name : ''; };
const no = (n: unknown, list = parseBlocklist('')) => assert.equal(checkName(n, list).ok, false, String(n));

test('ordinary names pass, tidied', () => {
    assert.equal(ok('Åsa i Älmhult'), 'Åsa i Älmhult');
    assert.equal(ok('  Bo  '), 'Bo');
    assert.equal(ok('Anna   Karin'), 'Anna Karin');
    assert.equal(ok("O'Brien-Smith"), "O'Brien-Smith");
    assert.equal(ok('kalle_b.'), 'kalle_b.');
    assert.equal(ok('Zoë Müller'), 'Zoë Müller');
    assert.equal(ok('Anna 2024'), 'Anna 2024');
    // NFC: a decomposed å becomes one character
    assert.equal(ok('Åsa'), 'Åsa');
});

test('length, characters and digits', () => {
    no('');
    no('A');
    no('abcdefghijklmnopqrstu');      // 21
    ok('abcdefghijklmnopqrst');        // 20
    no('Anna 🌲');                     // emoji
    no('Anna​Karin');             // zero-width space
    no('Аnna');                        // Cyrillic А
    no('Anna<script>');
    no('12345');                       // no letter
    no('Anna 12345');                  // five digits
    no(42);
    no(null);
});

test('the name key folds case, accents, leetspeak and separators', () => {
    assert.equal(nameKey('Åsa i Älmhult'), 'asaialmhult');
    assert.equal(nameKey('4DM1N'), 'admln'); // 4 -> a, 1 -> l
    assert.equal(nameKey('Kalle_B.'), 'kalleb');
    assert.equal(nameKey('Anna-Karin'), nameKey('anna karin'));
});

test('reserved names, also folded and inside longer names', () => {
    for (const n of ['Admin', 'ADMIN', 'Adm1n', '4dm1n', 'Älmhult', 'Almhult', 'Elmhood', 'Moderator', 'Mod', 'Mod Kalle', 'IKEA', 'Polisen', 'AdminBo', 'Bo Admin', 'Server', 'Guest']) no(n);
    ok('Åsa i Älmhult');
    // short reserved words only as a whole word: these are ordinary names
    ok('Modesty');
    ok('Edmond');
    ok('Ikeda');                       // "ikea" is not inside it
});

test('the private blocklist: anywhere, or whole words with =', () => {
    const list = parseBlocklist('badword\n=meh, # a comment\n');
    no('xxBadWordxx', list);
    no('B4dw0rd', list);
    no('Meh', list);
    no('Bo Meh', list);
    assert.ok(checkName('Mehmet', list).ok);
    assert.ok(checkName('Anna', list).ok);
    assert.deepEqual(parseBlocklist(undefined), { inside: [], words: [] });
});
