import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeSignal, encodeSignal, type VoiceSignal } from './voice.ts';
import { MAX_SIGNAL } from './limits.ts';

test('every signal kind round-trips', () => {
  const all: VoiceSignal[] = [
    { k: 'offer', sdp: 'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\n' },
    { k: 'answer', sdp: 'v=0\r\n' },
    { k: 'ice', c: { candidate: 'candidate:1 1 udp 2122260223 192.0.2.1 54321 typ host', sdpMid: '0', sdpMLineIndex: 0 } },
    { k: 'ice', c: { candidate: '', sdpMid: null, sdpMLineIndex: null } }, // end of candidates
    { k: 'bye' },
  ];
  for (const s of all) assert.deepEqual(decodeSignal(encodeSignal(s)), s);
});

test('missing optional ICE fields become null', () => {
  assert.deepEqual(decodeSignal('{"k":"ice","c":{"candidate":"candidate:x"}}'), { k: 'ice', c: { candidate: 'candidate:x', sdpMid: null, sdpMLineIndex: null } });
});

test('extra fields are dropped', () => {
  assert.deepEqual(decodeSignal('{"k":"bye","evil":"<script>"}'), { k: 'bye' });
});

test('malformed signals are rejected', () => {
  const bad = [
    'not json', '', 'null', '[]', '42', '"offer"', '{}',
    '{"k":"dance"}',
    '{"k":"offer"}', '{"k":"offer","sdp":5}', '{"k":"offer","sdp":"hello"}',
    '{"k":"answer","sdp":null}',
    '{"k":"ice"}', '{"k":"ice","c":null}', '{"k":"ice","c":"candidate:x"}', '{"k":"ice","c":{"candidate":7}}',
    '{"k":"ice","c":{"candidate":"x","sdpMid":3}}',
    '{"k":"ice","c":{"candidate":"x","sdpMLineIndex":-1}}',
    '{"k":"ice","c":{"candidate":"x","sdpMLineIndex":1.5}}',
    '{"k":"ice","c":{"candidate":"x","sdpMLineIndex":"0"}}',
    JSON.stringify({ k: 'ice', c: { candidate: 'x'.repeat(1025) } }),
    JSON.stringify({ k: 'offer', sdp: 'v=0' + 'x'.repeat(MAX_SIGNAL) }),
  ];
  for (const b of bad) assert.equal(decodeSignal(b), null, b.slice(0, 60));
});
