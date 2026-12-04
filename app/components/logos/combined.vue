<template>
  <img
    v-bind="$attrs"
    class="hidden dark:block"
    src="/brands/logo-combined-dark.svg"
    alt="the1068readers × 读书月"
    draggable="false"
  >
  <img
    v-bind="$attrs"
    class="dark:hidden"
    src="/brands/logo-combined-light.svg"
    alt="the1068readers × 读书月"
    draggable="false"
  >
</template>

<script setup lang="ts">
// 两套图片同为根节点，需手动把 class 等 attrs 转发给两者（否则父组件的尺寸/点击会丢失）
defineOptions({ inheritAttrs: false });
</script>
