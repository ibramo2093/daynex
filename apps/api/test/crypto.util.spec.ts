import { describe, expect, it } from 'vitest';
import { decryptSecret, encryptSecret } from '../src/common/security/crypto.util';

describe('crypto.util', () => {
  const validKey = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

  it('encrypts and decrypts OAuth refresh tokens with AES-256-GCM', () => {
    const token = '1//0gFakeRefreshTokenForTesting';
    const encrypted = encryptSecret(token, validKey);
    expect(encrypted).not.toContain(token);
    expect(encrypted.split(':')).toHaveLength(3);
    expect(decryptSecret(encrypted, validKey)).toBe(token);
  });

  it('rejects tampered ciphertext', () => {
    const encrypted = encryptSecret('secret-token', validKey);
    const parts = encrypted.split(':');
    const tampered = `${parts[0]}:${parts[1]}:ffffffff`;
    expect(() => decryptSecret(tampered, validKey)).toThrow();
  });

  it('rejects invalid key length', () => {
    expect(() => encryptSecret('secret', 'short-key')).toThrow(/64-character hex/);
  });
});
