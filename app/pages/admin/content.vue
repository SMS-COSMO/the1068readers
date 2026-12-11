<template>
  <div class="flex h-[calc(100svh-4rem)] flex-col gap-4 p-4">
    <div class="flex flex-wrap items-center gap-2">
      <Tabs v-model="mode">
        <TabsList>
          <TabsTrigger value="post">
            书评
          </TabsTrigger>
          <TabsTrigger value="comment">
            评论
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div class="ml-auto flex flex-wrap items-center gap-2">
        <Select v-model="stateFilter">
          <SelectTrigger class="w-36">
            <SelectValue placeholder="审核状态" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">
              全部状态
            </SelectItem>
            <SelectItem value="pending">
              审核中
            </SelectItem>
            <SelectItem value="approved">
              审核通过
            </SelectItem>
            <SelectItem value="rejected">
              审核未通过
            </SelectItem>
            <SelectItem value="force_rejected">
              强制驳回
            </SelectItem>
          </SelectContent>
        </Select>

        <Select v-model="reviewerFilter">
          <SelectTrigger class="w-40">
            <SelectValue placeholder="审核人" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">
              全部审核人
            </SelectItem>
            <SelectItem value="none">
              未审核
            </SelectItem>
            <SelectItem v-for="reviewer in reviewers" :key="reviewer.id" :value="reviewer.id">
              {{ reviewer.name ?? reviewer.id }}
            </SelectItem>
          </SelectContent>
        </Select>

        <Input v-model="authorFilter" class="w-48" placeholder="发布人学号或姓名" />

        <Button
          variant="outline"
          size="icon"
          :disabled="isFetching"
          aria-label="刷新内容列表"
          @click="refetch()"
        >
          <Icon name="lucide:refresh-cw" size="15" :class="{ 'animate-spin': isFetching }" />
        </Button>
      </div>
    </div>

    <div class="min-h-0 flex-1 overflow-auto rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead class="w-20">
              编号
            </TableHead>
            <TableHead>{{ mode === 'post' ? '标题' : '评论内容' }}</TableHead>
            <TableHead class="w-40">
              发布人
            </TableHead>
            <TableHead class="w-40">
              审核人
            </TableHead>
            <TableHead class="w-48">
              审核状态
            </TableHead>
            <TableHead class="w-56">
              驳回原因
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <template v-if="items.length">
            <TableRow
              v-for="item in items"
              :key="`${item.type}-${item.id}`"
              class="cursor-pointer"
              @click="openDetail(item)"
            >
              <TableCell class="font-mono text-xs">
                {{ item.id }}
              </TableCell>
              <TableCell>
                <div class="max-w-md truncate text-sm">
                  {{ item.type === 'post' ? item.title : item.content }}
                </div>
              </TableCell>
              <TableCell>
                <div class="max-w-40 truncate text-sm">
                  {{ item.author?.name || item.author?.id || '—' }}
                </div>
              </TableCell>
              <TableCell class="text-sm">
                <span v-if="item.reviewer">{{ item.reviewer.name ?? item.reviewer.id }}</span>
                <span v-else class="text-muted-foreground">未审核</span>
              </TableCell>
              <TableCell>
                <PostState :state="item.state" hide-reason />
              </TableCell>
              <TableCell>
                <div class="max-w-56 truncate text-sm text-muted-foreground">
                  {{ item.rejectMessage || '—' }}
                </div>
              </TableCell>
            </TableRow>
          </template>

          <TableRow v-else>
            <TableCell :colspan="6" class="h-24 text-center text-sm text-muted-foreground">
              {{ isFetching ? '加载中……' : '没有符合条件的内容。' }}
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" :disabled="page <= 1" @click="page--">
        上一页
      </Button>
      <Button variant="outline" size="sm" :disabled="page >= totalPages" @click="page++">
        下一页
      </Button>
      <span class="text-xs text-muted-foreground">
        第 {{ page }} / {{ totalPages }} 页，共 {{ total }} 条
      </span>
    </div>

    <AdminContentDetail
      v-if="selected"
      v-model:open="detailOpen"
      :item="selected"
      @updated="onUpdated"
    />
  </div>
</template>

<script setup lang="ts">
import type { RouterOutput, TPostState } from '~~/types';

definePageMeta({
  layout: 'admin',
});

useHead({ title: '内容管理' });

const PAGE_SIZE = 20;

const { $trpc } = useNuxtApp();
const queryClient = useQueryClient();

const mode = ref('post');
const stateFilter = ref('all');
const reviewerFilter = ref('all');
const authorFilter = ref('');
const authorKeyword = useDebounce(authorFilter, 300);
const page = ref(1);

// 切换类型、状态、审核人或发布人时回到第一页
watch([mode, stateFilter, reviewerFilter, authorKeyword], () => {
  page.value = 1;
});

watch(mode, () => {
  reviewerFilter.value = 'all';
});

const queryKey = computed(() => [
  'content.list',
  mode.value,
  stateFilter.value,
  reviewerFilter.value,
  authorKeyword.value,
  page.value,
]);

const { data, isFetching, refetch } = useQuery({
  queryKey,
  queryFn: () => $trpc.content.list.query({
    type: mode.value as 'post' | 'comment',
    page: page.value,
    pageSize: PAGE_SIZE,
    state: stateFilter.value as 'all' | TPostState,
    reviewer: reviewerFilter.value,
    author: authorKeyword.value,
  }),
  refetchOnWindowFocus: false,
});

const items = computed<RouterOutput['content']['list']['items']>(() => data.value?.items ?? []);
const reviewers = computed(() => data.value?.reviewers ?? []);
const total = computed(() => data.value?.total ?? 0);
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)));

const selected = ref<RouterOutput['content']['list']['items'][number]>();
const detailOpen = ref(false);

function openDetail(item: RouterOutput['content']['list']['items'][number]) {
  selected.value = item;
  detailOpen.value = true;
}

function onUpdated() {
  queryClient.invalidateQueries({ queryKey: ['content.list'] });
  queryClient.invalidateQueries({ queryKey: ['user.list'] });
  queryClient.invalidateQueries({ queryKey: ['post.dashboard'] });
  queryClient.invalidateQueries({ queryKey: ['review.posts'] });
  queryClient.invalidateQueries({ queryKey: ['review.comments'] });
}
</script>
