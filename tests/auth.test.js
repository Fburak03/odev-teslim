import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

process.env.SESSION_SECRET = 'test-icin-ucuz-olmayan-en-az-otuz-iki-karakterlik-gizli-anahtar';

const {
  createSessionToken,
  isValidPin,
  verifyPin,
  verifySessionToken,
} = await import('../lib/auth.js');

function fakeConfig(pin, sessionVersion = 'abc123') {
  const salt = crypto.randomBytes(16).toString('hex');
  return {
    pinSalt: salt,
    pinHash: crypto.scryptSync(pin, Buffer.from(salt, 'hex'), 64).toString('hex'),
    sessionVersion,
  };
}

test('PIN yalnızca 6-12 rakam olabilir', () => {
  assert.equal(isValidPin('123456'), true);
  assert.equal(isValidPin('123456789012'), true);
  assert.equal(isValidPin('12345'), false);
  assert.equal(isValidPin('1234567890123'), false);
  assert.equal(isValidPin('12345a'), false);
  assert.equal(isValidPin(123456), false);
});

test('PIN doğrulaması yalnızca doğru kodu kabul eder', () => {
  const config = fakeConfig('654321');
  assert.equal(verifyPin('654321', config), true);
  assert.equal(verifyPin('654322', config), false);
  assert.equal(verifyPin('', config), false);
  assert.equal(verifyPin('654321', null), false);
});

test('oturum belirteci imzayı, süreyi ve oturum sürümünü doğrular', () => {
  const config = fakeConfig('654321', 'v1');
  const token = createSessionToken(config);
  assert.equal(verifySessionToken(token, config), true);
  assert.equal(verifySessionToken(`${token}x`, config), false);
  assert.equal(verifySessionToken(`${token}.fazladan`, config), false);
  assert.equal(verifySessionToken(token, { ...config, sessionVersion: 'v2' }), false);
  assert.equal(verifySessionToken('gecersiz', config), false);
  assert.equal(verifySessionToken('', config), false);
});

test('PIN oturum sürümü değişince eski belirteç geçersiz olur', () => {
  const oldConfig = fakeConfig('111111', 'old-version');
  const newConfig = fakeConfig('222222', 'new-version');
  const token = createSessionToken(oldConfig);
  assert.equal(verifySessionToken(token, oldConfig), true);
  assert.equal(verifySessionToken(token, newConfig), false);
});
