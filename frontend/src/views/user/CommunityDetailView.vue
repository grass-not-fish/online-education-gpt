<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import CommentThread from '@/components/community/CommentThread.vue'
import ReplyComposer from '@/components/community/ReplyComposer.vue'
import { addComment, deletePost, getPostThread, togglePostLike, type PostThread } from '@/services/communityService'
import { useAuthStore } from '@/stores/authStore'
import { formatShanghaiTime } from '@/utils/time'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const thread = ref<PostThread | null>(null)
const loading = ref(true)
const errorMessage = ref('')
const currentUserId = computed(() => authStore.session?.role === 'user' ? authStore.session.userId : undefined)

const load = async () => {
  loading.value = true
  thread.value = await getPostThread(String(route.params.id))
  loading.value = false
}
const goToLogin = () => router.push({ path: '/login', query: { redirect: route.fullPath } })
const submitComment = async (content: string, clear: () => void) => {
  if (!currentUserId.value) return goToLogin()
  errorMessage.value = ''
  try { await addComment(String(route.params.id), currentUserId.value, content); clear(); await load() }
  catch (error) { errorMessage.value = error instanceof Error ? error.message : '评论发布失败' }
}
const like = async () => {
  if (!currentUserId.value || !thread.value) return
  try {
    const result = await togglePostLike(thread.value.post.id, currentUserId.value, thread.value.post.liked)
    thread.value.post.liked = result.liked
    thread.value.post.likeCount = result.likeCount
  } catch (error) { errorMessage.value = error instanceof Error ? error.message : '点赞失败' }
}
const removePost = async () => {
  if (!currentUserId.value || !thread.value) return
  await deletePost(thread.value.post.id, currentUserId.value)
  await router.push('/community')
}

onMounted(load)
</script>

<template>
  <main class="community-detail user-page-shell">
    <p v-if="loading" class="detail-state">正在读取帖子…</p>
    <p v-else-if="!thread" class="detail-state">帖子不存在或已被删除。</p>
    <template v-else>
      <RouterLink class="back-link" to="/community">← 返回社区</RouterLink>
      <article class="post-detail"><header><div><strong>{{ thread.post.author.nickname }}</strong><time>{{ formatShanghaiTime(thread.post.createdAt) }}</time></div><button v-if="thread.post.canDelete" type="button" @click="removePost">删除帖子</button></header><p>{{ thread.post.content }}</p><img v-if="thread.post.image" :src="thread.post.image" alt="帖子配图" /><footer><button v-if="currentUserId" type="button" @click="like">{{ thread.post.liked ? '取消点赞' : '点赞' }} · {{ thread.post.likeCount }}</button><span v-else>赞 {{ thread.post.likeCount }}</span><button type="button" data-comment-entry @click="currentUserId ? undefined : goToLogin()">评论 · {{ thread.comments.length }}</button></footer></article>
      <section class="discussion"><header><p>DISCUSSION</p><h2>评论与回复</h2></header><p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p><ReplyComposer v-if="currentUserId" data-comment-composer placeholder="写下你的评论" submit-label="发布评论" @submit="submitComment" /><CommentThread :threads="thread.comments" :authors="thread.authors" :current-user-id="currentUserId" @refresh="load" @login="goToLogin" /></section>
    </template>
  </main>
</template>

<style scoped lang="scss">
.community-detail{max-width:900px;padding:46px 0 90px}.back-link{display:inline-block;margin-bottom:18px;color:var(--zx-blue-600);font-weight:700}.post-detail{padding:clamp(24px,5vw,44px);border:1px solid var(--zx-border);border-radius:22px;background:#fff;box-shadow:var(--zx-shadow-soft)}.post-detail header,.post-detail footer{display:flex;justify-content:space-between;gap:18px;align-items:center}.post-detail header strong,.post-detail header time{display:block}.post-detail header time{margin-top:4px;color:var(--zx-ink-600);font-size:12px}.post-detail header button{border:0;color:var(--zx-danger);background:transparent}.post-detail>p{margin:30px 0;color:var(--zx-ink-900);font-size:18px;line-height:1.9;white-space:pre-wrap}.post-detail>img{width:100%;max-height:520px;border-radius:16px;object-fit:cover}.post-detail footer{justify-content:flex-start;margin-top:26px;padding-top:18px;border-top:1px solid var(--zx-border)}.post-detail footer button{padding:8px 14px;border:1px solid var(--zx-border);border-radius:999px;color:var(--zx-blue-600);background:#fff;font-weight:700}.discussion{display:grid;gap:18px;margin-top:38px}.discussion>header p{margin:0;color:var(--zx-blue-600);font-size:11px;font-weight:800}.discussion h2{margin:5px 0;font-family:var(--zx-font-display)}.detail-state,.form-error{padding:32px;border:1px dashed var(--zx-border);border-radius:16px;text-align:center}.form-error{color:var(--zx-danger)}
</style>
