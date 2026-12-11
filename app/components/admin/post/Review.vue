<template>
  <div class="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b bg-background px-4 py-3">
    <Button variant="outline" :disabled="approvePending" @click="approve({ id: post.id })">
      <Icon v-if="approvePending" name="lucide:loader-circle" class="mr-2 animate-spin" />
      <Icon name="lucide:check" size="17" />
    </Button>
    <Button variant="outline" :disabled="rejectPending" @click="reject({ id: post.id, rejectMessage: rejectMessage.trim() })">
      <Icon v-if="rejectPending" name="lucide:loader-circle" class="mr-2 animate-spin" />
      <Icon name="lucide:x" size="17" />
    </Button>
    <Input v-model="rejectMessage" placeholder="拒绝理由（≥ 4个字符）" class="max-w-sm" />
  </div>

  <div class="p-6">
    <PostView
      :title="post.title"
      :author-name="post.author?.name ?? ''"
      :time="post.createdAt"
      :category="post.category"
      :books="post.books"
      :tags="post.tags"
      :content="post.content"
    />
  </div>
</template>

<script setup lang="ts">
import type { RouterOutput } from '~~/types';

const props = defineProps<{
  post: RouterOutput['review']['listPosts'][number];
}>();

const { $trpc } = useNuxtApp();
const queryClient = useQueryClient();

const rejectMessage = ref('');

watch(() => props.post, () => {
  rejectMessage.value = '';
});

const { mutate: approve, isPending: approvePending } = useMutation({
  mutationFn: $trpc.review.approvePost.mutate,
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['review.posts'] });
  },
  onError: err => useErrorHandler(err),
});

const { mutate: reject, isPending: rejectPending } = useMutation({
  mutationFn: $trpc.review.rejectPost.mutate,
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['review.posts'] });
  },
  onError: err => useErrorHandler(err),
});
</script>
