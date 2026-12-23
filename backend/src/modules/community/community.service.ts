import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { BlockedWordsService } from './blocked-words.service';
import { CommunityRepository } from './community.repository';

@Injectable()
export class CommunityService {
  constructor(
    private readonly repository: CommunityRepository,
    private readonly blocked: BlockedWordsService,
  ) {}

  async listPosts(page = 1, pageSize = 20, viewerId?: string) {
    const [posts, total] = await this.repository.posts(page, pageSize);
    return {
      items: posts.map((post) => ({
        ...post,
        likeCount: post._count.likes,
        canDelete: post.authorId === viewerId,
      })),
      page,
      pageSize,
      total,
    };
  }
  async mine(userId: string, page = 1, pageSize = 20) {
    const [posts, total] = await this.repository.posts(page, pageSize, userId);
    return {
      items: posts.map((post) => ({ ...post, likeCount: post._count.likes, canDelete: true })),
      page,
      pageSize,
      total,
    };
  }
  async detail(id: string, viewerId?: string) {
    const post = await this.repository.post(id);
    if (!post) throw new NotFoundException('帖子不存在');
    return {
      ...post,
      likeCount: post._count.likes,
      liked: viewerId ? await this.repository.liked(id, viewerId) : false,
      canDelete: post.authorId === viewerId,
      comments: post.comments.map((comment) => ({
        ...comment,
        canDelete: comment.authorId === viewerId,
        replies: comment.replies.map((reply) => ({
          ...reply,
          canDelete: reply.authorId === viewerId,
        })),
      })),
    };
  }
  async like(userId: string, id: string) {
    if (!(await this.repository.post(id))) throw new NotFoundException('帖子不存在');
    return { liked: true, likeCount: await this.repository.like(id, userId) };
  }
  async unlike(userId: string, id: string) {
    if (!(await this.repository.post(id))) throw new NotFoundException('帖子不存在');
    return { liked: false, likeCount: await this.repository.unlike(id, userId) };
  }
  async createPost(userId: string, input: { content: string; imageFileId?: string }) {
    await this.blocked.assertAllowed(input.content);
    if (input.imageFileId) {
      const image = await this.repository.image(input.imageFileId);
      if (
        !image ||
        image.ownerId !== userId ||
        image.category !== 'image' ||
        image.status !== 'active' ||
        image.visibility !== 'public'
      ) {
        throw new UnprocessableEntityException('社区图片无效');
      }
    }
    const post = await this.repository.createPost(userId, input.content, input.imageFileId);
    return { ...post, canDelete: true };
  }
  async createComment(userId: string, postId: string, input: { content: string }) {
    await this.blocked.assertAllowed(input.content);
    if (!(await this.repository.post(postId))) throw new NotFoundException('帖子不存在');
    const comment = await this.repository.createComment(userId, postId, input.content);
    return { ...comment, canDelete: true };
  }
  async createReply(
    userId: string,
    commentId: string,
    input: { content: string; targetUserId?: string },
  ) {
    await this.blocked.assertAllowed(input.content);
    const comment = await this.repository.comment(commentId);
    if (!comment) throw new NotFoundException('评论不存在');
    if (input.targetUserId && input.targetUserId !== comment.authorId) {
      const detail = await this.repository.post(comment.postId);
      const inThread = detail?.comments
        .find((item) => item.id === commentId)
        ?.replies.some((reply) => reply.authorId === input.targetUserId);
      if (!inThread) throw new UnprocessableEntityException('回复目标不在当前评论中');
    }
    const reply = await this.repository.createReply(
      userId,
      commentId,
      input.content,
      input.targetUserId ?? comment.authorId,
    );
    return { ...reply, canDelete: true };
  }
  async deletePost(userId: string, id: string) {
    const post = await this.repository.post(id);
    if (!post) throw new NotFoundException('帖子不存在');
    if (post.authorId !== userId) throw new ForbiddenException('只能删除自己的帖子');
    const deleted = await this.repository.deletePost(id, userId);
    if (!deleted.count) throw new NotFoundException('帖子不存在');
    return { deleted: true };
  }
  async deleteComment(userId: string, id: string) {
    const comment = await this.repository.comment(id);
    if (!comment) throw new NotFoundException('评论不存在');
    if (comment.authorId !== userId) throw new ForbiddenException('只能删除自己的评论');
    const deleted = await this.repository.deleteComment(id, userId);
    if (!deleted.count) throw new NotFoundException('评论不存在');
    return { deleted: true };
  }
  async deleteReply(userId: string, id: string) {
    const reply = await this.repository.reply(id);
    if (!reply) throw new NotFoundException('回复不存在');
    if (reply.authorId !== userId) throw new ForbiddenException('只能删除自己的回复');
    const deleted = await this.repository.deleteReply(id, userId);
    if (!deleted.count) throw new NotFoundException('回复不存在');
    return { deleted: true };
  }
}
