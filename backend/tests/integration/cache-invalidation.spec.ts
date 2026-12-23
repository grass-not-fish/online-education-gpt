import { CacheService } from '../../src/core/redis/cache.service';
import { PromotionsService } from '../../src/modules/promotions/promotions.service';
import { CoursesService } from '../../src/modules/courses/courses.service';

describe('public cache', () => {
  it('invalidates courses and home promotions after a course goes offline', async () => {
    const course = {
      id: 'course',
      title: 'Course',
      type: 'article',
      status: 'published',
      version: 1,
      chapters: [],
      coverFileId: null,
      originalPrice: 100,
      salePrice: 100,
    };
    const repository = {
      findAdminById: jest.fn().mockResolvedValue(course),
      saveCourse: jest.fn().mockResolvedValue({ ...course, status: 'downlisted', version: 2 }),
    };
    const cache = { invalidate: jest.fn().mockResolvedValue(undefined) };
    await new CoursesService(repository as never, {} as never, cache as never).offline(
      'course',
      1,
      'admin',
    );
    expect(cache.invalidate).toHaveBeenCalledWith('courses');
    expect(cache.invalidate).toHaveBeenCalledWith('promotions');
  });

  it('invalidates activity cache after a visibility change', async () => {
    const now = new Date('2026-12-01T00:00:00.000Z');
    const promotion = {
      id: 'activity',
      type: 'seckill',
      price: 100n,
      state: 'published',
      startAt: new Date('2026-12-01T01:00:00.000Z'),
      endAt: new Date('2026-12-01T02:00:00.000Z'),
      cancelledAt: null,
    };
    const repository = {
      find: jest.fn().mockResolvedValue(promotion),
      setState: jest.fn().mockResolvedValue({ ...promotion, state: 'downlisted' }),
    };
    const cache = { invalidate: jest.fn().mockResolvedValue(undefined) };
    await new PromotionsService(
      repository as never,
      {} as never,
      () => now,
      cache as never,
    ).setVisibility('activity', 1, 'downlisted');
    expect(cache.invalidate).toHaveBeenCalledWith('promotions');
  });

  it('reuses a value until its tag is invalidated and falls back on Redis failure', async () => {
    const values = new Map<string, string>();
    const sets = new Map<string, Set<string>>();
    let broken = false;
    const redis = {
      command: jest.fn(async (fn: (client: unknown) => Promise<unknown>) => {
        if (broken) throw new Error('Redis unavailable');
        return fn({
          get: (key: string) => Promise.resolve(values.get(key) ?? null),
          set: (key: string, value: string) => {
            values.set(key, value);
            return Promise.resolve();
          },
          sadd: (tag: string, key: string) => {
            const set = sets.get(tag) ?? new Set();
            set.add(key);
            sets.set(tag, set);
            return Promise.resolve();
          },
          smembers: (tag: string) => Promise.resolve([...(sets.get(tag) ?? [])]),
          del: (...keys: string[]) => {
            keys.forEach((key) => {
              values.delete(key);
              sets.delete(key);
            });
            return Promise.resolve();
          },
          expire: () => Promise.resolve(1),
        });
      }),
    };
    const cache = new CacheService(redis as never);
    let loads = 0;
    const load = () => Promise.resolve(++loads);
    expect(await cache.getOrLoad('featured', 'courses', 45, load)).toBe(1);
    expect(await cache.getOrLoad('featured', 'courses', 45, load)).toBe(1);
    await cache.invalidate('courses');
    expect(await cache.getOrLoad('featured', 'courses', 45, load)).toBe(2);
    broken = true;
    expect(await cache.getOrLoad('featured', 'courses', 45, load)).toBe(3);
  });
});
