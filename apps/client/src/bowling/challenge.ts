import { bowlMarks, BOWL_FRAMES } from '@elmhood/protocol';

/** A fill ball can never earn another closed frame. */
export function cleanFrames(rolls: number[]) {
    const marks = bowlMarks(rolls);
    let count = 0;
    for (let i = 0; i < BOWL_FRAMES; i++) {
        const pair = marks.slice(i * 2, i * 2 + 2);
        if (pair.includes('X') || pair.includes('/')) count++;
    }
    return count;
}
