<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute } from 'vue-router'

import ArticleLesson from '@/components/course/ArticleLesson.vue'
import AudioLesson from '@/components/course/AudioLesson.vue'
import LearningSidebar from '@/components/course/LearningSidebar.vue'
import VideoLesson from '@/components/course/VideoLesson.vue'
import { getPublishedCourse } from '@/services/courseService'
import { getChapter, getChapterMediaUrl, getLearningRecord, visitChapter } from '@/services/learningService'
import { useAuthStore } from '@/stores/authStore'
import type { Chapter } from '@/types/course'
import type { PublicCourseDetail } from '@/api/courses'
import type { LearningRecord } from '@/api/learning'

const route = useRoute()
const authStore = useAuthStore()
const course = ref<PublicCourseDetail | null>(null)
const record = ref<LearningRecord | null>(null)
const currentChapter = ref<Chapter | null>(null)
const currentChapterId = ref('')
const loading = ref(true)
const errorMessage = ref('')

const currentIndex = computed(() =>
  course.value?.chapters.findIndex((chapter) => chapter.id === currentChapterId.value) ?? -1,
)

let activeMediaUrl: string | null = null
let requestVersion = 0
let disposed = false
const releaseMedia = () => {
  if (activeMediaUrl) URL.revokeObjectURL(activeMediaUrl)
  activeMediaUrl = null
}

const openChapter = async (chapterId: string) => {
  const userId = authStore.session?.role === 'user' ? authStore.session.userId : null
  if (!userId || !course.value) return
  const version = ++requestVersion
  let mediaUrl: string | null = null
  try {
    const chapter = await getChapter(course.value.id, chapterId)
    mediaUrl = chapter.type === 'article' ? null : await getChapterMediaUrl(course.value.id, chapterId)
    if (disposed || version !== requestVersion) {
      if (mediaUrl) URL.revokeObjectURL(mediaUrl)
      return
    }
    const updated = await visitChapter(userId, course.value.id, chapterId)
    if (disposed || version !== requestVersion) {
      if (mediaUrl) URL.revokeObjectURL(mediaUrl)
      return
    }
    releaseMedia()
    activeMediaUrl = mediaUrl
    mediaUrl = null
    currentChapter.value = activeMediaUrl && chapter.type !== 'article' ? { ...chapter, source: activeMediaUrl } : chapter
    currentChapterId.value = chapterId
    record.value = updated
    errorMessage.value = ''
  } catch (error) {
    if (mediaUrl) URL.revokeObjectURL(mediaUrl)
    if (version === requestVersion && !disposed) errorMessage.value = error instanceof Error ? error.message : '章节暂时无法读取。'
  }
}

onMounted(async () => {
  const userId = authStore.session?.role === 'user' ? authStore.session.userId : null
  const courseId = String(route.params.id)
  try {
    if (!userId) {
      errorMessage.value = '尚未获得课程学习权限，请先完成报名。'
      return
    }
    const found = await getPublishedCourse(courseId)
    if (!found.entitlement.learningAvailable) {
      errorMessage.value = '尚未获得课程学习权限，请先完成报名。'
      return
    }
    if (!found.chapters.length) {
      errorMessage.value = '课程暂时没有可学习的章节。'
      return
    }
    course.value = found
    const previous = await getLearningRecord(userId, courseId)
    const initialId =
      previous?.lastChapterId && found.chapters.some((item) => item.id === previous.lastChapterId)
        ? previous.lastChapterId
        : found.chapters[0]!.id
    await openChapter(initialId)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '课程内容暂时无法读取。'
  } finally {
    loading.value = false
  }
})

onUnmounted(() => {
  disposed = true
  requestVersion += 1
  releaseMedia()
})

const moveChapter = async (offset: -1 | 1) => {
  const target = course.value?.chapters[currentIndex.value + offset]
  if (target) await openChapter(target.id)
}
</script>

<template>
  <section v-if="loading" class="learning-state user-page-shell" role="status">正在准备学习空间…</section>
  <section v-else-if="errorMessage" class="learning-state learning-state--error user-page-shell" role="alert">
    <h1>暂时无法开始学习</h1>
    <p>{{ errorMessage }}</p>
    <RouterLink :to="`/courses/${String(route.params.id)}`">返回课程详情</RouterLink>
  </section>
  <main v-else-if="course && currentChapter && record" class="learning-workspace">
    <LearningSidebar
      :chapters="course.chapters"
      :current-chapter-id="currentChapter.id"
      :visited-chapter-ids="record.visitedChapterIds"
      :completed="record.completed"
      @select="openChapter"
    />
    <section class="learning-stage">
      <header>
        <div><p>{{ course.title }}</p><h1>{{ currentChapter.title }}</h1></div>
        <RouterLink :to="`/courses/${course.id}`">退出学习</RouterLink>
      </header>
      <VideoLesson v-if="currentChapter.type === 'video'" :chapter="currentChapter" />
      <AudioLesson v-else-if="currentChapter.type === 'audio'" :chapter="currentChapter" />
      <ArticleLesson v-else :chapter="currentChapter" />
      <nav aria-label="章节翻页">
        <button type="button" :disabled="currentIndex <= 0" @click="moveChapter(-1)">上一章</button>
        <span>第 {{ currentIndex + 1 }} 章，共 {{ course.chapters.length }} 章</span>
        <button data-next-chapter type="button" :disabled="currentIndex >= course.chapters.length - 1" @click="moveChapter(1)">下一章</button>
      </nav>
    </section>
  </main>
</template>

<style scoped lang="scss">
.learning-state { margin-block: 64px; padding: 50px; border: 1px dashed var(--zx-border); border-radius: var(--zx-radius-md); text-align: center; background: #fff; }
.learning-state h1 { margin: 0; color: var(--zx-navy-900); font-family: var(--zx-font-display); }
.learning-state p { color: var(--zx-ink-600); }
.learning-state a { color: var(--zx-blue-600); font-weight: 700; }
.learning-state--error { border-color: #efcaca; }
.learning-workspace { display: grid; grid-template-columns: 300px minmax(0, 1fr); min-height: calc(100vh - 72px); background: #0d203a; }
.learning-stage { min-width: 0; padding: clamp(24px, 4vw, 54px); background: #edf3fa; }
.learning-stage > header { display: flex; gap: 20px; align-items: end; justify-content: space-between; margin-bottom: 26px; }
.learning-stage > header p { margin: 0 0 6px; color: var(--zx-blue-600); font-size: 12px; font-weight: 800; }
.learning-stage > header h1 { margin: 0; color: var(--zx-navy-900); font-family: var(--zx-font-display); font-size: clamp(26px, 4vw, 40px); }
.learning-stage > header a { color: var(--zx-ink-600); font-size: 13px; }
.learning-stage > nav { display: grid; grid-template-columns: 110px 1fr 110px; gap: 16px; align-items: center; margin-top: 22px; }
.learning-stage > nav span { color: var(--zx-ink-600); font-size: 12px; text-align: center; }
.learning-stage > nav button { min-height: 42px; border: 1px solid var(--zx-border); border-radius: 999px; color: var(--zx-navy-900); background: #fff; font-weight: 700; }
.learning-stage > nav button:disabled { cursor: not-allowed; opacity: .42; }
@media (max-width: 820px) { .learning-workspace { grid-template-columns: 1fr; } }
@media (max-width: 520px) { .learning-stage > header { align-items: flex-start; flex-direction: column; } .learning-stage > nav { grid-template-columns: 1fr 1fr; } .learning-stage > nav span { grid-column: 1 / -1; grid-row: 1; } }
</style>
