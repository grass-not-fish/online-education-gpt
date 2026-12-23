import { EntitlementService } from '../../../src/modules/learning/entitlement.service';
import { calculateProgress } from '../../../src/modules/learning/learning.service';

describe('learning entitlement and progress', () => {
  it('does not let a pending group learn before an entitlement is granted', async () => {
    const repository = {
      findActive: jest.fn().mockResolvedValue(null),
      hasPendingGroup: jest.fn().mockResolvedValue(true),
    };
    const service = new EntitlementService(repository as never);

    await expect(service.canLearn('user-1', 'course-1')).resolves.toEqual({
      purchased: false,
      learningAvailable: false,
      pendingGroup: true,
      source: null,
    });
  });

  it('keeps a purchased downlisted course learnable while its entitlement is active', async () => {
    const repository = {
      findActive: jest.fn().mockResolvedValue({ source: 'regular_purchase' }),
    };
    const service = new EntitlementService(repository as never);

    await expect(service.canLearn('user-1', 'downlisted-course')).resolves.toMatchObject({
      purchased: true,
      learningAvailable: true,
      source: 'regular_purchase',
    });
  });

  it('counts a repeatedly visited chapter once', () => {
    expect(calculateProgress(['chapter-1', 'chapter-2'], ['chapter-1', 'chapter-1'])).toEqual({
      visited: 1,
      total: 2,
      percent: 50,
      completed: false,
      visitedChapterIds: ['chapter-1'],
    });
  });

  it('makes a completed course incomplete when a future active chapter is added', () => {
    expect(
      calculateProgress(['chapter-1', 'chapter-2', 'chapter-3'], ['chapter-1', 'chapter-2']),
    ).toMatchObject({ visited: 2, total: 3, completed: false });
  });

  it('removes archived chapters from the completion denominator', () => {
    expect(calculateProgress(['chapter-1'], ['chapter-1', 'archived-chapter'])).toEqual({
      visited: 1,
      total: 1,
      percent: 100,
      completed: true,
      visitedChapterIds: ['chapter-1'],
    });
  });
});
