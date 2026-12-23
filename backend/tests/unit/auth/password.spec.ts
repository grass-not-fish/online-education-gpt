import {
  PasswordService,
  isRegistrationPassword,
} from '../../../src/core/security/password.service';

describe('registration password policy', () => {
  it.each([
    ['abc12345', true],
    ['abcdefgh', false],
    ['12345678', false],
    ['abc1234!', false],
    ['abc1234', false],
    ['abc123456', false],
  ])('validates %s', (password, expected) => {
    expect(isRegistrationPassword(password)).toBe(expected);
  });

  it('hashes with Argon2id and verifies without retaining plaintext', async () => {
    const service = new PasswordService();
    const hash = await service.hash('abc12345');

    expect(hash).toMatch(/^\$argon2id\$/);
    expect(hash).not.toContain('abc12345');
    await expect(service.verify(hash, 'abc12345')).resolves.toBe(true);
    await expect(service.verify(hash, 'wrong123')).resolves.toBe(false);
  });
});
