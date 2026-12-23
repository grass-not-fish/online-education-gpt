<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import PostCard from '@/components/community/PostCard.vue'
import { listPublishedPosts, type CommunityPost } from '@/services/communityService'
import { useAuthStore } from '@/stores/authStore'

const authStore = useAuthStore()
const canPublish = computed(() => authStore.session?.role === 'user')
const posts = ref<CommunityPost[]>([])
const loading = ref(true)
const errorMessage = ref('')

onMounted(async () => {
  try {
    posts.value = await listPublishedPosts()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '社区内容读取失败'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <main class="community-page user-page-shell">
    <header class="community-heading"><div><p>LEARNING TOGETHER</p><h1>学习社区</h1><span>记录学习中的新发现，也听听同行者的思考。</span></div><RouterLink v-if="canPublish" to="/community/create">发布动态</RouterLink></header>
    <p v-if="loading" class="community-state">正在读取社区动态…</p>
    <p v-else-if="errorMessage" class="community-state" role="alert">{{ errorMessage }}</p>
    <section v-else-if="posts.length" class="post-feed"><PostCard v-for="post in posts" :key="post.id" :post="post" :author="post.author" :comment-count="post.commentCount" /></section>
    <div v-else class="community-state"><p>社区里还没有动态。</p><RouterLink v-if="canPublish" to="/community/create">发布第一条动态</RouterLink></div>
  </main>
</template>

<style scoped lang="scss">
.community-page{padding:54px 0 90px}.community-heading{display:flex;justify-content:space-between;gap:28px;align-items:end;margin-bottom:28px}.community-heading p{margin:0;color:var(--zx-blue-600);font-size:12px;font-weight:800}.community-heading h1{margin:7px 0;color:var(--zx-navy-900);font-family:var(--zx-font-display);font-size:clamp(36px,6vw,58px)}.community-heading span{color:var(--zx-ink-600)}.community-heading>a{padding:12px 19px;border-radius:999px;color:#fff;background:var(--zx-blue-600);font-weight:800}.post-feed{display:grid;gap:18px;max-width:820px}.community-state{max-width:820px;padding:42px;border:1px dashed var(--zx-border);border-radius:18px;text-align:center;background:#fff}.community-state a{color:var(--zx-blue-600);font-weight:700}@media(max-width:600px){.community-heading{align-items:flex-start}.community-heading>a{flex:none}}
</style>
