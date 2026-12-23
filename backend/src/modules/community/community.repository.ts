import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/database/prisma.service';

const author = { select: { id: true, nickname: true, avatarFileId: true } } as const;
const replyInclude = { author, targetUser: author } as const;
const commentInclude = {
  author,
  replies: { include: replyInclude, orderBy: { createdAt: 'asc' as const } },
} as const;
const postInclude = {
  author,
  comments: { include: commentInclude, orderBy: { createdAt: 'asc' as const } },
  _count: { select: { likes: true } },
} as const;

@Injectable()
export class CommunityRepository {
  constructor(private readonly prisma: PrismaService) {}

  activeWords() {
    return this.prisma.blockedWord.findMany({ where: { enabled: true }, orderBy: { word: 'asc' } });
  }
  blockedWords() {
    return this.prisma.blockedWord.findMany({ orderBy: { createdAt: 'desc' } });
  }
  blockedWord(id: string) {
    return this.prisma.blockedWord.findUnique({ where: { id } });
  }
  blockedWordByNormalized(normalizedWord: string) {
    return this.prisma.blockedWord.findUnique({ where: { normalizedWord } });
  }
  createBlockedWord(word: string, normalizedWord: string) {
    return this.prisma.blockedWord.create({ data: { word, normalizedWord } });
  }
  updateBlockedWord(
    id: string,
    data: { word?: string; normalizedWord?: string; enabled?: boolean },
    version: number,
  ) {
    return this.prisma.blockedWord.updateMany({
      where: { id, version },
      data: { ...data, version: { increment: 1 } },
    });
  }
  removeBlockedWord(id: string) {
    return this.prisma.blockedWord.delete({ where: { id } });
  }

  posts(page: number, pageSize: number, authorId?: string) {
    const where = authorId ? { authorId } : {};
    return Promise.all([
      this.prisma.post.findMany({
        where,
        include: { author, _count: { select: { comments: true, likes: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.post.count({ where }),
    ]);
  }
  post(id: string) {
    return this.prisma.post.findUnique({ where: { id }, include: postInclude });
  }
  async liked(postId: string, userId: string) {
    return Boolean(
      await this.prisma.postLike.findUnique({ where: { postId_userId: { postId, userId } } }),
    );
  }
  async like(postId: string, userId: string) {
    await this.prisma.postLike.upsert({
      where: { postId_userId: { postId, userId } },
      create: { postId, userId },
      update: {},
    });
    return this.prisma.postLike.count({ where: { postId } });
  }
  async unlike(postId: string, userId: string) {
    await this.prisma.postLike.deleteMany({ where: { postId, userId } });
    return this.prisma.postLike.count({ where: { postId } });
  }
  createPost(authorId: string, content: string, imageFileId?: string) {
    return this.prisma.post.create({
      data: { authorId, content, ...(imageFileId ? { imageFileId } : {}) },
      include: { author },
    });
  }
  image(id: string) {
    return this.prisma.uploadFile.findUnique({ where: { id } });
  }
  comment(id: string) {
    return this.prisma.postComment.findUnique({ where: { id }, include: { post: true } });
  }
  createComment(authorId: string, postId: string, content: string) {
    return this.prisma.postComment.create({
      data: { authorId, postId, content },
      include: commentInclude,
    });
  }
  reply(id: string) {
    return this.prisma.commentReply.findUnique({ where: { id } });
  }
  createReply(authorId: string, commentId: string, content: string, targetUserId?: string) {
    return this.prisma.commentReply.create({
      data: { authorId, commentId, content, ...(targetUserId ? { targetUserId } : {}) },
      include: replyInclude,
    });
  }
  deletePost(id: string, authorId: string) {
    return this.prisma.$transaction(async (tx) => {
      const post = await tx.post.findUnique({ where: { id }, select: { imageFileId: true } });
      if (post?.imageFileId) {
        await tx.$queryRaw`SELECT id FROM upload_files WHERE id = ${post.imageFileId}::uuid FOR UPDATE`;
      }
      const result = await tx.post.deleteMany({ where: { id, authorId } });
      if (result.count && post?.imageFileId) {
        const [posts, covers, avatars] = await Promise.all([
          tx.post.count({ where: { imageFileId: post.imageFileId } }),
          tx.course.count({ where: { coverFileId: post.imageFileId } }),
          tx.user.count({ where: { avatarFileId: post.imageFileId } }),
        ]);
        if (posts + covers + avatars === 0) {
          await tx.uploadFile.update({
            where: { id: post.imageFileId },
            data: { status: 'orphaned' },
          });
        }
      }
      return result;
    });
  }
  deleteComment(id: string, authorId: string) {
    return this.prisma.$transaction(async (tx) =>
      tx.postComment.deleteMany({ where: { id, authorId } }),
    );
  }
  deleteReply(id: string, authorId: string) {
    return this.prisma.$transaction(async (tx) =>
      tx.commentReply.deleteMany({ where: { id, authorId } }),
    );
  }
}
