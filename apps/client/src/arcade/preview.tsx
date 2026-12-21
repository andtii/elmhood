// Dev shortcut through the real cabinet, including loading, controls and restart.
import { defineApp } from 'sigx';
import { ArcadeHud } from './ArcadeHud.tsx';
import { arcadeUi } from './store.ts';
import { TOUCH } from '../device.ts';
import { ambienceBus } from '../ambience/bus.ts';

function unlock() {
    const { ac, master } = ambienceBus();
    master.gain.value = 0.65;
    void ac.resume();
}
window.addEventListener('keydown', unlock, { once: true });
window.addEventListener('pointerdown', unlock, { once: true });
document.body.classList.toggle('touch-ui', TOUCH);
Object.assign(window, { __arcade: {} });
const { game, title } = document.body.dataset;
Object.assign(arcadeUi, { open: true, game, title });
defineApp(<ArcadeHud />).mount('#app');

// Leaving the standalone cabinet returns to the local town.
const check = window.setInterval(() => {
    if (!arcadeUi.open) {
        clearInterval(check);
        location.assign('/');
    }
}, 150);
