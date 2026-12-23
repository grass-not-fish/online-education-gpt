import {
  assertChapterType,
  assertCourseFieldsEditable,
  assertCoursePublishable,
  assertCourseTransition,
  getChangedCourseFields,
  validateCoursePrices,
} from '../../../src/modules/courses/domain/course-state';
import type { CourseWithChapters } from '../../../src/modules/courses/domain/course.types';

const course = (overrides: Partial<CourseWithChapters> = {}): CourseWithChapters => ({
  id: 'course-1',
  title: 'TypeScript 系统课',
  type: 'video',
  coverFileId: null,
  summary: 'summary',
  descriptionHtml: '<p>description</p>',
  instructor: 'teacher',
  originalPrice: 29900,
  salePrice: 19900,
  status: 'draft',
  typeLocked: false,
  version: 1,
  createdAt: new Date('2026-11-26T00:00:00.000Z'),
  updatedAt: new Date('2026-11-26T00:00:00.000Z'),
  chapters: [],
  ...overrides,
});

describe('course state policy', () => {
  it('allows every basic field on a draft but permanently locks type after the first chapter', () => {
    expect(() =>
      assertCourseFieldsEditable(course(), ['title', 'type', 'originalPrice', 'descriptionHtml']),
    ).not.toThrow();
    expect(() => assertCourseFieldsEditable(course({ typeLocked: true }), ['type'])).toThrow(
      '首个章节保存后不能修改课程类型',
    );
  });

  it('treats an unchanged type in a full update request as unchanged', () => {
    const locked = course({ typeLocked: true });
    const fields = getChangedCourseFields(locked, {
      title: '新课程名称',
      type: 'video',
      originalPrice: locked.originalPrice,
      salePrice: locked.salePrice,
    });
    expect(fields).toEqual(['title']);
    expect(() => assertCourseFieldsEditable(locked, fields)).not.toThrow();
    expect(() =>
      assertCourseFieldsEditable(locked, getChangedCourseFields(locked, { type: 'audio' })),
    ).toThrow('首个章节保存后不能修改课程类型');
  });

  it('makes published courses read-only and lets downlisted courses edit presentation only', () => {
    expect(() =>
      assertCourseFieldsEditable(course({ status: 'published' }), ['instructor']),
    ).toThrow('已发布课程不能修改');
    expect(() =>
      assertCourseFieldsEditable(course({ status: 'downlisted' }), [
        'instructor',
        'coverFileId',
        'summary',
        'descriptionHtml',
      ]),
    ).not.toThrow();
    expect(() =>
      assertCourseFieldsEditable(course({ status: 'downlisted' }), ['salePrice']),
    ).toThrow('已下架课程不能修改课程名称、类型或价格');
  });

  it('accepts zero prices and never allows negative or discounted-above-original prices', () => {
    expect(() => validateCoursePrices(100, 100)).not.toThrow();
    expect(() => validateCoursePrices(100, 101)).toThrow('售价不能高于原价');
    expect(() => validateCoursePrices(0, 0)).not.toThrow();
    expect(() => validateCoursePrices(100, 0)).not.toThrow();
    expect(() => validateCoursePrices(-1, 0)).toThrow('课程价格必须是非负整数分');
    expect(() => validateCoursePrices(100.5, 100)).toThrow('课程价格必须是非负整数分');
  });

  it('requires every chapter to match the course type', () => {
    expect(() => assertChapterType('audio', 'audio')).not.toThrow();
    expect(() => assertChapterType('audio', 'video')).toThrow('章节类型必须与课程类型一致');
  });

  it('enforces the publish/downlist lifecycle', () => {
    expect(() => assertCourseTransition('draft', 'published')).not.toThrow();
    expect(() => assertCourseTransition('published', 'downlisted')).not.toThrow();
    expect(() => assertCourseTransition('downlisted', 'published')).not.toThrow();
    expect(() => assertCourseTransition('draft', 'downlisted')).toThrow('课程状态迁移无效');
  });

  it('rejects publication when chapter order is discontinuous or referenced media is not active', () => {
    const chapters = [
      {
        id: 'chapter-1',
        courseId: 'course-1',
        title: '第一章',
        orderNo: 2,
        type: 'video' as const,
        mediaFileId: 'media-1',
        contentHtml: null,
        archivedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];
    expect(() => assertCoursePublishable(course({ chapters }), { 'media-1': 'active' })).toThrow(
      '章节顺序必须从 1 连续编号',
    );
    expect(() =>
      assertCoursePublishable(course({ chapters: [{ ...chapters[0]!, orderNo: 1 }] }), {
        'media-1': 'pending',
      }),
    ).toThrow('课程引用的媒体尚未就绪');
    expect(() =>
      assertCoursePublishable(course({ chapters: [{ ...chapters[0]!, orderNo: 1 }] }), {
        'media-1': 'active',
      }),
    ).not.toThrow();
  });
});
