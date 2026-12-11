<template>
  <Card
    :class="item.type === 'post' ? 'cursor-pointer transition-colors hover:bg-muted/50' : ''"
    @click="onClick"
  >
    <CardHeader>
      <div class="flex items-start gap-3">
        <div class="min-w-0 flex-1">
          <CardTitle class="truncate text-base">
            {{ item.type === 'post' ? item.title : `评论 · ${item.postTitle}` }}
          </CardTitle>
          <CardDescription v-if="item.type === 'comment'" class="mt-1 line-clamp-2">
            {{ item.content }}
          </CardDescription>
          <div v-if="item.type === 'post' && item.tags.length" class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span v-for="tag in item.tags.slice(0, 5)" :key="tag" class="text-xs text-muted-foreground">
              #{{ tag }}
            </span>
            <span v-if="item.tags.length > 5" class="text-xs text-muted-foreground">
              +{{ item.tags.length - 5 }}
            </span>
          </div>
        </div>
        <PostState :state="item.state" :reason="item.reason" />
      </div>
    </CardHeader>
    <CardContent class="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
      <span>{{ new Date(item.time).toLocaleString('zh-CN') }}</span>
      <span v-if="item.type === 'post'" class="flex items-center gap-1">
        <Icon name="lucide:message-circle" size="14" />
        {{ item.commentCount }}
      </span>
      <span class="flex items-center gap-1">
        <Icon name="lucide:thumbs-up" size="14" />
        {{ item.likeCount }}
      </span>
      <span v-if="item.type === 'post'" class="ml-auto flex items-center gap-1">
        管理
        <Icon name="lucide:chevron-right" size="14" />
      </span>
    </CardContent>
  </Card>
</template>

<script setup lang="ts">
import type { TSubmission } from '~~/types';

const { item } = defineProps<{
  item: TSubmission;
}>();

const emit = defineEmits<{ (e: 'open', id: number): void }>();

function onClick() {
  if (item.type === 'post')
    emit('open', item.id);
}
</script>
