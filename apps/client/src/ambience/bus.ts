// Where every sound of the town goes out: one gain ("Omgivning" in the menu, ducked under voices
// and the radio) on the one AudioContext the voice chat plays on (three's shared one), so the
// browser's autoplay rules are dealt with once (voice/unlock.ts). Sounds outdoors go to
// `outdoors`, which is muffled while you are inside a hall.
import { AudioContext as ThreeAudioContext } from 'three';

export type Bus = { ac: AudioContext; master: GainNode; outdoors: BiquadFilterNode };
let bus: Bus | null = null;

export function ambienceBus(): Bus {
    if (!bus) {
        const ac = ThreeAudioContext.getContext() as unknown as AudioContext;
        const master = ac.createGain();
        master.gain.value = 0; // Ambience.tsx opens it
        master.connect(ac.destination);
        const outdoors = ac.createBiquadFilter();
        outdoors.type = 'lowpass';
        outdoors.frequency.value = 20000;
        outdoors.connect(master);
        bus = { ac, master, outdoors };
    }
    return bus;
}
