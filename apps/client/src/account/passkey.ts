// Making a passkey in this browser: the game's account panel (store.ts) and the admin page
// (src/admin/Setup.tsx) both do. Nothing of the game is imported here but deviceKind.ts, which imports nothing.
import { isIPad } from '../deviceKind.ts';

/** A request to /api/account. */
type Ask = <T>(path: string, body: object) => Promise<{ data: T | null; error?: string; code?: string }>;

export type Made = {
    /** '' when it was made, else what to tell the player */
    error: string;
    code?: string;
    /** no passkey came of it, and what there is to do then. `none`: the browser made none, or the player closed its dialog; `had`: the device has one already */
    refused?: 'none' | 'had';
};

/** A passkey for another device, made from one that is signed in: what the button says, and what comes. */
export const OTHER_DEVICE = 'Lägg till en annan enhet (telefon, surfplatta)';
export const OTHER_HOW = 'Du får en QR-kod att läsa av med den andra enhetens kamera. Bluetooth måste vara på i båda.';
/** For whoever stands with the new device and has the passkey on another. */
export const ON_OTHER = `Din passkey finns på en annan enhet. Öppna Elmhood där, gå till menyn, Konto, ”${OTHER_DEVICE}”, och läs av koden med den här enheten.`;

export const passkeysHere = () => typeof PublicKeyCredential === 'function';

const IPAD = () => isIPad(navigator.userAgent, navigator.maxTouchPoints);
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
 * may show a QR code and security keys instead. `elsewhere`: on another device, by a QR code.
 */
export async function makePasskey(ask: Ask, elsewhere = false): Promise<Made> {
    const { startRegistration } = await import('@simplewebauthn/browser');
    const here = !elsewhere && await keepsThem();
    const make = await ask<{ flow: string; options: Parameters<typeof startRegistration>[0]['optionsJSON'] }>('/passkey/new', { label: here ? deviceName() : elsewhere ? 'Annan enhet' : 'Passkey', here, phone: elsewhere });
    if (!make.data) return { error: make.error ?? 'Försök igen.', code: make.code };
    let response;
    try { response = await startRegistration({ optionsJSON: make.data.options }); } catch (e) {
        const name = (e as Error).name;
        if (name === 'InvalidStateError') return { error: elsewhere ? 'Den enheten har redan en passkey till kontot. Logga in med den där.' : 'Den här enheten har redan en passkey till kontot. Logga in med den.', refused: 'had' };
        // also what Safari says when it won't ask: silence would look like a button that does nothing
        const closed = name === 'NotAllowedError' || name === 'AbortError';
        return { error: closed ? 'Det blev ingen passkey.' : 'Det gick inte att spara en passkey här.', refused: 'none' };
    }
    const r = await ask('/passkey/add', { flow: make.data.flow, response });
    return { error: r.data ? '' : r.error ?? 'Försök igen.', code: r.code };
}
