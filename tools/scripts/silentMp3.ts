// A silent MP3 of a given length, made without an encoder: MPEG-1 Layer III frames at 32 kbps,
// 44.1 kHz, mono, whose side information and main data are all zeros (no coded samples, so every
// frame decodes to silence). The browser check serves these in place of the radio's songs, which
// live in R2 and are not on the CI runner (apps/client/vite.config.ts, ELMHOOD_RADIO_STANDIN).

/** samples per Layer III frame, and the sample rate */
const SPF = 1152, RATE = 44100;
/** 144 × bitrate / sample rate: 104.49 bytes, so frames take the padding byte in turn and the
 *  file is exactly 32 kbps (browsers seek by the bitrate) */
const PER_FRAME = (144 * 32000) / RATE;
/** frame header: sync, MPEG-1, Layer III, no CRC; 32 kbps, 44.1 kHz (padding bit in byte 2); mono */
const header = (pad: boolean) => [0xff, 0xfb, pad ? 0x12 : 0x10, 0xc0];

/** a constant-bitrate silent MP3 at least `seconds` long */
export function silentMp3(seconds: number): Buffer {
    const frames = Math.max(1, Math.ceil((seconds * RATE) / SPF));
    const out = Buffer.alloc(Math.floor(frames * PER_FRAME));
    for (let i = 0, at = 0; i < frames; i++) {
        const size = Math.floor((i + 1) * PER_FRAME) - Math.floor(i * PER_FRAME);
        out.set(header(size > Math.floor(PER_FRAME)), at);
        at += size;
    }
    return out;
}

/** how long `silentMp3` output plays */
export const silentSeconds = (buf: Buffer) => (buf.length * 8) / 32000;
