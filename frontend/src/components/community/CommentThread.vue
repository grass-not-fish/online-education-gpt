<script setup lang="ts">
import { ref } from 'vue'

import ReplyComposer from '@/components/community/ReplyComposer.vue'
import type { CommunityAuthor, ThreadComment } from '@/services/communityService'
import { addReply, deleteComment, deleteReply } from '@/services/communityService'
import { formatShanghaiTime } from '@/utils/time'

const props = defineProps<{
  threads: ThreadComment[]
  authors: Record<string, CommunityAuthor>
  currentUserId?: string
}>()
const emit = defineEmits<{ refresh: []; login: [] }>()

const activeReply = ref<{ commentId: string; targetUserId: string } | null>(null)
const errorMessage = ref('')
const authorName = (userId: string) => props.authors[userId]?.nickname ?? '知序学员'

const openReply = (commentId: string, targetUserId: string) => {
  if (!props.currentUserId) {
    emit('login')
    return
  }
  activeReply.value = { commentId, targetUserId }
}

const submitReply = async (content: string, clear: () => void) => {
  if (!props.currentUserId || !activeReply.value) return
  errorMessage.value = ''
  try {
    await addReply(
      activeReply.value.commentId,
      activeReply.value.targetUserId,
      props.currentUserId,
      content,
    )
    clear()
    activeReply.value = null
    emit('refresh')
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '回复发布失败'
  }
}

const removeComment = async (id: string) => {
  if (!props.currentUserId) return
  await deleteComment(id, props.currentUserId)
  emit('refresh')
}

const removeReply = async (id: string) => {
  if (!props.currentUserId) return
  await deleteReply(id, props.currentUserId)
  emit('refresh')
}
</script>

<template>
  <div class="comment-list">
    <p v-if="errorMessage" class="thread-error" role="alert">{{ errorMessage }}</p>
    <article v-for="thread in threads" :key="thread.comment.id" class="comment-item">
      <div class="comment-head"><strong>{{ authorName(thread.comment.userId) }}</strong><time>{{ formatShanghaiTime(thread.comment.createdAt) }}</time></div>
      <p>{{ thread.comment.content }}</p>
      <div class="thread-actions">
        <button class="thread-action" type="button" data-reply-entry @click="openReply(thread.comment.id, thread.comment.userId)">回复</button>
        <button v-if="currentUserId === thread.comment.userId" type="button" @click="removeComment(thread.comment.id)">删除</button>
      </div>
      <div v-if="thread.replies.length" class="reply-list">
        <article v-for="reply in thread.replies" :key="reply.id" class="reply-item">
          <p><strong>{{ authorName(reply.userId) }}</strong><span> 回复 @{{ authorName(reply.targetUserId) }}</span>：{{ reply.content }}</p>
          <div class="reply-meta"><time>{{ formatShanghaiTime(reply.createdAt) }}</time><button class="thread-action" type="button" data-reply-entry @click="openReply(thread.comment.id, reply.userId)">回复</button><button v-if="currentUserId === reply.userId" type="button" @click="removeReply(reply.id)">删除</button></div>
        </article>
      </div>
      <ReplyComposer v-if="activeReply?.commentId === thread.comment.id" data-reply-composer :placeholder="`回复 @${authorName(activeReply.targetUserId)}`" @submit="submitReply" />
    </article>
    <p v-if="!threads.length" class="thread-empty">还没有评论，来开启第一段讨论吧。</p>
  </div>
</template>

<style scoped lang="scss">
.comment-list{display:grid;gap:16px}.comment-item{padding:20px;border:1px solid var(--zx-border);border-radius:16px;background:#fff}.comment-head,.reply-meta,.thread-actions{display:flex;gap:12px;align-items:center}.comment-head time,.reply-meta time{color:var(--zx-ink-600);font-size:12px}.comment-item>p{line-height:1.75}.thread-actions button,.reply-meta button{padding:0;border:0;color:var(--zx-blue-600);background:transparent;font-size:13px;font-weight:700}.thread-actions button+button,.reply-meta button+button{color:var(--zx-danger)}.reply-list{display:grid;gap:10px;margin:16px 0 0 30px;padding:14px;border-radius:12px;background:#f4f7fb}.reply-item+ .reply-item{padding-top:10px;border-top:1px solid var(--zx-border)}.reply-item p{margin:0 0 8px;line-height:1.65}.reply-item span{color:var(--zx-blue-600)}.thread-empty,.thread-error{padding:22px;border:1px dashed var(--zx-border);border-radius:14px;text-align:center}.thread-error{color:var(--zx-danger)}.reply-composer{margin-top:16px}@media(max-width:600px){.reply-list{margin-left:0}}
</style>
