import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../../src/core/database/prisma.service';
import { CommunityRepository } from '../../../src/modules/community/community.repository';
import { CommunityService } from '../../../src/modules/community/community.service';
import { BlockedWordsService } from '../../../src/modules/community/blocked-words.service';

describe('community cascade and ownership', () => {
  let prisma: PrismaService;
  let service: CommunityService;
  let first: string;
  let second: string;

  beforeAll(async () => {
    prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
    await prisma.$connect();
    const repository = new CommunityRepository(prisma);
    service = new CommunityService(repository, new BlockedWordsService(repository));
    first = (
      await prisma.user.create({
        data: {
          email: `community-a-${Date.now()}@test.local`,
          nickname: 'A',
          passwordHash: 'hash',
        },
      })
    ).id;
    second = (
      await prisma.user.create({
        data: {
          email: `community-b-${Date.now()}@test.local`,
          nickname: 'B',
          passwordHash: 'hash',
        },
      })
    ).id;
  });
  afterAll(async () => prisma.$disconnect());

  it('rejects blocked content in posts, comments, and replies', async () => {
    const word = `Qzx${Date.now()}`;
    const blocked = await prisma.blockedWord.create({
      data: { word, normalizedWord: word.toLowerCase() },
    });
    await expect(service.createPost(first, { content: word.toUpperCase() })).rejects.toMatchObject({
      status: 422,
    });
    const post = await service.createPost(first, { content: 'Hello' });
    await expect(
      service.createComment(first, post.id, { content: word.toLowerCase() }),
    ).rejects.toMatchObject({
      status: 422,
    });
    const comment = await service.createComment(first, post.id, { content: 'Hello' });
    await expect(
      service.createReply(second, comment.id, { content: word.toLowerCase() }),
    ).rejects.toMatchObject({ status: 422 });
    await prisma.blockedWord.update({ where: { id: blocked.id }, data: { enabled: false } });
    await expect(
      service.createReply(second, comment.id, { content: word.toLowerCase() }),
    ).resolves.toMatchObject({ content: word.toLowerCase() });
  });

  it('deleting a post cascades its comments and replies', async () => {
    const post = await service.createPost(first, { content: 'Post cascade' });
    const root = await service.createComment(first, post.id, { content: 'Root' });
    const reply = await service.createReply(second, root.id, { content: 'Reply' });
    expect((await service.detail(post.id, second)).canDelete).toBe(false);
    expect((await service.detail(post.id, first)).canDelete).toBe(true);
    await service.deletePost(first, post.id);
    expect(await prisma.postComment.findUnique({ where: { id: root.id } })).toBeNull();
    expect(await prisma.commentReply.findUnique({ where: { id: reply.id } })).toBeNull();
  });

  it('deduplicates concurrent likes and cascades them on post deletion', async () => {
    const post = await service.createPost(first, { content: 'Like target' });
    await Promise.all([service.like(second, post.id), service.like(second, post.id)]);
    expect(await prisma.postLike.count({ where: { postId: post.id } })).toBe(1);
    expect(await service.detail(post.id, second)).toMatchObject({ liked: true, likeCount: 1 });
    await service.unlike(second, post.id);
    await service.unlike(second, post.id);
    expect(await prisma.postLike.count({ where: { postId: post.id } })).toBe(0);
    await service.like(second, post.id);
    await service.deletePost(first, post.id);
    expect(await prisma.postLike.count({ where: { postId: post.id } })).toBe(0);
  });

  it('orphan-marks an unreferenced community image after post deletion', async () => {
    const image = await prisma.uploadFile.create({
      data: {
        ownerId: first,
        category: 'image',
        relativePath: `2026/12/01/${randomUUID()}.png`,
        originalName: 'post.png',
        extension: 'png',
        mimeType: 'image/png',
        sizeBytes: 10n,
        sha256: 'a'.repeat(64),
        visibility: 'public',
        status: 'active',
      },
    });
    const post = await service.createPost(first, { content: 'With image', imageFileId: image.id });
    await service.deletePost(first, post.id);
    expect((await prisma.uploadFile.findUnique({ where: { id: image.id } }))?.status).toBe(
      'orphaned',
    );
  });

  it('deletes a root and all replies, while a reply delete preserves siblings', async () => {
    const post = await service.createPost(first, { content: 'Cascade' });
    const root = await service.createComment(first, post.id, { content: 'Root' });
    const one = await service.createReply(second, root.id, { content: 'One' });
    const two = await service.createReply(first, root.id, { content: 'Two' });
    await expect(service.deleteReply(first, one.id)).rejects.toMatchObject({ status: 403 });
    await service.deleteReply(second, one.id);
    expect(await prisma.commentReply.findUnique({ where: { id: two.id } })).not.toBeNull();
    await service.deleteComment(first, root.id);
    expect(await prisma.commentReply.findUnique({ where: { id: two.id } })).toBeNull();
    await expect(service.deletePost(second, post.id)).rejects.toMatchObject({ status: 403 });
    await service.deletePost(first, post.id);
    expect(await prisma.post.findUnique({ where: { id: post.id } })).toBeNull();
  });
});
