<template>
  <div class="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b bg-background px-4 py-3">
    <Button variant="outline" :disabled="approvePending" @click="approve({ id: comment.id })">
      <Icon v-if="approvePending" name="lucide:loader-circle" class="mr-2 animate-spin" />
      <Icon name="lucide:check" size="17" />
    </Button>
    <Button variant="outline" :disabled="rejectPending" @click="reject({ id: comment.id, rejectMessage: rejectMessage.trim() })">
      <Icon v-if="rejectPending" name="lucide:loader-circle" class="mr-2 animate-spin" />
      <Icon name="lucide:x" size="17" />
    </Button>
    <Input v-model="rejectMessage" placeholder="拒绝理由（≥ 4个字符）" class="max-w-sm" />
  </div>

  <div class="flex flex-col gap-6 p-6">
    <section class="flex flex-col gap-2">
      <div class="text-xs text-muted-foreground">
        {{ comment.author?.name ?? '' }} · {{ new Date(comment.createdAt).toLocaleString('zh-CN') }}
      </div>
      <p class="whitespace-pre-wrap text-sm">
        {{ comment.content }}
      </p>
    </section>

    <Separator />

    <section class="flex flex-col gap-3">
      <h3 class="text-sm font-semibold text-muted-foreground">
        所属书评
      </h3>
      <PostView
        :title="comment.post.title"
        :author-name="comment.post.author?.name ?? ''"
        :time="comment.post.createdAt"
        :category="comment.post.category"
        :books="comment.post.books"
        :tags="comment.post.tags"
        :content="comment.post.content"
      />
    </section>
  </div>
</template>

<script setup lang="ts">
import type { RouterOutput } from '~~/types';

const props = defineProps<{
  comment: RouterOutput['review']['listComments'][number];
}>();

const { $trpc } = useNuxtApp();
const queryClient = useQueryClient();

const rejectMessage = ref('');

watch(() => props.comment, () => {
  rejectMessage.value = '';
});

const { mutate: approve, isPending: approvePending } = useMutation({
  mutationFn: $trpc.review.approveComment.mutate,
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['review.comments'] });
  },
  onError: err => useErrorHandler(err),
});

const { mutate: reject, isPending: rejectPending } = useMutation({
  mutationFn: $trpc.review.rejectComment.mutate,
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['review.comments'] });
  },
  onError: err => useErrorHandler(err),
});
</script>
