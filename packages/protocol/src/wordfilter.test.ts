import test from 'node:test';
import assert from 'node:assert/strict';
import { WordFilter } from './wordfilter.ts';

// made-up words: the real list is never in the repo
const f = new WordFilter('# a test list\nBlorf, snibbel\n=trak\r\n=il\nklåpp\n1488\n');

test('reads the list: comments, commas, whole words', () => {
    assert.equal(f.size(), 6);
    assert.equal(new WordFilter('').size(), 0);
    assert.equal(new WordFilter('').hit('blorf'), false);
    assert.equal(new WordFilter(' \n,, =\n#x').size(), 0);
});

test('ordinary lines pass', () => {
    for (const s of ['', 'Hej på dig! Ska vi åka till IKEA? 👋🏽', 'klockan 14:88', 'tåget går 14.48', 'bl orflig', 'tab lorfen', 'mina bl, orfeus', '🚂🚃🚃', '!!! ||| 111', 'Хорошо, идём'])
        assert.equal(f.hit(s), false, s);
});

test('a listed word, anywhere in a word', () => {
    for (const s of ['blorf', 'din blorf!', 'superblorfen', '(blorf)', 'hej,blorf,hej']) assert.equal(f.hit(s), true, s);
});

test('with = only as a word of its own', () => {
    for (const s of ['trak', 'en trak.', 'TRAK!', 't r a k', 'traaaak', 'tràk', 'tr4k']) assert.equal(f.hit(s), true, s);
    for (const s of ['trakt', 'kontrakt', 'traak', 'tra k', 'en tra kar', '11', 'kl 11', 'illa', 'i l']) assert.equal(f.hit(s), false, s);
});

test('å, ä and ö are letters of their own in a whole word', () => {
    const g = new WordFilter('=blor\n=snår\nträf');
    for (const s of ['blor', 'blór', 'snår', 'SNÅR', 'traf', 'träf', 'xtråfx']) assert.equal(g.hit(s), true, s);
    for (const s of ['blör', 'Blör', 'snar', 'snär']) assert.equal(g.hit(s), false, s);
});

test('case and accents', () => {
    for (const s of ['BLORF', 'BlOrF', 'blörf', 'blörf', 'b̶l̶o̶r̶f̶', 'klapp', 'KLÄPP']) assert.equal(f.hit(s), true, s);
});

test('letters that only look alike', () => {
    for (const s of ['bl0rf', 'b1orf', 'b|orf', 'b!orf', 'bl○rf'.replace('○', 'о'), 'вlοrf', 'ｂｌｏｒｆ', 'ＢＬＯＲＦ', '𝓫𝓵𝓸𝓻𝓯', '𝗕𝗟𝗢𝗥𝗙', 'ⓑⓛⓞⓡⓕ', '🅱🅻🅾🆁🅵', '🇧🇱🇴🇷🇫', 'ʙʟᴏʀꜰ', '5n1bb3l', '$n!bb€|', 'sn¡bbel'.replace('¡', 'і')])
        assert.equal(f.hit(s), true, s);
});

test('letters drawn out or set apart', () => {
    for (const s of ['blooorf', 'bblloorrff', 'b l o r f', 'b.l.o.r.f', 'b-l_o*r/f', 'hej b l o r f hej', 'blo rf', 'blo-rf', 'b🍎l🍎o🍎r🍎f', 'bl​o­rf', 'bl o r fen', 'x b l o rf'])
        assert.equal(f.hit(s), true, s);
});

test('numbers', () => {
    for (const s of ['1488', 'år 1488!']) assert.equal(f.hit(s), true, s);
    for (const s of ['1487', '14 april 88']) assert.equal(f.hit(s), false, s);
});

test('a long line made to be slow is not', () => {
    const slow = new WordFilter(Array.from({ length: 300 }, (_, i) => `ililil${'il'.repeat(i % 5)}x`).join('\n'));
    const t0 = performance.now();
    assert.equal(slow.hit('a' + '1'.repeat(199)), false);
    assert.ok(performance.now() - t0 < 500);
});
