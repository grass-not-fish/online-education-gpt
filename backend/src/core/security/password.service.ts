import { Injectable } from '@nestjs/common';
import { argon2, randomBytes, timingSafeEqual } from 'node:crypto';

const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8}$/;
const ARGON2_MEMORY_KIB = 65_536;
const ARGON2_PASSES = 3;
const ARGON2_PARALLELISM = 1;
const ARGON2_TAG_LENGTH = 32;

export function isRegistrationPassword(password: string) {
  return PASSWORD_PATTERN.test(password);
}

function derive(
  password: string,
  salt: Buffer,
  memory = ARGON2_MEMORY_KIB,
  passes = ARGON2_PASSES,
) {
  return new Promise<Buffer>((resolve, reject) => {
    argon2(
      'argon2id',
      {
        message: password,
        nonce: salt,
        parallelism: ARGON2_PARALLELISM,
        tagLength: ARGON2_TAG_LENGTH,
        memory,
        passes,
      },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

@Injectable()
export class PasswordService {
  async hash(password: string) {
    const salt = randomBytes(16);
    const key = await derive(password, salt);
    return `$argon2id$v=19$m=${ARGON2_MEMORY_KIB},t=${ARGON2_PASSES},p=${ARGON2_PARALLELISM}$${salt.toString('base64url')}$${key.toString('base64url')}`;
  }

  async verify(encoded: string, password: string) {
    const match = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([^$]+)\$([^$]+)$/.exec(encoded);
    if (!match) return false;
    const [, memoryValue, passesValue, parallelismValue, saltValue, hashValue] = match;
    if (
      Number(parallelismValue) !== ARGON2_PARALLELISM ||
      !memoryValue ||
      !passesValue ||
      !saltValue ||
      !hashValue
    ) {
      return false;
    }
    try {
      const expected = Buffer.from(hashValue, 'base64url');
      const actual = await derive(
        password,
        Buffer.from(saltValue, 'base64url'),
        Number(memoryValue),
        Number(passesValue),
      );
      return actual.length === expected.length && timingSafeEqual(actual, expected);
    } catch {
      return false;
    }
  }
}
