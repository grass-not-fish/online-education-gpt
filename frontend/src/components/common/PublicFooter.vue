<template>
  <footer class="public-footer">
    <div class="public-footer__inner">
      <div>
        <strong>知序课堂</strong>
        <p>按清晰的顺序学习，把每一步积累成真正的能力。</p>
      </div>
      <div class="public-footer__meta">
        <RouterLink to="/courses">全部课程</RouterLink>
        <RouterLink to="/community">学习社区</RouterLink>
      </div>
    </div>
  </footer>
</template>

<style scoped lang="scss">
.public-footer {
  color: #9bb0ca;
  background: var(--zx-navy-950);
}

.public-footer__inner {
  display: flex;
  gap: 32px;
  align-items: flex-end;
  justify-content: space-between;
  width: min(var(--zx-content-width), calc(100% - 40px));
  margin: 0 auto;
  padding: 42px 0;
}

.public-footer strong {
  color: #fff;
  font-family: var(--zx-font-display);
  font-size: 21px;
  letter-spacing: 0.08em;
}

.public-footer p {
  margin: 10px 0 0;
  font-size: 13px;
}

.public-footer__meta {
  display: flex;
  gap: 20px;
  align-items: center;
  font-size: 12px;
}

.public-footer__meta a {
  color: #d9e4f2;
}

@media (max-width: 700px) {
  .public-footer__inner,
  .public-footer__meta {
    align-items: flex-start;
    flex-direction: column;
  }

  .public-footer__inner {
    width: calc(100% - 28px);
  }

  .public-footer__meta {
    gap: 10px;
  }
}
</style>
