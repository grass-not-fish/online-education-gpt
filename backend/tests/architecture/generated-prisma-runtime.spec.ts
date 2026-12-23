import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('generated Prisma runtime', () => {
  it('uses JavaScript import suffixes and loads from compiled output', () => {
    const source = readFileSync(join(process.cwd(), 'src/generated/prisma/client.ts'), 'utf8');
    expect(source).toContain('./internal/class.js');
    const compiled = join(process.cwd(), 'dist/src/generated/prisma/client.js');
    if (existsSync(compiled)) {
      expect(() =>
        execFileSync(process.execPath, ['-e', `require(${JSON.stringify(compiled)})`]),
      ).not.toThrow();
    }
  });
});
