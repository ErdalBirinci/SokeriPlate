import { describe, expect, it } from 'vitest';
import { decryptBackupText, encryptBackupText, isEncryptedBackupText } from './crypto';

const sample = JSON.stringify({ app: 'SokeriPlate', version: 1, meals: [], entries: [] });

describe('encrypted backups', () => {
  it('round-trips a backup and hides its contents', async () => {
    const encrypted = await encryptBackupText(sample, 'strong-password-123');

    expect(isEncryptedBackupText(encrypted)).toBe(true);
    expect(encrypted).not.toContain('meals');
    expect(JSON.parse(encrypted).kdf.iterations).toBeGreaterThanOrEqual(310_000);
    await expect(decryptBackupText(encrypted, 'strong-password-123')).resolves.toBe(sample);
  });

  it('rejects a wrong password without returning plaintext', async () => {
    const encrypted = await encryptBackupText(sample, 'strong-password-123');

    await expect(decryptBackupText(encrypted, 'wrong-password-123')).rejects.toThrow(
      'The password is wrong or the file is damaged.',
    );
  });

  it('refuses short passwords', async () => {
    await expect(encryptBackupText(sample, 'short')).rejects.toThrow('The password must be at least 8 characters.');
  });
});
