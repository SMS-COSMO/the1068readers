<template>
  <ResizablePanelGroup id="review-comment-resizable" direction="horizontal" @layout="layout = $event">
    <ResizablePanel id="review-comment-resizable-panel-1" :default-size="layout[0]">
      <ScrollArea class="h-[calc(100svh-4rem)]">
        <div class="sticky top-0 z-20 flex h-16 items-center border-b bg-background px-4">
          <Icon name="lucide:message-square" size="17" class="mr-2" />
          <span class="text-sm font-semibold">待审核评论</span>
          <Badge variant="secondary" class="ml-auto">
            {{ commentList?.length ?? 0 }}
          </Badge>
          <Button
            variant="ghost"
            size="icon"
            class="ml-1 size-7"
            :disabled="isFetching"
            aria-label="刷新待审核评论"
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
          <li v-for="comment in commentList" :key="comment.id">
            <button
              class="w-full cursor-pointer rounded-lg border p-4 text-left shadow-sm transition-colors hover:bg-muted"
              :class="{ 'bg-muted': selectedComment?.id === comment.id }"
              @click="selectedComment = comment"
            >
              <div class="line-clamp-2 text-sm">
                {{ comment.content }}
              </div>
              <div class="mt-1 flex flex-col gap-1 text-xs text-muted-foreground">
                <span class="truncate">《{{ comment.post.title }}》</span>
                <div class="flex flex-wrap items-center gap-2">
                  <span>{{ comment.author?.name }}</span>
                  <span>{{ new Date(comment.createdAt).toLocaleString('zh-CN') }}</span>
                </div>
              </div>
            </button>
          </li>
        </TransitionGroup>

        <div v-if="!commentList?.length" class="flex h-40 items-center justify-center text-sm text-muted-foreground">
          暂无待审核评论。
        </div>
      </ScrollArea>
    </ResizablePanel>

    <ResizableHandle with-handle />

    <ResizablePanel id="review-comment-resizable-panel-2" :default-size="layout[1]">
      <ScrollArea class="h-[calc(100svh-4rem)]">
        <AdminPostCommentReview v-if="selectedComment" :comment="selectedComment" />
        <div v-else class="flex h-[calc(100svh-8rem)] items-center justify-center text-sm text-muted-foreground">
          选择左侧的评论查看内容。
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

useHead({ title: '评论审核' });

const { $trpc } = useNuxtApp();
const layout = useCookie<number[]>('review-comment-resizable:layout', {
  default: () => [35, 65],
});

const { data: commentList, suspense, refetch, isFetching } = useQuery({
  queryFn: () => $trpc.review.listComments.query(),
  queryKey: ['review.comments'],
  refetchOnWindowFocus: false,
});
await suspense();

const selectedComment = ref<RouterOutput['review']['listComments'][number] | undefined>(commentList.value?.[0]);
watch(commentList, () => {
  selectedComment.value = commentList.value?.[0];
});
</script>
