<template>
  <div class="container max-w-screen-lg select-none divide-y px-0 md:border-x">
    <div class="flex items-center gap-2 pl-5 font-bold">
      <Button size="icon" variant="outline" @click="navigateTo('/')">
        <Icon name="lucide:chevron-left" />
      </Button>
      <span class="md:text-xl">数据统计</span>
      <div class="ml-auto flex">
        <div class="flex flex-1 flex-col justify-center gap-1 border-l px-6 py-4 text-left sm:px-8 sm:py-6">
          <span class="text-xs text-muted-foreground">累计书评</span>
          <span class="text-lg font-bold leading-none sm:text-3xl">{{ overview?.postCount ?? 0 }}</span>
        </div>
        <div class="flex flex-1 flex-col justify-center gap-1 border-l px-6 py-4 text-left sm:px-8 sm:py-6">
          <span class="text-xs text-muted-foreground">累计评论</span>
          <span class="text-lg font-bold leading-none sm:text-3xl">{{ overview?.commentCount ?? 0 }}</span>
        </div>
        <div class="flex flex-1 flex-col justify-center gap-1 border-l px-6 py-4 text-left sm:px-8 sm:py-6">
          <span class="text-xs text-muted-foreground">用户数目</span>
          <span class="text-lg font-bold leading-none sm:text-3xl">{{ overview?.userCount ?? 0 }}</span>
        </div>
      </div>
    </div>

    <div>
      <CardHeader>
        <CardTitle>获赞最多的用户</CardTitle>
        <CardDescription>只统计审核通过内容收到的赞。</CardDescription>
      </CardHeader>
      <CardContent class="flex flex-col gap-3 pb-8">
        <p v-if="!ranking?.length" class="py-10 text-center text-sm text-muted-foreground">
          暂无数据。
        </p>

        <div v-for="user in ranking" :key="user.uid" class="flex items-center gap-3">
          <span class="w-6 text-right font-mono text-sm text-muted-foreground">{{ user.rank }}</span>
          <span class="w-32 truncate text-sm">{{ user.name }}</span>
          <div class="h-2 flex-1 overflow-hidden rounded bg-muted">
            <div
              class="h-full rounded bg-primary"
              :style="{ width: `${(user.likeCount / maxLike) * 100}%` }"
            />
          </div>
          <span class="w-12 text-right font-mono text-sm">{{ user.likeCount }}</span>
        </div>
      </CardContent>
    </div>
  </div>
</template>

<script setup lang="ts">
useHead({ title: '数据统计' });

const { $trpc } = useNuxtApp();

const { data: overview, suspense: overviewSuspense } = useQuery({
  queryFn: () => $trpc.stats.overview.query(),
  queryKey: ['stats.overview'],
});

const { data: ranking, suspense: rankingSuspense } = useQuery({
  queryFn: () => $trpc.stats.ranking.query(),
  queryKey: ['stats.ranking'],
});

await overviewSuspense();
await rankingSuspense();

const maxLike = computed(() => Math.max(1, ...(ranking.value ?? []).map(user => user.likeCount)));
</script>
