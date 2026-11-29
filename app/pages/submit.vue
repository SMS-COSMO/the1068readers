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

    <p v-if="!canSubmit" class="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
      当前不在投稿开放时间内，暂不接收投稿。
    </p>

    <Card>
      <CardHeader>
        <CardTitle>书评信息</CardTitle>
        <CardDescription>标题、分类、关联书籍与正文都会展示给审核员。</CardDescription>
      </CardHeader>
      <CardContent>
        <PostEditor :submitting="isPending" submit-label="提交审核" @submit="submit" />
      </CardContent>
    </Card>
  </main>
</template>

<script setup lang="ts">
import type { TPostForm } from '~~/constants/validation';

const { $trpc } = useNuxtApp();
const queryClient = useQueryClient();

const { data: canSubmit, suspense } = useQuery({
  queryFn: () => $trpc.post.canSubmit.query(),
  queryKey: ['post.canSubmit'],
});
await suspense();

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
