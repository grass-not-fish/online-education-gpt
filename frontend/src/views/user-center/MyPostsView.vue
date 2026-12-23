<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { deletePost, listUserPosts } from '@/services/communityService'
import { useAuthStore } from '@/stores/authStore'
import type { CommunityPost } from '@/services/communityService'
import { formatShanghaiTime } from '@/utils/time'

const authStore = useAuthStore()
const posts = ref<CommunityPost[]>([])
const loading = ref(true)

const load = async () => {
  if (authStore.session?.role === 'user') posts.value = await listUserPosts(authStore.session.userId)
  loading.value = false
}
const remove = async (postId: string) => {
  if (authStore.session?.role !== 'user') return
  await deletePost(postId, authStore.session.userId)
  await load()
}
onMounted(load)
</script>

<template><section class="center-page"><header><p>我的内容</p><h1>我的帖子</h1><span>这里只收录你发布的帖子，不混入评论和回复。</span></header><p v-if="loading" class="state">正在读取帖子…</p><div v-else-if="posts.length" class="posts"><article v-for="post in posts" :key="post.id"><div><p>{{ post.content }}</p><time>{{ formatShanghaiTime(post.createdAt) }}</time></div><RouterLink :to="`/community/${post.id}`">查看</RouterLink><button type="button" @click="remove(post.id)">删除</button></article></div><div v-else class="state"><p>你还没有发布过帖子。</p><RouterLink to="/community/create">去分享学习动态</RouterLink></div></section></template>

<style scoped lang="scss">
.center-page>header{margin-bottom:24px}.center-page>header p{margin:0;color:var(--zx-blue-600);font-size:12px;font-weight:800}.center-page h1{margin:6px 0}.center-page>header span,time{color:var(--zx-ink-600)}.posts{display:grid;gap:12px}.posts article{display:grid;grid-template-columns:1fr auto auto;gap:16px;align-items:center;padding:20px;border:1px solid var(--zx-border);border-radius:14px;background:#fff}.posts p{display:-webkit-box;overflow:hidden;margin:0 0 7px;line-height:1.65;-webkit-box-orient:vertical;-webkit-line-clamp:2}.posts time{font-size:12px}.posts a{color:var(--zx-blue-600);font-weight:700}.posts button{border:0;color:var(--zx-danger);background:transparent}.state{padding:42px;border:1px dashed var(--zx-border);border-radius:14px;text-align:center;background:#fff}.state a{color:var(--zx-blue-600);font-weight:700}
</style>
