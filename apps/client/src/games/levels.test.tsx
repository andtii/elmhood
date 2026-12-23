// The one row of buttons for the computer's strength, as every table and lane has it.
import { expect, it } from 'vitest';
import { render } from 'sigx';
import { Levels } from './Levels.tsx';

it('says what the strengths are for, marks the one chosen and sends its number', () => {
    const root = document.createElement('div'), sent: number[] = [];
    render(<Levels level={2} alone="Ensam" set={(n) => sent.push(n)} />, root);
    const buttons = [...root.querySelectorAll('button')];
    expect(root.textContent).toBe('EnsamMot datorn:NybörjareLättMedelSvår');
    expect(buttons.filter((b) => b.className === 'on').map((b) => b.textContent)).toEqual(['Lätt']);
    for (const b of buttons) b.click();
    expect(sent).toEqual([0, 1, 2, 3, 4]);
    render(null, root);
});
