// Spike: make join tokens the way the Worker would (Web Crypto, as in workerd), print them
// one per line: a valid one, an expired one, a tampered one, and an ES256 one + its public key.
const enc = new TextEncoder();
const b64u = (buf) => Buffer.from(buf).toString('base64url');
const key = process.argv[2] ?? 'spike-secret-0123456789abcdef0123456789abcdef';
const now = Math.floor(Date.now() / 1000);

async function hs256(payload) {
    const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const body = b64u(enc.encode(JSON.stringify(payload)));
    const sig = await crypto.subtle.sign('HMAC', k, enc.encode(body));
    return `${body}.${b64u(sig)}`;
}

const good = await hs256({ v: 1, sub: 'acc_01J9ZK', name: 'Åsa i Älmhult', exp: now + 300, guest: false });
const expired = await hs256({ v: 1, sub: 'acc_01J9ZK', name: 'Åsa', exp: now - 10, guest: false });
const [b, s] = good.split('.');
const forged = b64u(enc.encode(JSON.stringify({ v: 1, sub: 'acc_EVIL', name: 'Admin', exp: now + 300, guest: false }))) + '.' + s;

// ES256 (P-256 ECDSA): Worker signs with the private key, server holds only the public key
const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const pub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey)); // 65 bytes, 0x04||X||Y
const body2 = b64u(enc.encode(JSON.stringify({ v: 1, sub: 'acc_P256', name: 'Bo', exp: now + 300, guest: false })));
const sig2 = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, kp.privateKey, enc.encode(body2))); // r||s, 64 bytes
console.log(good);
console.log(expired);
console.log(forged);
console.log(`${body2}.${b64u(sig2)}`);
console.log(b64u(pub));
