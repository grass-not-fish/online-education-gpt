<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'
</script>

<template>
  <div class="auth-layout" data-layout="auth">
    <section class="auth-story">
      <RouterLink class="auth-brand" to="/">
        <span>序</span>
        <strong>知序课堂</strong>
      </RouterLink>

      <div class="auth-story__copy">
        <p>LEARN WITH CLARITY</p>
        <h1>让知识有序，<br />让成长可见。</h1>
        <span>从课程、练习到能力检验，在一条清晰路径上持续前进。</span>
      </div>

      <div class="path-mark" aria-hidden="true">
        <span></span><span></span><span></span><span></span>
      </div>
    </section>

    <main class="auth-main">
      <RouterLink class="back-link" to="/">返回首页</RouterLink>
      <div class="auth-panel">
        <RouterView />
      </div>
      <p class="auth-note">演示环境仅使用本地数据，不会发送网络请求。</p>
    </main>
  </div>
</template>

<style scoped lang="scss">
.auth-layout {
  display: grid;
  grid-template-columns: minmax(380px, 0.9fr) minmax(460px, 1.1fr);
  min-height: 100vh;
  background: #fff;
}

.auth-story {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding: clamp(32px, 5vw, 72px);
  overflow: hidden;
  color: #fff;
  background:
    radial-gradient(circle at 78% 70%, rgba(40, 120, 255, 0.42), transparent 34%),
    linear-gradient(145deg, #071a34, #0d315d);
}

.auth-brand {
  display: flex;
  gap: 12px;
  align-items: center;
  align-self: flex-start;
  font-family: "Noto Serif SC", "Songti SC", serif;
  font-size: 21px;
}

.auth-brand span {
  display: grid;
  width: 42px;
  height: 42px;
  place-items: center;
  border: 1px solid #ffd36c;
  border-radius: 14px 14px 14px 4px;
  color: #ffd36c;
}

.auth-story__copy {
  position: relative;
  z-index: 1;
  margin: auto 0;
}

.auth-story__copy p {
  color: #ffd36c;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.24em;
}

.auth-story__copy h1 {
  margin: 18px 0 24px;
  font-family: "Noto Serif SC", "Songti SC", serif;
  font-size: clamp(42px, 5vw, 68px);
  font-weight: 600;
  line-height: 1.25;
}

.auth-story__copy > span {
  display: block;
  max-width: 460px;
  color: #b9c9dd;
  line-height: 1.8;
}

.path-mark {
  position: absolute;
  right: -100px;
  bottom: -100px;
  width: 360px;
  height: 360px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 50%;
}

.path-mark span {
  position: absolute;
  width: 12px;
  height: 12px;
  border: 3px solid #0d315d;
  border-radius: 50%;
  background: #ffd36c;
  box-shadow: 0 0 0 1px rgba(255, 211, 108, 0.4);
}

.path-mark span:nth-child(1) {
  top: 23px;
  left: 95px;
}

.path-mark span:nth-child(2) {
  top: 90px;
  left: 20px;
}

.path-mark span:nth-child(3) {
  top: 205px;
  left: 2px;
}

.path-mark span:nth-child(4) {
  top: 305px;
  left: 67px;
}

.auth-main {
  display: grid;
  align-content: center;
  min-height: 100vh;
  padding: 72px clamp(36px, 8vw, 120px);
  background: #f8fafc;
}

.back-link {
  justify-self: end;
  margin-bottom: 28px;
  color: #64748b;
  font-size: 13px;
}

.auth-panel {
  width: min(100%, 560px);
  margin: 0 auto;
}

.auth-note {
  margin: 28px 0 0;
  color: #96a0af;
  font-size: 12px;
  text-align: center;
}

@media (max-width: 860px) {
  .auth-layout {
    grid-template-columns: 1fr;
  }

  .auth-story {
    min-height: 300px;
  }

  .auth-story__copy {
    margin-top: 72px;
  }

  .auth-story__copy h1 {
    font-size: 42px;
  }

  .auth-main {
    min-height: auto;
    padding: 40px 24px 72px;
  }
}
</style>
