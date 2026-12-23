<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import ChapterList from '@/components/course/ChapterList.vue'
import RichTextContent from '@/components/editor/RichTextContent.vue'
import { getPublishedCourse } from '@/services/courseService'
import { isCourseFavorite, toggleCourseFavorite } from '@/services/favoriteService'
import { claimApiCoupon, listApiClaimableCoupons } from '@/services/couponService'
import type { ClaimableDto } from '@/api/coupons'
import { useAuthStore } from '@/stores/authStore'
import type { PublicCourseDetail } from '@/api/courses'
import { ApiError } from '@/api/client'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const course = ref<PublicCourseDetail | null>(null)
const loading = ref(true)
const errorMessage = ref('')
const entitled = ref(false)
const favorited = ref(false)
const favoriteSubmitting = ref(false)
const favoriteError = ref('')
const claimable = ref<ClaimableDto[]>([])
const couponSubmitting = ref<string | null>(null)
const couponError = ref('')
const claimKeys = new Map<string, string>()

const price = computed(() => (course.value ? (course.value.salePrice / 100).toFixed(2) : '0.00'))
const actionLabel = computed(() => (entitled.value ? '开始学习' : '立即学习'))
const userId = computed(() =>
  authStore.session?.role === 'user' ? authStore.session.userId : null,
)

onMounted(async () => {
  const courseId = String(route.params.id)
  try {
    const found = await getPublishedCourse(courseId)
    entitled.value = found.entitlement.learningAvailable
    course.value = found
    if (userId.value) favorited.value = await isCourseFavorite(userId.value, courseId)
    try { claimable.value = await listApiClaimableCoupons(courseId) }
    catch { couponError.value = '优惠券暂时无法读取' }
  } catch (error) {
    errorMessage.value = error instanceof ApiError && error.status === 404
      ? '课程不存在或暂未开放。' : '课程信息暂时无法读取，请稍后重试。'
  } finally {
    loading.value = false
  }
})

const handleCourseAction = async () => {
  if (!course.value) return
  if (!userId.value) {
    await router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  await router.push(
    entitled.value ? `/courses/${course.value.id}/learn` : `/checkout/${course.value.id}`,
  )
}

const claim = async (item: ClaimableDto) => {
  if (couponSubmitting.value || item.claimed) return
  if (!userId.value) {
    await router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  couponSubmitting.value = item.template.id
  couponError.value = ''
  const key = claimKeys.get(item.template.id) ?? crypto.randomUUID()
  claimKeys.set(item.template.id, key)
  try {
    await claimApiCoupon(item.template.id, key)
    item.claimed = true
    claimKeys.delete(item.template.id)
  } catch (error) {
    couponError.value = error instanceof Error ? error.message : '领取失败，请重试'
  } finally { couponSubmitting.value = null }
}

const handleFavorite = async () => {
  if (!course.value || favoriteSubmitting.value) return
  if (!userId.value) {
    await router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  favoriteSubmitting.value = true
  favoriteError.value = ''
  try {
    favorited.value = await toggleCourseFavorite(userId.value, course.value.id, favorited.value)
  } catch (error) {
    favoriteError.value = error instanceof Error ? error.message : '收藏操作失败，请重试。'
  } finally {
    favoriteSubmitting.value = false
  }
}

</script>

<template>
  <section v-if="loading" class="detail-state user-page-shell" role="status">正在读取课程…</section>
  <section v-else-if="errorMessage" class="detail-state detail-state--error user-page-shell" role="alert">{{ errorMessage }}</section>
  <div v-else-if="course" class="course-detail">
    <header class="course-detail__hero">
      <div class="user-page-shell course-detail__hero-inner">
        <div class="course-detail__copy">
          <p>知序课程 · {{ course.instructor }}</p>
          <h1>{{ course.title }}</h1>
          <span>{{ course.summary }}</span>
          <div class="course-detail__facts"><b>{{ course.chapters.length }}</b> 个有序章节 <i></i> 一次报名，持续学习</div>
        </div>
        <aside class="course-purchase">
          <small>当前售价</small>
          <strong><span>¥</span>{{ price }}</strong>
          <del v-if="course.originalPrice !== course.salePrice">¥{{ (course.originalPrice / 100).toFixed(2) }}</del>
          <button data-course-action type="button" @click="handleCourseAction">{{ actionLabel }}</button>
          <button class="favorite-action" data-favorite-action type="button" :disabled="favoriteSubmitting" @click="handleFavorite">{{ favoriteSubmitting ? '提交中…' : favorited ? '取消收藏' : '收藏课程' }}</button>
          <span v-if="favoriteError" role="alert">{{ favoriteError }}</span>
          <div v-if="claimable.length" class="course-coupons">
            <div v-for="item in claimable" :key="item.template.id">
              <span>{{ item.template.name }} · ¥{{ (item.template.amount / 100).toFixed(2) }}</span>
              <button data-claim-coupon type="button" :disabled="item.claimed || !!couponSubmitting" @click="claim(item)">{{ item.claimed ? '已领取' : couponSubmitting === item.template.id ? '提交中' : '领取' }}</button>
            </div>
          </div>
          <span v-if="couponError" role="alert">{{ couponError }}</span>
          <p>支付为模拟流程，不产生真实扣款。</p>
        </aside>
      </div>
    </header>

    <main class="user-page-shell course-detail__body">
      <article>
        <p class="section-kicker">ABOUT · 课程介绍</p>
        <h2>这门课会带你走过什么</h2>
        <RichTextContent class="course-description" :html="course.description" />
      </article>
      <section>
        <div class="detail-section-heading"><div><p class="section-kicker">SYLLABUS · 课程目录</p><h2>沿着章节，逐步推进</h2></div><span>{{ entitled ? '课程内容已解锁' : '报名后解锁内容' }}</span></div>
        <ChapterList :chapters="course.chapters" :entitled="entitled" />
      </section>
    </main>
  </div>
</template>

<style scoped lang="scss">
.detail-state { margin-block: 60px; padding: 48px; border: 1px dashed var(--zx-border); border-radius: var(--zx-radius-md); text-align: center; background: #fff; }
.detail-state--error { color: var(--zx-danger); }
.course-detail { padding-bottom: 88px; }
.course-detail__hero { color: #fff; background: radial-gradient(circle at 76% 12%, rgba(47,125,244,.3), transparent 28%), var(--zx-navy-950); }
.course-detail__hero-inner { display: grid; grid-template-columns: minmax(0, 1fr) 330px; gap: clamp(40px, 7vw, 96px); align-items: center; min-height: 480px; padding-block: 64px; }
.course-detail__copy > p, .section-kicker { margin: 0; color: var(--zx-gold-500); font-size: 11px; font-weight: 800; letter-spacing: .15em; }
.course-detail__copy h1 { max-width: 760px; margin: 16px 0; font-family: var(--zx-font-display); font-size: clamp(42px, 6vw, 70px); line-height: 1.15; }
.course-detail__copy > span { display: block; max-width: 640px; color: #bdcce0; font-size: 17px; line-height: 1.8; }
.course-detail__facts { display: flex; gap: 10px; align-items: center; margin-top: 30px; color: #9eb1ca; font-size: 13px; }
.course-detail__facts b { color: var(--zx-gold-500); font-size: 22px; }
.course-detail__facts i { width: 1px; height: 14px; background: rgba(255,255,255,.2); }
.course-purchase { padding: 28px; border: 1px solid rgba(255,255,255,.14); border-radius: var(--zx-radius-lg); background: rgba(255,255,255,.07); box-shadow: 0 24px 60px rgba(0,0,0,.24); backdrop-filter: blur(14px); }
.course-purchase small, .course-purchase strong { display: block; }
.course-purchase small { color: #9eb1ca; }
.course-purchase strong { margin-top: 8px; color: var(--zx-gold-500); font-size: 38px; }
.course-purchase strong span { margin-right: 4px; font-size: 16px; }
.course-purchase del { color: #8da1bb; font-size: 12px; }
.course-coupons { display: grid; gap: 7px; margin-top: 18px; }
.course-coupons > div { display: flex; gap: 10px; align-items: center; justify-content: space-between; padding: 9px 11px; border: 1px solid rgba(255,211,108,.28); border-radius: 10px; color: #dce8f6; background: rgba(255,211,108,.08); font-size: 11px; }
.course-coupons > div button { width: auto; min-height: 0; margin: 0; padding: 5px 9px; color: var(--zx-navy-950); font-size: 11px; }
.course-coupons > div button:disabled { cursor: default; opacity: .65; }
.course-coupons > p { margin: 0; color: #bcd1e9; text-align: left; }
.course-purchase button { width: 100%; min-height: 48px; margin-top: 22px; border: 0; border-radius: 999px; color: var(--zx-navy-950); background: var(--zx-gold-500); font-weight: 800; }
.course-purchase .favorite-action { margin-top: 10px; border: 1px solid rgba(255,255,255,.22); color: #fff; background: transparent; }
.course-purchase p { margin: 15px 0 0; color: #8da1bb; font-size: 11px; line-height: 1.6; text-align: center; }
.course-detail__body { display: grid; gap: 64px; padding-top: 70px; }
.course-detail__body h2 { margin: 10px 0 18px; color: var(--zx-navy-900); font-family: var(--zx-font-display); font-size: clamp(28px, 4vw, 40px); }
.course-description { max-width: 820px; margin: 0; color: var(--zx-ink-600); font-size: 16px; line-height: 2; }
.detail-section-heading { display: flex; gap: 20px; align-items: end; justify-content: space-between; margin-bottom: 22px; }
.detail-section-heading h2 { margin-bottom: 0; }
.detail-section-heading > span { color: var(--zx-blue-600); font-size: 12px; font-weight: 800; }
@media (max-width: 820px) { .course-detail__hero-inner { grid-template-columns: 1fr; } .course-purchase { width: min(100%, 420px); } }
@media (max-width: 560px) { .course-detail__hero-inner { padding-block: 48px; } .detail-section-heading { align-items: flex-start; flex-direction: column; } }
</style>
