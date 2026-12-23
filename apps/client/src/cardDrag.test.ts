import { expect, test } from 'vitest';
import { gesture, HOLD, MOVE } from './cardDrag.ts';

test('a mouse drags once it has moved a few pixels, and a press that hasn\'t is a click', () => {
    expect(gesture('press', true, MOVE - 1, 2000)).toBe('press');
    expect(gesture('press', true, MOVE, 10)).toBe('drag');
});

test('a finger scrolls when it moves first, and picks the card up when it holds still', () => {
    expect(gesture('press', false, MOVE, 50)).toBe('scroll');
    expect(gesture('press', false, 2, HOLD - 1)).toBe('press');
    expect(gesture('press', false, 2, HOLD)).toBe('held');
    expect(gesture('held', false, 1, HOLD + 100)).toBe('held');
    expect(gesture('held', false, 20, HOLD + 100)).toBe('drag');
});

test('a drag stays a drag, and a scroll a scroll', () => {
    expect(gesture('drag', false, 0, 0)).toBe('drag');
    expect(gesture('scroll', true, 100, 5000)).toBe('scroll');
});
