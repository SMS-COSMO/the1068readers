<template>
  <main class="mx-auto flex max-w-screen-md flex-col gap-6 p-5 lg:p-10">
    <header class="flex items-center gap-3">
      <Button variant="outline" size="icon" @click="navigateTo('/')">
        <Icon name="lucide:chevron-left" />
      </Button>
      <div class="min-w-0">
        <h1 class="text-xl font-bold">
          投稿书评
        </h1>
        <p class="text-xs text-muted-foreground">
          所有投稿都需要经过管理员审核后才会公开。
        </p>
      </div>
    </header>

    <div class="flex flex-wrap items-center gap-3 rounded-lg border p-4">
      <TimeAvailability />
      <TimeAvailabilityDialog>
        <Button variant="outline" size="sm">
          查看开放时间
        </Button>
      </TimeAvailabilityDialog>
    </div>

    <p v-if="banned" class="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
      {{ bannedMessage }}（当前被强制驳回 {{ forceRejectedCount }} 篇）
    </p>
    <p
      v-else-if="forceRejectedCount > 0"
      class="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-200"
    >
      {{ forceRejectWarning }}
    </p>
    <p v-else-if="!canSubmit" class="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
      当前不在投稿开放时间内，暂不接收投稿。
    </p>

    <Card v-if="!banned">
      <CardHeader>
        <CardTitle>书评信息</CardTitle>
        <CardDescription>标题、分类、关联书籍、标签与正文都会展示给审核员。</CardDescription>
      </CardHeader>
      <CardContent>
        <PostEditor :submitting="isPending" submit-label="提交审核" @submit="submit" />
      </CardContent>
    </Card>
  </main>
</template>

<script setup lang="ts">
import type { TPostForm } from '~~/constants/validation';
import { forceRejectLimit, submissionBannedMessage } from '~~/constants';

useHead({ title: '投稿书评' });

const { $trpc } = useNuxtApp();
const queryClient = useQueryClient();

const { data: submission, suspense } = useQuery({
  queryFn: () => $trpc.post.canSubmit.query(),
  queryKey: ['post.canSubmit'],
});
await suspense();

const banned = computed(() => submission.value?.banned ?? false);
const bannedMessage = submissionBannedMessage;
const forceRejectedCount = computed(() => submission.value?.forceRejectedCount ?? 0);
const forceRejectWarning = computed(
  () => `已有 ${forceRejectedCount.value} 篇投稿被强制驳回，累计 ${forceRejectLimit} 篇将被禁止投稿。`,
);
const canSubmit = computed(() => (submission.value?.open ?? false) && !banned.value);

const { mutate: create, isPending } = useMutation({
  mutationFn: $trpc.post.create.mutate,
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['post.dashboard'] });
    toast.success('投稿成功，等待审核');
    navigateTo('/');
  },
  onError: err => useErrorHandler(err),
});

function submit(value: TPostForm) {
  create(value);
}
</script>
