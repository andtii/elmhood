// A short line at the top of the screen for a moment ("Du hittade en kantarell!"), for anything that has one to
// say (Say.tsx shows it). A new one takes the place of the one before.
import { signal } from 'sigx';

export const said = signal({ line: '' });
let timer = 0;

export function say(line: string, ms = 2600) {
    said.line = line;
    clearTimeout(timer);
    timer = window.setTimeout(() => { said.line = ''; }, ms);
}
