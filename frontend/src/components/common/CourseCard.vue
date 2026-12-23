<script setup lang="ts">
import { computed } from 'vue'

import type { CoursePreview } from '@/api/courses'

const props = defineProps<{
  course: CoursePreview
}>()

const courseTypeLabel = computed(() => {
  const labels: Record<CoursePreview['type'], string> = {
    video: '视频课程',
    audio: '音频课程',
    article: '图文课程',
  }
  return labels[props.course.type]
})

const price = computed(() => (props.course.salePrice / 100).toFixed(2))
</script>

<template>
  <article class="course-card">
    <RouterLink class="course-card__cover" :to="`/courses/${course.id}`">
      <img v-if="course.cover" :src="course.cover" :alt="`${course.title}课程封面`" />
      <div v-else class="course-card__art" :data-course-type="course.type" aria-hidden="true">
        <span>{{ courseTypeLabel }}</span>
        <i></i>
        <b>{{ course.title.slice(0, 2) }}</b>
      </div>
    </RouterLink>
    <div class="course-card__body">
      <span class="course-card__type">{{ courseTypeLabel }}</span>
      <h3>
        <RouterLink :to="`/courses/${course.id}`">{{ course.title }}</RouterLink>
      </h3>
      <p v-if="course.summary">{{ course.summary }}</p>
      <div class="course-card__meta">
        <span v-if="course.instructor">{{ course.instructor }}</span>
        <strong><small>¥</small>{{ price }}</strong>
      </div>
    </div>
  </article>
</template>

<style scoped lang="scss">
.course-card {
  overflow: hidden;
  border: 1px solid rgba(18, 54, 95, 0.1);
  border-radius: var(--zx-radius-md);
  background: var(--zx-surface);
  box-shadow: 0 10px 28px rgba(15, 51, 92, 0.07);
  transition:
    transform 180ms ease,
    box-shadow 180ms ease;
}

.course-card:hover {
  box-shadow: var(--zx-shadow-card);
  transform: translateY(-4px);
}

.course-card__cover {
  display: block;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  background: var(--zx-navy-900);
}

.course-card__cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.course-card__art {
  position: relative;
  display: flex;
  height: 100%;
  align-items: flex-end;
  padding: 22px;
  overflow: hidden;
  color: #fff;
  background:
    linear-gradient(135deg, rgba(47, 125, 244, 0.88), rgba(8, 35, 66, 0.96)),
    var(--zx-navy-900);
}

.course-card__art::before,
.course-card__art::after {
  position: absolute;
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 50%;
  content: '';
}

.course-card__art::before {
  top: -38px;
  right: -20px;
  width: 150px;
  height: 150px;
}

.course-card__art::after {
  top: 29px;
  right: 47px;
  width: 72px;
  height: 72px;
  background: rgba(232, 185, 79, 0.16);
}

.course-card__art span {
  position: relative;
  z-index: 1;
  padding: 5px 9px;
  border: 1px solid rgba(255, 255, 255, 0.32);
  border-radius: 999px;
  font-size: 11px;
  letter-spacing: 0.08em;
}

.course-card__art b {
  position: absolute;
  top: 24px;
  left: 22px;
  font-family: var(--zx-font-display);
  font-size: 38px;
  font-weight: 700;
}

.course-card__body {
  padding: 20px;
}

.course-card__type {
  color: var(--zx-blue-600);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
}

.course-card h3 {
  margin: 8px 0 10px;
  color: var(--zx-navy-900);
  font-family: var(--zx-font-display);
  font-size: 20px;
  line-height: 1.4;
}

.course-card h3 a:hover {
  color: var(--zx-blue-600);
}

.course-card p {
  min-height: 48px;
  margin: 0;
  color: var(--zx-ink-600);
  font-size: 14px;
  line-height: 1.7;
}

.course-card__meta {
  display: flex;
  align-items: end;
  justify-content: space-between;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--zx-border);
  color: var(--zx-ink-600);
  font-size: 13px;
}

.course-card__meta strong {
  color: var(--zx-danger);
  font-size: 21px;
}

.course-card__meta small {
  margin-right: 2px;
  font-size: 12px;
}
</style>
