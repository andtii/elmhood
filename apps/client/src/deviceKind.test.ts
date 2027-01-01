import { describe, expect, it } from 'vitest';
import { isCar, touchFirst, touchParam } from './deviceKind.ts';

const TESLA = 'Mozilla/5.0 (X11; GNU/Linux) AppleWebKit/537.36 (KHTML, like Gecko) Chromium/108.0.5359.215 Chrome/108.0.5359.215 Safari/537.36 Tesla/2024.44.25.2';
const LINUX = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const sign = (agent: string, more: Partial<{ coarse: boolean; touchPoints: number; choice: string | null }> = {}) => ({ agent, coarse: false, touchPoints: 0, choice: null, ...more });

describe('touch controls', () => {
    it("a Tesla's screen gets them, though its browser says its pointer is fine", () => {
        expect(isCar(TESLA)).toBe(true);
        expect(touchFirst(sign(TESLA))).toBe(true);
        expect(touchFirst(sign(TESLA, { touchPoints: 10 }))).toBe(true);
    });
    it('a computer does not, a phone and an iPad do', () => {
        expect(touchFirst(sign(LINUX))).toBe(false);
        expect(touchFirst(sign(MAC))).toBe(false);
        expect(touchFirst(sign(MAC, { touchPoints: 5 }))).toBe(true);
        expect(touchFirst(sign(LINUX, { coarse: true }))).toBe(true);
        expect(isCar('Mozilla/5.0 Teslagram')).toBe(false);
    });
    it('what was chosen goes first', () => {
        expect(touchFirst(sign(LINUX, { choice: 'on' }))).toBe(true);
        expect(touchFirst(sign(TESLA, { choice: 'off' }))).toBe(false);
        expect(touchParam('?touch=on')).toBe('on');
        expect(touchParam('?pos=1,2&touch=0')).toBe('off');
        expect(touchParam('?touch=auto')).toBeNull();
        expect(touchParam('?pos=1,2')).toBeUndefined();
    });
});

describe('an iPad', () => {
    it('is one when it says so, or says it is a Mac with touch points', async () => {
        const { isIPad } = await import('./deviceKind.ts');
        const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15';
        expect(isIPad('Mozilla/5.0 (iPad; CPU OS 16_7 like Mac OS X)', 5)).toBe(true);
        expect(isIPad(MAC, 5)).toBe(true);
        expect(isIPad(MAC, 0)).toBe(false);
        expect(isIPad('Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X)', 5)).toBe(false);
    });
});
