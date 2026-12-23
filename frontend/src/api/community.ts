import { apiClient } from './client'
import type { Page } from './dto'

export interface AuthorDto { id: string; nickname: string; avatarFileId: string | null }
export interface ReplyDto { id: string; authorId: string; author: AuthorDto; targetUserId: string; targetUser: AuthorDto | null; content: string; createdAt: string; canDelete: boolean }
export interface CommentDto { id: string; postId: string; authorId: string; author: AuthorDto; content: string; createdAt: string; canDelete: boolean; replies: ReplyDto[] }
export interface PostDto {
  id: string; authorId: string; author: AuthorDto; content: string; imageFileId: string | null
  createdAt: string; canDelete: boolean; likeCount: number; liked?: boolean
  _count?: { comments: number }; comments?: CommentDto[]
}

export const listPostsPage = async (page = 1): Promise<Page<PostDto>> =>
  (await apiClient.get<Page<PostDto>>('/community/posts', { params: { page, pageSize: 20 } })).data
export const listMyPostsPage = async (page = 1): Promise<Page<PostDto>> =>
  (await apiClient.get<Page<PostDto>>('/me/posts', { params: { page, pageSize: 20 } })).data
export const readPost = async (id: string): Promise<PostDto> =>
  (await apiClient.get<PostDto>(`/community/posts/${encodeURIComponent(id)}`)).data
export const likePost = async (id: string): Promise<{ liked: boolean; likeCount: number }> =>
  (await apiClient.put<{ liked: boolean; likeCount: number }>(`/community/posts/${encodeURIComponent(id)}/like`)).data
export const unlikePost = async (id: string): Promise<{ liked: boolean; likeCount: number }> =>
  (await apiClient.delete<{ liked: boolean; likeCount: number }>(`/community/posts/${encodeURIComponent(id)}/like`)).data
export const deletePostRequest = async (id: string): Promise<void> => {
  await apiClient.delete(`/community/posts/${encodeURIComponent(id)}`)
}
export const commentRequest = async (id: string, content: string): Promise<CommentDto> =>
  (await apiClient.post<CommentDto>(`/community/posts/${encodeURIComponent(id)}/comments`, { content })).data
export const replyRequest = async (id: string, targetUserId: string, content: string): Promise<ReplyDto> =>
  (await apiClient.post<ReplyDto>(`/community/comments/${encodeURIComponent(id)}/replies`, { content, targetUserId })).data
export const deleteCommentRequest = async (id: string): Promise<void> => {
  await apiClient.delete(`/community/comments/${encodeURIComponent(id)}`)
}
export const deleteReplyRequest = async (id: string): Promise<void> => {
  await apiClient.delete(`/community/replies/${encodeURIComponent(id)}`)
}

export const createPostRequest = async (content: string, imageFileId?: string): Promise<{ id: string }> =>
  (await apiClient.post<{ id: string }>('/community/posts', {
    content,
    ...(imageFileId ? { imageFileId } : {}),
  })).data
