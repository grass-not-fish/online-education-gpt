/** 社区内容树中支持的节点种类。 */
export type CommunityNodeKind = 'post' | 'comment' | 'reply'

/** 帖子、评论与回复共享的作者和正文信息。 */
interface CommunityNodeBase {
  id: string
  userId: string
  content: string
  createdAt: string
}

/** 社区信息流中的一级帖子。 */
export interface Post extends CommunityNodeBase {
  kind: 'post'
  image: string | null
  likedBy: string[]
  published: boolean
}

/** 直接归属于帖子的一级评论。 */
export interface Comment extends CommunityNodeBase {
  kind: 'comment'
  postId: string
}

/** 扁平挂载在一级评论下的回复。 */
export interface Reply extends CommunityNodeBase {
  kind: 'reply'
  commentId: string
  targetUserId: string
}

/** 以 kind 字段区分层级的社区节点联合类型。 */
export type CommunityNode = Post | Comment | Reply

/** 社区内容域的持久化集合。 */
export interface CommunityData {
  posts: Post[]
  comments: Comment[]
  replies: Reply[]
}

/** 可启停的社区内容屏蔽词。 */
export interface BlockedWord {
  id: string
  value: string
  enabled: boolean
  createdAt: string
}
