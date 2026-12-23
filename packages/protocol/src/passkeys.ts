// Passkeys (WebAuthn), by way of @simplewebauthn/server: making and checking what the browser's
// authenticator signs. Only for the Worker and the dev middleware: not exported from index.ts, so
// the library never reaches the page.
import {
    generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse,
    type AuthenticationResponseJSON, type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { base64url, fromBase64url } from './jointoken.ts';

/** A passkey as the store keeps it. `publicKey`: COSE, base64url. */
export type StoredPasskey = { id: string; publicKey: string; counter: number; transports: string[] };
/** Where the page is: `rpId` its host name, `origin` its origin. */
export type Site = { rpId: string; origin: string };

/** Where a new passkey is to be kept. '': whatever the player picks; `here`: by this very device (Face ID, Windows Hello), not by a phone or a
 *  security key; `phone`: by another device, so the browser goes straight to its QR code. That is the hint `hybrid`, and `cross-platform` for the
 *  browsers that know no hints (WebAuthn level 3, 5.8.8): the library sets both. */
export type PasskeyPlace = '' | 'here' | 'phone';

/** Options for navigator.credentials.create: a passkey the browser can find by itself at sign-in. */
export const newPasskeyOptions = (site: Site, playerId: string, name: string, have: StoredPasskey[], place: PasskeyPlace = '') => generateRegistrationOptions({
    rpName: 'Elmhood', rpID: site.rpId,
    userName: name, userDisplayName: name, userID: new TextEncoder().encode(playerId),
    attestationType: 'none',
    excludeCredentials: have.map((k) => ({ id: k.id, transports: k.transports })),
    authenticatorSelection: { residentKey: 'required', userVerification: 'required', ...(place === 'here' ? { authenticatorAttachment: 'platform' as const } : {}) },
    ...(place === 'phone' ? { preferredAuthenticatorType: 'remoteDevice' as const } : {}),
});

/** The new passkey, or null if the answer doesn't hold. */
export async function checkNewPasskey(site: Site, challenge: string, response: unknown): Promise<StoredPasskey | null> {
    try {
        const r = await verifyRegistrationResponse({
            response: response as RegistrationResponseJSON, expectedChallenge: challenge, expectedOrigin: site.origin, expectedRPID: site.rpId, requireUserVerification: true,
        });
        if (!r.verified) return null;
        const c = r.registrationInfo.credential;
        return { id: c.id, publicKey: base64url(c.publicKey), counter: c.counter, transports: c.transports ?? [] };
    } catch { return null; }
}

/** Options for navigator.credentials.get: whichever of the player's passkeys for this site. */
export const askPasskeyOptions = (site: Site) => generateAuthenticationOptions({ rpID: site.rpId, userVerification: 'required' });

/** Which passkey an answer is from (not checked yet), or ''. */
export const passkeyIdOf = (response: unknown): string => {
    const id = (response as { id?: unknown } | null)?.id;
    return typeof id === 'string' && id.length <= 1400 ? id : '';
};

/** The passkey's new counter, or null if the answer doesn't hold. */
export async function checkPasskey(site: Site, challenge: string, response: unknown, key: StoredPasskey): Promise<number | null> {
    try {
        const r = await verifyAuthenticationResponse({
            response: response as AuthenticationResponseJSON, expectedChallenge: challenge, expectedOrigin: site.origin, expectedRPID: site.rpId, requireUserVerification: true,
            credential: { id: key.id, publicKey: fromBase64url(key.publicKey), counter: key.counter, transports: key.transports },
        });
        return r.verified ? r.authenticationInfo.newCounter : null;
    } catch { return null; }
}
