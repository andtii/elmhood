import { expect, test } from 'vitest';
import { fullSound, micAudio, setFullSound } from './fullSound.ts';

test('full sound asks for the mic without echo cancellation (no voice processing), else as a voice chat', () => {
    expect(micAudio(false)).toMatchObject({ echoCancellation: true, noiseSuppression: true, autoGainControl: true });
    expect(micAudio(true)).toMatchObject({ echoCancellation: false, noiseSuppression: false, autoGainControl: false });
});

test('the choice is kept on the device, off by default, and an open mic is opened anew', () => {
    expect(fullSound.on).toBe(false);
    let reopened = 0;
    setFullSound(true, () => { reopened++; });
    expect(localStorage.getItem('elmhood:fullsound')).toBe('1');
    setFullSound(true, () => { reopened++; });
    expect(reopened).toBe(1);
    setFullSound(false, () => { reopened++; });
    expect(localStorage.getItem('elmhood:fullsound')).toBeNull();
    expect(reopened).toBe(2);
});
