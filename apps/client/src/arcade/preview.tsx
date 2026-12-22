// Dev shortcut through the real cabinet, including loading, controls and restart.
import './preview.css';
import { defineApp } from 'sigx';
import { NO_PAD, type Pad } from './games/types.ts';
import type { Practice } from './session.ts';
import { ArcadeHud } from './ArcadeHud.tsx';
import { arcadeUi } from './store.ts';
import { TOUCH } from '../device.ts';
import { ambienceBus } from '../ambience/bus.ts';

function unlock() {
    const { ac, master } = ambienceBus();
    master.gain.value = 0.65;
    void ac.resume();
}
window.addEventListener('keydown', unlock, { once: true, capture: true });
window.addEventListener('pointerdown', unlock, { once: true });
document.body.classList.toggle('touch-ui', TOUCH);
Object.assign(window, { __arcade: {} });
const { game, title } = document.body.dataset;
Object.assign(arcadeUi, { open: true, game, title });
// Optional same-keyboard practice. Install before Session captures the first player's keys.
function localPractice(): Practice {
    const practice: Practice = {};
    const nav = document.createElement('nav');
    nav.className = 'practice';
    nav.setAttribute('aria-label', 'Antal spelare');
    document.body.append(nav);
    const buttons = ['Solo', '2 spelare'].map((label, i) => {
        const button = document.createElement('button');
        button.textContent = label;
        button.dataset.players = String(i + 1);
        button.setAttribute('aria-pressed', String(i === 0));
        nav.append(button);
        return button;
    });
    for (const button of buttons) button.onclick = () => {
        button.blur();
        practice.partner = button.dataset.players === '2' ? { held: { ...NO_PAD }, hits: { ...NO_PAD } } : undefined;
        for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
    };
    const second: Record<string, keyof Pad> = document.body.dataset.practice === 'adw'
        ? { KeyA: 'left', KeyD: 'right', KeyW: 'a' }
        : {
            ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Slash: 'a', Period: 'b', ShiftRight: 'a', Enter: 'b',
        };
    function key(e: KeyboardEvent) {
        const k = second[e.code];
        if (k && practice.partner) {
            e.preventDefault(); e.stopImmediatePropagation();
            const down = e.type === 'keydown';
            if (down && !e.repeat) practice.partner.hits[k] = true;
            practice.partner.held[k] = down;
        }
    }
    window.addEventListener('keydown', key, true);
    window.addEventListener('keyup', key, true);
    window.addEventListener('blur', () => {
        if (practice.partner) {
            Object.assign(practice.partner.held, NO_PAD);
            Object.assign(practice.partner.hits, NO_PAD);
        }
    });
    return practice;
}
const practice = document.body.hasAttribute('data-practice') ? localPractice() : undefined;
defineApp(<ArcadeHud practice={practice} />).mount('#app');

// Leaving the standalone cabinet returns to the local town.
const check = window.setInterval(() => {
    if (!arcadeUi.open) {
        clearInterval(check);
        location.assign('/');
    }
}, 150);
