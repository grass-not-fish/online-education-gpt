<script setup lang="ts">
import type { CommunityAuthor } from '@/services/communityService'
import type { CommunityPost } from '@/services/communityService'
import { formatShanghaiTime } from '@/utils/time'

defineProps<{
  post: CommunityPost
  author?: CommunityAuthor
  commentCount?: number
}>()
</script>

<template>
  <article class="post-card">
    <header>
      <span class="avatar">{{ author?.nickname.slice(0, 1) || '学' }}</span>
      <div><strong>{{ author?.nickname || '知序学员' }}</strong><time>{{ formatShanghaiTime(post.createdAt) }}</time></div>
    </header>
    <RouterLink class="post-content" :to="`/community/${post.id}`">
      <p>{{ post.content }}</p>
      <img v-if="post.image" :src="post.image" alt="帖子配图" />
    </RouterLink>
    <footer><span>赞 {{ post.likeCount }}</span><span>评论 {{ commentCount ?? 0 }}</span><RouterLink :to="`/community/${post.id}`">查看讨论</RouterLink></footer>
  </article>
</template>

<style scoped lang="scss">
.post-card{padding:24px;border:1px solid var(--zx-border);border-radius:20px;background:#fff;box-shadow:var(--zx-shadow-soft)}header{display:flex;gap:12px;align-items:center}.avatar{display:grid;width:42px;height:42px;place-items:center;border-radius:50%;color:#fff;background:linear-gradient(145deg,var(--zx-blue-600),var(--zx-navy-900));font-weight:800}header strong,header time{display:block}header time{margin-top:3px;color:var(--zx-ink-600);font-size:12px}.post-content{display:block;margin-top:18px}.post-content p{display:-webkit-box;overflow:hidden;margin:0;color:var(--zx-ink-900);font-size:16px;line-height:1.85;-webkit-box-orient:vertical;-webkit-line-clamp:4}.post-content img{width:100%;max-height:360px;margin-top:16px;border-radius:14px;object-fit:cover}footer{display:flex;gap:20px;align-items:center;margin-top:20px;padding-top:16px;border-top:1px solid #edf1f6;color:var(--zx-ink-600);font-size:13px}footer a{margin-left:auto;color:var(--zx-blue-600);font-weight:700}
</style>
