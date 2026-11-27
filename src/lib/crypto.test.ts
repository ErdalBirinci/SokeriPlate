import { describe, expect, it } from 'vitest';
import { decryptBackupText, encryptBackupText, isEncryptedBackupText } from './crypto';

const sample = JSON.stringify({ app: 'SokeriPlate', version: 1, meals: [], entries: [] });

describe('encrypted backups', () => {
  it('round-trips a backup and hides its contents', async () => {
    const encrypted = await encryptBackupText(sample, 'guclu-sifre-123');

    expect(isEncryptedBackupText(encrypted)).toBe(true);
    expect(encrypted).not.toContain('meals');
    await expect(decryptBackupText(encrypted, 'guclu-sifre-123')).resolves.toBe(sample);
  });

  it('rejects a wrong password without returning plaintext', async () => {
    const encrypted = await encryptBackupText(sample, 'guclu-sifre-123');

    await expect(decryptBackupText(encrypted, 'yanlis-sifre-123')).rejects.toThrow(
      'Şifre yanlış veya dosya bozuk.',
    );
  });

  it('refuses short passwords', async () => {
    await expect(encryptBackupText(sample, 'kisa')).rejects.toThrow('Şifre en az 8 karakter olmalı.');
  });
});
