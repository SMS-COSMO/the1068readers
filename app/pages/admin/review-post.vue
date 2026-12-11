<template>
  <ResizablePanelGroup id="review-post-resizable" direction="horizontal" @layout="layout = $event">
    <ResizablePanel id="review-post-resizable-panel-1" :default-size="layout[0]">
      <ScrollArea class="h-[calc(100svh-4rem)]">
        <div class="sticky top-0 z-20 flex h-16 items-center border-b bg-background px-4">
          <Icon name="lucide:book-open" size="17" class="mr-2" />
          <span class="text-sm font-semibold">待审核书评</span>
          <Badge variant="secondary" class="ml-auto">
            {{ postList?.length ?? 0 }}
          </Badge>
          <Button
            variant="ghost"
            size="icon"
            class="ml-1 size-7"
            :disabled="isFetching"
            aria-label="刷新待审核书评"
            @click="refetch()"
          >
            <Icon
              name="lucide:refresh-cw"
              size="15"
              :class="{ 'animate-spin': isFetching }"
            />
          </Button>
        </div>

        <TransitionGroup name="list" tag="ul" class="flex flex-col gap-3 p-4">
          <li v-for="post in postList" :key="post.id">
            <button
              class="w-full cursor-pointer rounded-lg border p-4 text-left shadow-sm transition-colors hover:bg-muted"
              :class="{ 'bg-muted': selectedPost?.id === post.id }"
              @click="selectedPost = post"
            >
              <div class="truncate text-sm font-semibold">
                {{ post.title }}
              </div>
              <div class="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>{{ post.author?.name }}</span>
                <span>{{ new Date(post.createdAt).toLocaleString('zh-CN') }}</span>
              </div>
            </button>
          </li>
        </TransitionGroup>

        <div v-if="!postList?.length" class="flex h-40 items-center justify-center text-sm text-muted-foreground">
          暂无待审核书评。
        </div>
      </ScrollArea>
    </ResizablePanel>

    <ResizableHandle with-handle />

    <ResizablePanel id="review-post-resizable-panel-2" :default-size="layout[1]">
      <ScrollArea class="h-[calc(100svh-4rem)]">
        <AdminPostReview v-if="selectedPost" :post="selectedPost" />
        <div v-else class="flex h-[calc(100svh-8rem)] items-center justify-center text-sm text-muted-foreground">
          选择左侧的书评查看内容。
        </div>
      </ScrollArea>
    </ResizablePanel>
  </ResizablePanelGroup>
</template>

<script setup lang="ts">
import type { RouterOutput } from '~~/types';

definePageMeta({
  layout: 'admin',
});

useHead({ title: '书评审核' });

const { $trpc } = useNuxtApp();
const layout = useCookie<number[]>('review-post-resizable:layout', {
  default: () => [35, 65],
});

const { data: postList, suspense, refetch, isFetching } = useQuery({
  queryFn: () => $trpc.review.listPosts.query(),
  queryKey: ['review.posts'],
  refetchOnWindowFocus: false,
});
await suspense();

const selectedPost = ref<RouterOutput['review']['listPosts'][number] | undefined>(postList.value?.[0]);
watch(postList, () => {
  selectedPost.value = postList.value?.[0];
});
</script>
