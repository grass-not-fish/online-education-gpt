import { GradingService } from '../../../src/modules/exams/grading.service';

describe('grading', () => {
  const snapshot = [
    { id: 's1', score: 5, correctOptionIds: ['a'] },
    { id: 's2', score: 7, correctOptionIds: ['c', 'd'] },
    { id: 's3', score: 3, correctOptionIds: ['e'] },
  ];

  it('scores exact sets only, including multi-choice, and leaves unsaved answers at zero', () => {
    const result = new GradingService().grade(snapshot, [
      { questionSnapshotId: 's1', selectedOptionIds: ['a'] },
      { questionSnapshotId: 's2', selectedOptionIds: ['c'] },
    ]);
    expect(result.score).toBe(5);
    expect(result.answers.map((a) => a.score)).toEqual([5, 0, 0]);
    expect(
      new GradingService().grade(snapshot, [
        { questionSnapshotId: 's2', selectedOptionIds: ['d', 'c'] },
      ]).score,
    ).toBe(7);
    expect(
      new GradingService().grade(snapshot, [
        { questionSnapshotId: 's2', selectedOptionIds: ['c', 'd', 'x'] },
      ]).score,
    ).toBe(0);
  });
});
