<template>
  <div class="p-8">
    <div class="grid gap-4 md:gap-8 lg:grid-cols-4">
      <Card v-for="stat in stats" :key="stat.label">
        <CardHeader class="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle class="text-sm font-medium">
            {{ stat.label }}
          </CardTitle>
          <Icon :name="stat.icon" class="text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div class="text-2xl font-bold">
            {{ stat.value }}
          </div>
        </CardContent>
      </Card>
    </div>

    <div class="mt-4 flex flex-wrap items-center gap-2 rounded-lg border px-4 py-2">
      <TimeAvailability />
      <Button variant="outline" size="sm" class="ml-auto" @click="navigateTo('/admin/time')">
        <Icon name="lucide:clock" class="mr-1" size="16" />
        设置开放时间
      </Button>
    </div>

    <Card class="mt-8 h-max">
      <CardHeader>
        <CardTitle>每日投稿</CardTitle>
        <CardDescription>按书评与评论分别统计。</CardDescription>
      </CardHeader>
      <CardContent>
        <BarChart
          v-if="chartData.length"
          index="date"
          :data="chartData"
          :categories="['书评', '评论']"
          :rounded-corners="4"
        />
        <p v-else class="py-10 text-center text-sm text-muted-foreground">
          暂无投稿数据。
        </p>
      </CardContent>
    </Card>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  layout: 'admin',
});

useHead({ title: '数据看板' });

const userStore = useUserStore();

if (!userStore.permissions.includes('admin'))
  navigateTo('/');

const { $trpc } = useNuxtApp();

const { data, suspense } = useQuery({
  queryFn: () => $trpc.stats.dashboard.query(),
  queryKey: ['stats.dashboard'],
});
await suspense();

const stats = computed(() => [
  { label: '书评数', icon: 'lucide:book-open', value: data.value?.postCount ?? 0 },
  { label: '评论数', icon: 'lucide:message-square', value: data.value?.commentCount ?? 0 },
  { label: '用户数', icon: 'lucide:users', value: data.value?.userCount ?? 0 },
  { label: '审核队列', icon: 'lucide:clipboard-list', value: data.value?.pendingCount ?? 0 },
]);

const chartData = computed(() => (data.value?.chart ?? []).map(row => ({
  date: row.date,
  书评: row.post,
  评论: row.comment,
})));
</script>
