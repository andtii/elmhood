import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { SERVER_WORDS, serverText } from './serverText.ts';

// vitest runs in apps/client: the server is two folders up
const dir = `${process.cwd()}/../../server/src`;
/** The error texts the server sends: what it returns or replies as an error. */
const sent = [...new Set(readdirSync(dir).filter((f) => f.endsWith('.velt')).flatMap((f) =>
    [...readFileSync(`${dir}/${f}`, 'utf8').matchAll(/(?:return|message:|err =|error:) *"([a-z][^"]*)"/g)].map((m) => m[1]!)))];
/** English, by its words (the Swedish ones have å, ä, ö or Swedish words). */
const ENGLISH = /\b(the|you|your|too|not|no|is|has|first|already|unknown|bad|need|needs|required|cannot|every|somebody|that|out|moved|owning|clients|say|send)\b/;

describe('the server\'s errors in Swedish', () => {
    it('every English error the server sends has its Swedish', () => {
        const english = sent.filter((m) => ENGLISH.test(m));
        expect(english.length).toBeGreaterThan(30);
        expect(english.filter((m) => !SERVER_WORDS[m])).toEqual([]);
    });
    it('Swedish and unknown texts pass as they are; the protocol\'s reload in Swedish', () => {
        expect(serverText('inga hopp under spelet')).toBe('inga hopp under spelet');
        expect(serverText('teleporting too often')).toBe('Ett hopp i sekunden: försök igen strax.');
        expect(serverText('protocol 41 required, got 40: reload the page')).toBe('Spelet har uppdaterats: ladda om sidan.');
    });
});
