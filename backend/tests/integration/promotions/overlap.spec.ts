import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('promotion overlap database constraint', () => {
  it('uses a PostgreSQL exclusion constraint covering every promotion type', () => {
    const sql = readFileSync(
      join(process.cwd(), 'prisma/migrations/20261127140000_promotions/migration.sql'),
      'utf8',
    );
    expect(sql).toContain('EXCLUDE USING gist');
    expect(sql).toContain('course_id WITH =');
    expect(sql).toContain('tstzrange(start_at, end_at');
  });
});
