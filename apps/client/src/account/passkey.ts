// Making a passkey in this browser: the game's account panel (store.ts) and the admin page
// (src/admin/Setup.tsx) both do. Nothing of the game is imported here.

/** A request to /api/account. */
type Ask = <T>(path: string, body: object) => Promise<{ data: T | null; error?: string; code?: string }>;

export type Made = {
    /** '' when it was made, else what to tell the player */
    error: string;
    code?: string;
    /** the browser made none, or the player closed its dialog */
    refused?: boolean;
};

export const passkeysHere = () => typeof PublicKeyCredential === 'function';

const IPAD = () => /iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const IPHONE = () => /iPhone/.test(navigator.userAgent);

/** What to call a passkey made here, in the account's list. */
function deviceName(): string {
    const ua = navigator.userAgent;
    if (IPHONE()) return 'iPhone';
    if (IPAD()) return 'iPad';
    if (/Android/.test(ua)) return 'Android';
    return /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Passkey';
}

/** Why a device may save none, for the ones where we know; '' otherwise. */
export const passkeyHelp = () => IPHONE() || IPAD()
    ? `Kan din ${IPAD() ? 'iPad' : 'iPhone'} inte spara en? Den behöver en lösenkod, och att iCloud sparar lösenord: öppna Inställningar, tryck på ditt namn, sedan iCloud och Lösenord, och slå på det. Försök sedan igen.`
    : '';

/** Can this device keep a passkey itself (Face ID, Touch ID, Windows Hello, a screen lock)? */
async function keepsThem(): Promise<boolean> {
    try { return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { return false; }
}

/**
 * Makes a passkey for the account signed in. On this device if it can keep one: asked openly, iOS
 * may show a QR code and security keys instead. `elsewhere`: on whatever the player picks.
 */
export async function makePasskey(ask: Ask, elsewhere = false): Promise<Made> {
    const { startRegistration } = await import('@simplewebauthn/browser');
    const here = !elsewhere && await keepsThem();
    const make = await ask<{ flow: string; options: Parameters<typeof startRegistration>[0]['optionsJSON'] }>('/passkey/new', { label: here ? deviceName() : 'Passkey', here });
    if (!make.data) return { error: make.error ?? 'Försök igen.', code: make.code };
    let response;
    try { response = await startRegistration({ optionsJSON: make.data.options }); } catch (e) {
        const name = (e as Error).name;
        if (name === 'InvalidStateError') return { error: 'Den här enheten har redan en passkey till kontot.' };
        // also what Safari says when it won't ask: silence would look like a button that does nothing
        const closed = name === 'NotAllowedError' || name === 'AbortError';
        return { error: closed ? 'Det blev ingen passkey.' : 'Det gick inte att spara en passkey här.', refused: true };
    }
    const r = await ask('/passkey/add', { flow: make.data.flow, response });
    return { error: r.data ? '' : r.error ?? 'Försök igen.', code: r.code };
}
