// Whether a device gets the touch controls (pure, tested; used once at start by device.ts).
// A car's screen is a touch screen, but a Tesla's browser says its pointer is fine (like a mouse) and
// gives itself out as Linux: tell it by its own word in the user agent. Anyone can also choose:
// `?touch=on` or `?touch=off` in the address is kept on the device (`elmhood:touch`), `?touch=auto`
// goes back to the guess.

export type TouchSigns = {
    /** navigator.userAgent */
    agent: string;
    /** matchMedia('(pointer: coarse)') */
    coarse: boolean;
    /** navigator.maxTouchPoints */
    touchPoints: number;
    /** what was chosen: 'on' or 'off', else nothing */
    choice?: string | null;
};

/** A car's browser with a touch screen and no keyboard. */
export const isCar = (ua: string) => /\bTesla\/\d/.test(ua);

/** An iPad: it says so, or (iPadOS) it says it is a Mac, and a Mac has no touch points. */
export const isIPad = (agent: string, touchPoints: number): boolean => /iPad/.test(agent) || (/Macintosh/.test(agent) && touchPoints > 1);

/** Whether the device is a touch-first one, whatever was chosen. */
export function touchDevice(d: TouchSigns): boolean {
    return d.coarse || isIPad(d.agent, d.touchPoints) || /iPhone|Android/.test(d.agent) || isCar(d.agent);
}

/** Whether to show the on-screen controls. */
export const touchFirst = (d: TouchSigns): boolean => (d.choice === 'on' ? true : d.choice === 'off' ? false : touchDevice(d));

/** What `?touch=` says to keep: 'on', 'off', null to forget it (`auto`), or undefined when it isn't there. */
export function touchParam(search: string): 'on' | 'off' | null | undefined {
    const v = new URLSearchParams(search).get('touch');
    if (v === 'on' || v === '1') return 'on';
    if (v === 'off' || v === '0') return 'off';
    if (v === 'auto') return null;
    return undefined;
}
