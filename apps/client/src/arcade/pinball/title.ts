import { orPad } from '../words.ts';
import type { TableDef } from '../games/flipper.ts';
import { palette } from './print.ts';

function part<K extends keyof HTMLElementTagNameMap>(tag: K, name: string, text = '') {
    const el = document.createElement(tag);
    el.className = name;
    el.textContent = text;
    return el;
}

/** The live attract game continues behind the marquee. Never show its score as the player's. */
export function titleScreen(table: TableDef, start: () => void) {
    const theme = palette[table.reward];
    const root = part('div', 'pin-title');
    const card = part('section', 'pin-marquee');
    card.dataset.route = table.route;
    card.style.setProperty('--pin-ink', theme.ink);
    const brand = part('div', 'pin-brand', 'ELMHOOD  •  FLIPPER');
    const title = part('h2', 'pin-name', theme.name);
    const sub = part('div', 'pin-sub', theme.sub);
    const goal = part('div', 'pin-goal', table.objective);
    const record = part('div', 'pin-record');
    const button = part('button', 'pin-start', 'Starta spel');
    button.type = 'button';
    button.addEventListener('click', start);
    const hint = part('div', 'pin-shortcut', orPad('Mellanslag  /  Enter', (k) => k.a));
    card.append(brand, title, sub, goal, button, hint, record);
    root.append(card);
    return {
        root,
        update(phase: 'ready' | 'play' | 'over', score: number, best: string) {
            root.hidden = phase === 'play';
            if (root.hidden) return;
            if (root.dataset.phase !== phase) {
                root.dataset.phase = phase;
                goal.textContent = phase === 'ready' ? table.objective : 'Spel slut  •  ' + score + ' poäng';
                button.textContent = phase === 'ready' ? 'Starta spel' : 'Spela igen';
            }
            if (record.textContent !== best) record.textContent = best;
        },
    };
}
