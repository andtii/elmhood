// Dev page opens the same cabinet session without starting the town.
import '../../sky/worldShading.ts';
import { ambienceBus } from '../../ambience/bus.ts';

import { defineApp } from 'sigx';
import { ArcadeHud } from '../ArcadeHud.tsx';
import { arcadeUi } from '../store.ts';
import { TOUCH } from '../../device.ts';

function unlock() {
    const { ac, master } = ambienceBus();
    master.gain.value = .65;
    void ac.resume();
}
window.addEventListener('keydown', unlock, { once: true });
window.addEventListener('pointerdown', unlock, { once: true });

document.body.classList.toggle('touch-ui', TOUCH);
Object.assign(window, { __arcade: {} });
Object.assign(arcadeUi, { game: 'ralsrusch', title: 'Rälsrusch', open: true });
defineApp(<ArcadeHud />).mount('#app');
