<template>
  <article class="flex flex-col gap-5">
    <header class="flex flex-col gap-1">
      <h1 class="text-xl font-bold leading-snug">
        {{ title }}
      </h1>
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span>{{ authorName }}</span>
        <span>{{ new Date(time).toLocaleString('zh-CN') }}</span>
        <Badge variant="secondary">
          {{ category }}
        </Badge>
      </div>
    </header>

    <div v-if="tags?.length" class="flex flex-wrap items-center gap-1.5">
      <Badge v-for="tag in tags" :key="tag" variant="outline" class="font-normal">
        #{{ tag }}
      </Badge>
    </div>

    <div class="flex flex-col gap-2">
      <div v-for="(book, index) in books" :key="index" class="rounded-lg border p-3">
        <div class="text-sm font-medium">
          《{{ book.name }}》
        </div>
        <div class="mt-1 text-xs text-muted-foreground">
          {{ book.author }} · {{ book.publisher }}
          <span v-if="book.isbn"> · ISBN {{ book.isbn }}</span>
        </div>
      </div>
    </div>

    <div class="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
      {{ content }}
    </div>
  </article>
</template>

<script setup lang="ts">
defineProps<{
  title: string;
  authorName: string;
  time: Date | number;
  category: string;
  books: { name: string; author: string; publisher: string; isbn?: string | null }[];
  tags?: string[];
  content: string;
}>();
</script>
