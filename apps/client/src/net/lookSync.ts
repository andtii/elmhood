// Which look wins when a connect's join token and this device disagree. The profile (D1) is the
// player's look; this device's saved look is newer only while the wardrobe's last save hasn't
// reached the profile. Pure, tested (lookSync.test.ts).

export type LookSync =
    | { kind: 'same' }
    /** store this device's look in the profile (PUT /api/profile) and say hello with that token */
    | { kind: 'push'; look: string }
    /** take the profile's look on this device */
    | { kind: 'adopt'; look: string };

/**
 * `profile`: the token's look ('' = none yet); `device`: this device's look code (undefined before
 * the first figure); `unsaved`: the wardrobe's last save didn't reach the profile.
 */
export function lookSync(profile: string, device: string | undefined, unsaved: boolean): LookSync {
    if (profile === (device ?? '')) return { kind: 'same' };
    if (device && (unsaved || !profile)) return { kind: 'push', look: device };
    if (profile) return { kind: 'adopt', look: profile };
    return { kind: 'same' };
}
