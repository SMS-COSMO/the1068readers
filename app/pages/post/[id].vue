<template>
  <main class="mx-auto flex max-w-screen-md flex-col gap-6 p-5 lg:p-10">
    <header class="flex items-start gap-3">
      <Button variant="outline" size="icon" @click="navigateTo('/')">
        <Icon name="lucide:chevron-left" />
      </Button>
      <div class="min-w-0 flex-1">
        <h1 class="truncate text-xl font-bold">
          {{ detail?.post.title }}
        </h1>
        <div class="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <PostState :state="detail?.post.state" :reason="detail?.post.rejectMessage" />
          <span v-if="detail">{{ new Date(detail.post.createdAt).toLocaleString('zh-CN') }}</span>
          <span class="flex items-center gap-1"><Icon name="lucide:eye" size="13" />{{ detail?.post.viewCount ?? 0 }}</span>
          <span class="flex items-center gap-1"><Icon name="lucide:message-circle" size="13" />{{ detail?.post.commentCount ?? 0 }}</span>
          <span class="flex items-center gap-1"><Icon name="lucide:thumbs-up" size="13" />{{ detail?.post.likeCount ?? 0 }}</span>
        </div>
      </div>
    </header>

    <div v-if="detail?.post.tags.length" class="flex flex-wrap items-center gap-1.5">
      <Badge v-for="tag in detail.post.tags" :key="tag" variant="outline" class="font-normal">
        #{{ tag }}
      </Badge>
    </div>

    <Card v-if="detail?.post.state === 'force_rejected'">
      <CardHeader>
        <CardTitle>该投稿已被强制驳回</CardTitle>
        <CardDescription>强制驳回的投稿不能修改，也不能重新提交审核。</CardDescription>
      </CardHeader>
      <CardContent v-if="detail.post.rejectMessage" class="text-sm text-foreground">
        {{ detail.post.rejectMessage }}
      </CardContent>
    </Card>

    <Card v-else>
      <CardHeader>
        <CardTitle>修改书评</CardTitle>
        <CardDescription>修改后需要重新进入审核队列。</CardDescription>
      </CardHeader>
      <CardContent>
        <PostEditor
          v-if="initialValue"
          :initial-value="initialValue"
          :submitting="isPending"
          submit-label="保存并重新提交审核"
          @submit="submit"
        />
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle>收到的评论</CardTitle>
        <CardDescription>共 {{ detail?.comments.length ?? 0 }} 条，按发布时间排列。</CardDescription>
      </CardHeader>
      <CardContent class="flex flex-col gap-3">
        <p v-if="!detail?.comments.length" class="text-sm text-muted-foreground">
          还没有评论。
        </p>

        <div v-for="comment in detail?.comments" :key="comment.id" class="rounded-lg border p-3">
          <div class="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{{ comment.authorName }}</span>
            <span>{{ new Date(comment.time).toLocaleString('zh-CN') }}</span>
          </div>
          <p class="mt-2 whitespace-pre-wrap text-sm">
            {{ comment.content }}
          </p>
          <div class="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
            <Icon name="lucide:thumbs-up" size="13" />
            {{ comment.likeCount }}
          </div>
        </div>
      </CardContent>
    </Card>
  </main>
</template>

<script setup lang="ts">
import type { TPostForm } from '~~/constants/validation';

useHead({ title: '书评管理' });

const route = useRoute();
const postId = Number(route.params.id);

const { $trpc } = useNuxtApp();
const queryClient = useQueryClient();

const { data: detail, suspense } = useQuery({
  queryFn: () => $trpc.post.detail.query(postId),
  queryKey: ['post.detail', postId],
});

if (!Number.isInteger(postId) || postId <= 0) {
  navigateTo('/');
} else {
  try {
    await suspense();
  } catch {
    toast.error('书评不存在');
    navigateTo('/');
  }
}

const initialValue = computed<TPostForm | undefined>(() => {
  const post = detail.value?.post;
  if (!post)
    return undefined;

  return {
    title: post.title,
    category: post.category as TPostForm['category'],
    book: post.book.map(book => ({
      name: book.name,
      author: book.author,
      publisher: book.publisher,
      isbn: book.isbn,
    })),
    tags: post.tags,
    content: post.content,
  };
});

const { mutate: update, isPending } = useMutation({
  mutationFn: $trpc.post.update.mutate,
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['post.dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['post.detail', postId] });
    toast.success('已保存，书评重新进入审核队列');
    navigateTo('/');
  },
  onError: err => useErrorHandler(err),
});

function submit(value: TPostForm) {
  update({ id: postId, ...value });
}
</script>
