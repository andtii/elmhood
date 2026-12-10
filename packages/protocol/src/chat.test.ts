import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanChat, CHAT_MAX_TEXT } from './chat.ts';

test('a line keeps its letters and emoji', () => {
    assert.equal(cleanChat('Hej på dig! Ska vi åka till IKEA? 👋🏽'), 'Hej på dig! Ska vi åka till IKEA? 👋🏽');
    assert.equal(cleanChat('👨‍👩‍👧'), '👨‍👩‍👧');
});

test('one line, no runs of spaces, trimmed', () => {
    assert.equal(cleanChat('  hej\n\n  där\t du \r\n'), 'hej där du');
    assert.equal(cleanChat(' \n\t '), '');
});

test('hidden characters go: control, zero-width, the ones that turn text round', () => {
    assert.equal(cleanChat('a\u0000b\u0007c​d‮e⁦f﻿g'), 'abcdefg');
    assert.equal(cleanChat('​‮'), '');
});

test('a long line is cut, never inside an emoji', () => {
    assert.equal([...cleanChat('å'.repeat(500))].length, CHAT_MAX_TEXT);
    const s = cleanChat('👋'.repeat(500));
    assert.equal([...s].length, CHAT_MAX_TEXT);
    assert.ok(s.isWellFormed());
    assert.equal([...cleanChat('a '.repeat(300))].length <= CHAT_MAX_TEXT, true);
    assert.equal(cleanChat('a '.repeat(300)).endsWith(' '), false);
});
