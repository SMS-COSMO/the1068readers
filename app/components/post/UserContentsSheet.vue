<template>
  <Sheet>
    <SheetTrigger as-child>
      <Button variant="outline" size="xs" class="font-mono">
        {{ posts.length }} / {{ comments.length }}
      </Button>
    </SheetTrigger>
    <SheetContent class="overflow-y-auto">
      <SheetHeader>
        <SheetTitle>投稿记录</SheetTitle>
        <SheetDescription>
          书评 {{ posts.length }} 篇，评论 {{ comments.length }} 条
        </SheetDescription>
      </SheetHeader>

      <div class="mt-4 flex flex-col gap-5">
        <section class="flex flex-col gap-2">
          <h3 class="text-sm font-semibold">
            书评
          </h3>
          <p v-if="!posts.length" class="text-xs text-muted-foreground">
            暂无书评。
          </p>
          <div v-for="post in posts" :key="post.id" class="rounded-lg border p-3">
            <div class="flex items-start justify-between gap-2">
              <span class="text-sm font-medium">{{ post.title }}</span>
              <PostState :state="post.state" />
            </div>
            <div class="mt-1 text-xs text-muted-foreground">
              {{ post.category }} · {{ new Date(post.createdAt).toLocaleString('zh-CN') }}
            </div>
          </div>
        </section>

        <section class="flex flex-col gap-2">
          <h3 class="text-sm font-semibold">
            评论
          </h3>
          <p v-if="!comments.length" class="text-xs text-muted-foreground">
            暂无评论。
          </p>
          <div v-for="comment in comments" :key="comment.id" class="rounded-lg border p-3">
            <div class="flex items-start justify-between gap-2">
              <span class="line-clamp-2 text-sm">{{ comment.content }}</span>
              <PostState :state="comment.state" />
            </div>
            <div class="mt-1 text-xs text-muted-foreground">
              {{ new Date(comment.createdAt).toLocaleString('zh-CN') }}
            </div>
          </div>
        </section>
      </div>
    </SheetContent>
  </Sheet>
</template>

<script setup lang="ts">
import type { RouterOutput } from '~~/types';

defineProps<{
  posts: RouterOutput['user']['list'][number]['posts'];
  comments: RouterOutput['user']['list'][number]['comments'];
}>();
</script>
