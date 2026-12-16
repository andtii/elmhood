import { describe, expect, it } from 'vitest';
import { typingIn } from './typing.ts';

describe('typingIn', () => {
    it('is true in what one writes in, and nowhere else', () => {
        for (const tag of ['input', 'textarea']) expect(typingIn(document.createElement(tag)), tag).toBe(true);
        expect(typingIn({ tagName: 'DIV', isContentEditable: true })).toBe(true);
        for (const tag of ['canvas', 'button', 'body', 'div']) expect(typingIn(document.createElement(tag)), tag).toBe(false);
        expect(typingIn(null)).toBe(false);
        expect(typingIn(window)).toBe(false);
    });
});
