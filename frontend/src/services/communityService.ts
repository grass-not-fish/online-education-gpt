import { ApiError } from '@/api/client'
import {
  commentRequest, createPostRequest, deleteCommentRequest, deletePostRequest, deleteReplyRequest,
  likePost, listMyPostsPage, listPostsPage, readPost, replyRequest, unlikePost,
} from '@/api/community'
import type { AuthorDto, CommentDto, PostDto, ReplyDto } from '@/api/community'
import { fileUrl } from '@/api/mappers'

export interface CommunityAuthor { id: string; nickname: string; avatar: string }
export interface CommunityPost {
  id: string; userId: string; content: string; image: string | null; createdAt: string
  likeCount: number; liked: boolean; commentCount: number; canDelete: boolean
  author: CommunityAuthor
}
export interface CommunityComment { id: string; postId: string; userId: string; content: string; createdAt: string; canDelete: boolean }
export interface CommunityReply { id: string; commentId: string; userId: string; targetUserId: string; content: string; createdAt: string; canDelete: boolean }
export interface ThreadComment { comment: CommunityComment; replies: CommunityReply[] }
export interface PostThread { post: CommunityPost; comments: ThreadComment[]; authors: Record<string, CommunityAuthor> }

const author = (dto: AuthorDto): CommunityAuthor =>
  ({ id: dto.id, nickname: dto.nickname, avatar: fileUrl(dto.avatarFileId) })
const post = (dto: PostDto): CommunityPost => ({
  id: dto.id, userId: dto.authorId, content: dto.content, image: dto.imageFileId ? fileUrl(dto.imageFileId) : null,
  createdAt: dto.createdAt, likeCount: dto.likeCount, liked: dto.liked ?? false,
  commentCount: dto._count?.comments ?? dto.comments?.length ?? 0, canDelete: dto.canDelete,
  author: author(dto.author),
})
const reply = (dto: ReplyDto, commentId: string): CommunityReply =>
  ({ id: dto.id, commentId, userId: dto.authorId, targetUserId: dto.targetUserId,
    content: dto.content, createdAt: dto.createdAt, canDelete: dto.canDelete })
const comment = (dto: CommentDto): CommunityComment =>
  ({ id: dto.id, postId: dto.postId, userId: dto.authorId, content: dto.content,
    createdAt: dto.createdAt, canDelete: dto.canDelete })
const allPages = async (fetch: (page: number) => Promise<{ items: PostDto[]; total: number }>): Promise<CommunityPost[]> => {
  const posts: CommunityPost[] = []
  for (let page = 1; ; page += 1) {
    const result = await fetch(page)
    posts.push(...result.items.map(post))
    if (posts.length >= result.total || result.items.length === 0) return posts
  }
}
export const listPublishedPosts = async (): Promise<CommunityPost[]> => allPages(listPostsPage)
export const listUserPosts = async (_userId: string): Promise<CommunityPost[]> => {
  void _userId
  return allPages(listMyPostsPage)
}
export const getPostThread = async (postId: string): Promise<PostThread | null> => {
  let dto: PostDto
  try { dto = await readPost(postId) }
  catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
  const authors: Record<string, CommunityAuthor> = { [dto.author.id]: author(dto.author) }
  const comments = (dto.comments ?? []).map((item) => {
    authors[item.author.id] = author(item.author)
    for (const child of item.replies) {
      authors[child.author.id] = author(child.author)
      if (child.targetUser) authors[child.targetUser.id] = author(child.targetUser)
    }
    return { comment: comment(item), replies: item.replies.map((child) => reply(child, item.id)) }
  })
  return { post: post(dto), comments, authors }
}
export const publishPost = async (_userId: string, content: string, imageFileId?: string) =>
  createPostRequest(content, imageFileId)
export const togglePostLike = async (postId: string, _userId: string, liked = false) => {
  void _userId
  return liked ? unlikePost(postId) : likePost(postId)
}
export const deletePost = async (postId: string, _userId: string): Promise<void> => {
  void _userId
  await deletePostRequest(postId)
}
export const addComment = async (postId: string, _userId: string, content: string) =>
  commentRequest(postId, content)
export const addReply = async (commentId: string, targetUserId: string, _userId: string, content: string) =>
  replyRequest(commentId, targetUserId, content)
export const deleteComment = async (commentId: string, _userId: string): Promise<void> => {
  void _userId
  await deleteCommentRequest(commentId)
}
export const deleteReply = async (replyId: string, _userId: string): Promise<void> => {
  void _userId
  await deleteReplyRequest(replyId)
}
