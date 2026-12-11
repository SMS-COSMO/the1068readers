<template>
  <NuxtLoadingIndicator :color="false" class="z-100 bg-primary/80" />
  <Toaster position="top-center" />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>

<script setup lang="ts">
import { siteName } from '~~/constants';
import '@ztl-uwu/v-calendar/style.css';

// 标题统一为「页面名 - 站点名」，页面只负责给页面名
useHead({
  titleTemplate: (title?: string) => (title ? `${title} - ${siteName}` : siteName),
});

useSeoMeta({
  description: 'the1068readers 书评系统 Made by COSMO.',
  ogTitle: 'the1068readers 书评系统',
  ogDescription: 'the1068readers 书评系统 Made by COSMO.',
  ogImage: '/og-image.png',
});
</script>

<style>
/* List animation */
.list-move,
.list-enter-active,
.list-leave-active {
  transition: all 0.3s ease;
  width: 100%;
}

.list-enter-from,
.list-leave-to {
  opacity: 0;
  transform: translateX(30px);
}
</style>
