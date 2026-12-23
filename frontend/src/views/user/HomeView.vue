<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import CourseCard from '@/components/common/CourseCard.vue'
import { listActiveHomePromotions, listFeaturedCourses } from '@/services/homeService'
import type { CoursePreview } from '@/api/courses'
import type { HomePromotionDto } from '@/api/dto'

const courses = ref<CoursePreview[]>([])
const promotions = ref<HomePromotionDto[]>([])
const loading = ref(true)
const errorMessage = ref('')
const viewportWidth = ref(typeof window === 'undefined' ? 1440 : window.innerWidth)

const courseColumns = computed(() => {
  if (viewportWidth.value <= 520) return 1
  if (viewportWidth.value <= 900) return 2
  return 3
})
const promotionTarget = computed(() =>
  promotions.value[0]?.type === 'seckill' ? '/seckills' : '/group-buys',
)

const updateViewport = () => {
  viewportWidth.value = window.innerWidth
}

onMounted(async () => {
  window.addEventListener('resize', updateViewport, { passive: true })
  try {
    const [featured, promotionResponse] = await Promise.all([
      listFeaturedCourses(),
      listActiveHomePromotions(),
    ])
    courses.value = featured
    promotions.value = promotionResponse.items
  } catch {
    errorMessage.value = '首页内容暂时无法读取，请刷新页面重试。'
  } finally {
    loading.value = false
  }
})

onBeforeUnmount(() => window.removeEventListener('resize', updateViewport))
</script>

<template>
  <div class="home-view">
    <section class="home-hero">
      <div class="user-page-shell home-hero__inner">
        <div class="home-hero__copy">
          <p class="home-hero__eyebrow">知序课堂 · 有路径的在线学习</p>
          <h1>把知识，<br /><em>学成自己的能力</em></h1>
          <p class="home-hero__lead">
            从理解、练习到检验，用一条清晰可见的学习路径，把零散时间变成持续成长。
          </p>
          <div class="home-hero__actions">
            <RouterLink class="home-hero__primary" to="/courses">开始选课</RouterLink>
            <RouterLink class="home-hero__secondary" to="/group-buys">查看限时活动</RouterLink>
          </div>
        </div>

        <div class="learning-orbit" aria-label="知序课堂学习路径：理解、实践、检验">
          <span class="learning-orbit__label">LEARNING PATH</span>
          <ol>
            <li><b>01</b><span>理解</span><small>建立知识结构</small></li>
            <li><b>02</b><span>实践</span><small>完成课程章节</small></li>
            <li><b>03</b><span>检验</span><small>用考试确认掌握</small></li>
          </ol>
        </div>
      </div>
    </section>

    <section class="home-proof user-page-shell" aria-label="学习方式">
      <p><strong>顺序清晰</strong><span>从章节到能力，知道下一步学什么</span></p>
      <p><strong>进度可见</strong><span>每一次访问都沉淀为学习记录</span></p>
      <p><strong>学练结合</strong><span>课程、考试与社区形成完整闭环</span></p>
    </section>

    <section v-if="loading || errorMessage || courses.length > 0" class="home-courses user-page-shell">
      <div class="user-section-heading">
        <div>
          <h2>从一门值得学完的课开始</h2>
          <p>精简但完整的课程路径，适合在真实工作与生活节奏中持续推进。</p>
        </div>
        <RouterLink class="text-link" to="/courses">查看更多</RouterLink>
      </div>

      <p v-if="loading" class="home-state" role="status">正在整理课程…</p>
      <p v-else-if="errorMessage" class="home-state home-state--error" role="alert">
        {{ errorMessage }}
      </p>
      <div
        v-else
        class="home-courses__grid"
        data-course-grid
        :data-columns="courseColumns"
      >
        <CourseCard v-for="course in courses" :key="course.id" :course="course" />
      </div>
    </section>

    <section v-if="promotions.length" class="home-promotion user-page-shell">
      <div class="home-promotion__copy">
        <span>限时学习计划</span>
        <h2>{{ promotions[0].type === 'group-buy' ? '限时拼团' : '限时秒杀' }} · ¥{{ (promotions[0].price / 100).toFixed(2) }}</h2>
        <p>和同路的人一起开始，让学习从“准备一下”真正走到第一步。</p>
      </div>
      <RouterLink :to="promotionTarget">查看活动</RouterLink>
    </section>
  </div>
</template>

<style scoped lang="scss">
.home-view {
  padding-bottom: 88px;
}

.home-hero {
  position: relative;
  overflow: hidden;
  color: #fff;
  background:
    radial-gradient(circle at 80% 10%, rgba(47, 125, 244, 0.28), transparent 30%),
    linear-gradient(125deg, var(--zx-navy-950), var(--zx-navy-900) 62%, #0f3969);
}

.home-hero::after {
  position: absolute;
  right: -90px;
  bottom: -160px;
  width: 410px;
  height: 410px;
  border: 1px solid rgba(232, 185, 79, 0.2);
  border-radius: 50%;
  content: '';
}

.home-hero__inner {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(390px, 0.92fr);
  gap: clamp(46px, 7vw, 100px);
  align-items: center;
  min-height: 610px;
  padding-block: 80px;
}

.home-hero__eyebrow {
  margin: 0 0 20px;
  color: var(--zx-gold-500);
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.18em;
}

.home-hero h1 {
  margin: 0;
  font-family: var(--zx-font-display);
  font-size: clamp(46px, 6vw, 78px);
  font-weight: 700;
  letter-spacing: -0.04em;
  line-height: 1.12;
}

.home-hero h1 em {
  color: #fff;
  font-style: normal;
  background: linear-gradient(transparent 72%, rgba(232, 185, 79, 0.58) 0);
}

.home-hero__lead {
  max-width: 570px;
  margin: 25px 0 0;
  color: #bdcce0;
  font-size: 17px;
  line-height: 1.9;
}

.home-hero__actions {
  display: flex;
  gap: 14px;
  margin-top: 35px;
}

.home-hero__actions a {
  display: inline-flex;
  min-height: 48px;
  align-items: center;
  justify-content: center;
  padding: 0 24px;
  border-radius: 999px;
  font-weight: 800;
}

.home-hero__primary {
  color: var(--zx-navy-950);
  background: var(--zx-gold-500);
  box-shadow: 0 12px 30px rgba(232, 185, 79, 0.2);
}

.home-hero__secondary {
  border: 1px solid rgba(255, 255, 255, 0.24);
  color: #fff;
}

.learning-orbit {
  position: relative;
  width: min(100%, 450px);
  aspect-ratio: 1;
  justify-self: end;
  border: 1px solid rgba(255, 255, 255, 0.13);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.035);
}

.learning-orbit::before,
.learning-orbit::after {
  position: absolute;
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 50%;
  content: '';
}

.learning-orbit::before {
  inset: 14%;
}

.learning-orbit::after {
  inset: 31%;
  border-color: rgba(232, 185, 79, 0.24);
  background: rgba(232, 185, 79, 0.05);
}

.learning-orbit__label {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 1;
  color: var(--zx-gold-500);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.2em;
  transform: translate(-50%, -50%);
}

.learning-orbit ol {
  margin: 0;
  padding: 0;
  list-style: none;
}

.learning-orbit li {
  position: absolute;
  z-index: 2;
  display: grid;
  width: 148px;
  padding: 16px;
  border: 1px solid rgba(255, 255, 255, 0.13);
  border-radius: 16px;
  background: rgba(8, 35, 66, 0.9);
  box-shadow: 0 18px 34px rgba(0, 0, 0, 0.2);
}

.learning-orbit li:nth-child(1) {
  top: 9%;
  left: 2%;
}

.learning-orbit li:nth-child(2) {
  top: 37%;
  right: -3%;
}

.learning-orbit li:nth-child(3) {
  bottom: 6%;
  left: 15%;
}

.learning-orbit li b {
  color: var(--zx-gold-500);
  font-size: 10px;
}

.learning-orbit li span {
  margin-top: 5px;
  font-family: var(--zx-font-display);
  font-size: 20px;
}

.learning-orbit li small {
  margin-top: 4px;
  color: #9eb1ca;
  font-size: 11px;
}

.home-proof {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  margin-top: -35px;
  overflow: hidden;
  border: 1px solid var(--zx-border);
  border-radius: var(--zx-radius-md);
  background: #fff;
  box-shadow: var(--zx-shadow-soft);
}

.home-proof p {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 24px 28px;
}

.home-proof p + p {
  border-left: 1px solid var(--zx-border);
}

.home-proof strong {
  color: var(--zx-navy-900);
  font-family: var(--zx-font-display);
  font-size: 18px;
}

.home-proof span {
  color: var(--zx-ink-600);
  font-size: 12px;
}

.home-courses {
  padding-top: 92px;
}

.home-courses__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 24px;
}

.home-state {
  padding: 42px;
  border: 1px dashed var(--zx-border);
  border-radius: var(--zx-radius-md);
  color: var(--zx-ink-600);
  text-align: center;
  background: #fff;
}

.home-state--error {
  color: var(--zx-danger);
}

.home-promotion {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 72px;
  padding: clamp(28px, 5vw, 50px);
  overflow: hidden;
  border-radius: var(--zx-radius-lg);
  color: #fff;
  background:
    radial-gradient(circle at 85% 0, rgba(232, 185, 79, 0.24), transparent 30%),
    var(--zx-navy-900);
}

.home-promotion span {
  color: var(--zx-gold-500);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.14em;
}

.home-promotion h2 {
  margin: 9px 0;
  font-family: var(--zx-font-display);
  font-size: clamp(26px, 4vw, 40px);
}

.home-promotion p {
  margin: 0;
  color: #b8c7da;
}

.home-promotion > a {
  flex: none;
  padding: 13px 22px;
  border-radius: 999px;
  color: var(--zx-navy-950);
  background: var(--zx-gold-500);
  font-weight: 800;
}

@media (max-width: 900px) {
  .home-hero__inner {
    grid-template-columns: 1fr;
    min-height: auto;
  }

  .learning-orbit {
    width: min(470px, 90vw);
    justify-self: center;
  }

  .home-courses__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 620px) {
  .home-view {
    padding-bottom: 60px;
  }

  .home-hero__inner {
    gap: 54px;
    padding-block: 58px 80px;
  }

  .home-hero h1 {
    font-size: clamp(40px, 13vw, 56px);
  }

  .home-hero__lead {
    font-size: 15px;
  }

  .home-hero__actions {
    align-items: stretch;
    flex-direction: column;
  }

  .learning-orbit {
    aspect-ratio: auto;
    border: 0;
    border-radius: 0;
    background: transparent;
  }

  .learning-orbit::before,
  .learning-orbit::after,
  .learning-orbit__label {
    display: none;
  }

  .learning-orbit ol {
    display: grid;
    gap: 10px;
  }

  .learning-orbit li {
    position: static;
    grid-template-columns: auto 1fr;
    width: auto;
  }

  .learning-orbit li b {
    grid-row: 1 / 3;
    margin-right: 12px;
  }

  .learning-orbit li span {
    margin: 0;
  }

  .home-proof {
    grid-template-columns: 1fr;
    margin-top: -28px;
  }

  .home-proof p + p {
    border-top: 1px solid var(--zx-border);
    border-left: 0;
  }

  .home-courses {
    padding-top: 68px;
  }

  .home-courses__grid {
    grid-template-columns: 1fr;
  }

  .home-promotion {
    align-items: flex-start;
    flex-direction: column;
    gap: 24px;
  }
}
</style>
