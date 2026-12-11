<template>
  <main class="mx-auto flex max-w-screen-lg flex-col gap-6 p-5 lg:p-10">
    <header class="flex flex-wrap items-center gap-3">
      <LogosCombined class="h-7 w-auto shrink-0" />
      <span class="text-sm text-muted-foreground">书评后台</span>
      <div class="ml-auto flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" class="gap-1" @click="navigateTo('/stats')">
          <Icon name="lucide:chart-column" size="16" />
          数据统计
        </Button>
        <HomeAboutUs>
          <Button variant="outline" size="sm" class="gap-1">
            <Icon name="lucide:info" size="16" />
            关于我们
          </Button>
        </HomeAboutUs>
        <DarkModeToggle />
        <Button v-if="isAdmin" variant="outline" size="sm" class="gap-1" @click="navigateTo('/admin')">
          <Icon name="lucide:user-cog" size="16" />
          管理
        </Button>
        <Button variant="outline" size="sm" class="gap-1" @click="logout">
          <Icon name="lucide:log-out" size="16" />
          登出
        </Button>
      </div>
    </header>

    <section class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Card v-for="stat in overview" :key="stat.label">
        <CardHeader class="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle class="text-sm font-medium">
            {{ stat.label }}
          </CardTitle>
          <Icon :name="stat.icon" class="text-muted-foreground" />
        </CardHeader>
        <CardContent class="flex items-end gap-5">
          <div class="flex flex-col">
            <span class="text-2xl font-bold leading-none">{{ stat.posts }}</span>
            <span class="mt-1 text-xs text-muted-foreground">书评</span>
          </div>
          <div class="flex flex-col">
            <span class="text-2xl font-bold leading-none">{{ stat.comments }}</span>
            <span class="mt-1 text-xs text-muted-foreground">评论</span>
          </div>
        </CardContent>
      </Card>
    </section>

    <section class="flex flex-wrap items-center gap-3 rounded-lg border p-4">
      <Button class="gap-1" :disabled="!canSubmit" @click="navigateTo('/submit')">
        <Icon name="lucide:pen-line" size="16" />
        投稿书评
      </Button>
      <TimeAvailability />
      <TimeAvailabilityDialog>
        <Button variant="outline" size="sm">
          查看开放时间
        </Button>
      </TimeAvailabilityDialog>
      <span v-if="banned" class="text-xs text-destructive">{{ bannedMessage }}</span>
      <span v-else-if="forceRejectedCount > 0" class="text-xs text-amber-600 dark:text-amber-400">
        {{ forceRejectWarning }}
      </span>
      <span v-else-if="!canSubmit" class="text-xs text-muted-foreground">当前不在投稿开放时间内。</span>
    </section>

    <section class="flex flex-col gap-3">
      <div class="flex items-center justify-between">
        <h2 class="text-lg font-semibold">
          我的投稿
        </h2>
        <div class="flex items-center gap-2">
          <span class="text-xs text-muted-foreground">共 {{ items.length }} 条</span>
          <Button
            variant="outline"
            size="sm"
            class="gap-1"
            :disabled="isRefreshingMine"
            @click="refreshMine()"
          >
            <Icon
              name="lucide:refresh-cw"
              size="14"
              :class="{ 'animate-spin': isRefreshingMine }"
            />
            刷新
          </Button>
        </div>
      </div>

      <p v-if="!items.length" class="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        还没有投稿，去写第一篇书评吧。
      </p>

      <PostSubmissionCard
        v-for="item in items"
        :key="`${item.type}-${item.id}`"
        :item
        @open="openPost"
      />
    </section>
  </main>
</template>

<script setup lang="ts">
import type { TSubmission } from '~~/types';
import { forceRejectLimit, submissionBannedMessage } from '~~/constants';

useHead({ title: '首页' });

const userStore = useUserStore();
const { $trpc } = useNuxtApp();

// 具有内容管理权限但没有管理权限的用户也需要进入后台
const isAdmin = computed(() => userStore.permissions.includes('admin') || userStore.permissions.includes('content'));

const { data: dashboard, suspense: dashboardSuspense, refetch: refreshMine, isFetching: isRefreshingMine } = useQuery({
  queryFn: () => $trpc.post.dashboard.query(),
  queryKey: ['post.dashboard'],
});

const { data: submission, suspense: canSubmitSuspense } = useQuery({
  queryFn: () => $trpc.post.canSubmit.query(),
  queryKey: ['post.canSubmit'],
  refetchInterval: 10000,
  refetchIntervalInBackground: false,
});

const banned = computed(() => submission.value?.banned ?? false);
const bannedMessage = submissionBannedMessage;
const forceRejectedCount = computed(() => submission.value?.forceRejectedCount ?? 0);
const forceRejectWarning = computed(
  () => `已有 ${forceRejectedCount.value} 篇投稿被强制驳回，累计 ${forceRejectLimit} 篇将被禁止投稿。`,
);
const canSubmit = computed(() => (submission.value?.open ?? false) && !banned.value);

if (!userStore.loggedIn) {
  navigateTo('/login');
} else {
  try {
    await $trpc.user.tokenValidity.query();
    await dashboardSuspense();
    await canSubmitSuspense();
  } catch {
    navigateTo('/login');
  }
}

const overview = computed(() => {
  const global = dashboard.value?.global;
  const mine = dashboard.value?.mine;

  return [
    {
      label: '全站投稿',
      icon: 'lucide:library',
      posts: global?.postCount ?? 0,
      comments: global?.commentCount ?? 0,
    },
    {
      label: '我的投稿',
      icon: 'lucide:user',
      posts: mine?.postCount ?? 0,
      comments: mine?.commentCount ?? 0,
    },
    {
      label: '全站审核队列',
      icon: 'lucide:clipboard-list',
      posts: global?.pendingPostCount ?? 0,
      comments: global?.pendingCommentCount ?? 0,
    },
    {
      label: '我的审核中',
      icon: 'lucide:clock',
      posts: mine?.pendingPostCount ?? 0,
      comments: mine?.pendingCommentCount ?? 0,
    },
  ];
});

const items = computed<TSubmission[]>(() => {
  const posts = (dashboard.value?.posts ?? []).map(post => ({
    type: 'post' as const,
    id: post.id,
    title: post.title,
    state: post.state,
    reason: post.rejectMessage,
    time: post.createdAt.getTime(),
    tags: post.tags,
    commentCount: post.commentCount,
    likeCount: post.likeCount,
  }));

  const comments = (dashboard.value?.comments ?? []).map(comment => ({
    type: 'comment' as const,
    id: comment.id,
    postId: comment.postId,
    postTitle: comment.postTitle,
    content: comment.content,
    state: comment.state,
    reason: comment.rejectMessage,
    time: comment.createdAt.getTime(),
    likeCount: comment.likeCount,
  }));

  return [...posts, ...comments].sort((a, b) => b.time - a.time);
});

function openPost(id: number) {
  navigateTo(`/post/${id}`);
}

function logout() {
  userStore.logout();
  toast.success('登出成功');
  navigateTo('/login');
}
</script>
