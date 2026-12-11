<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-w-2xl">
      <DialogHeader>
        <DialogTitle>
          {{ item.type === 'post' ? `书评 #${item.id}` : `评论 #${item.id}` }}
        </DialogTitle>
        <DialogDescription>
          {{ item.author?.name ?? item.author?.id ?? '未知用户' }} · {{ new Date(item.createdAt).toLocaleString('zh-CN') }}
        </DialogDescription>
      </DialogHeader>

      <div class="flex max-h-[55vh] flex-col gap-4 overflow-y-auto pr-1">
        <template v-if="item.type === 'post'">
          <div class="flex flex-col gap-1">
            <h3 class="text-base font-semibold">
              {{ item.title }}
            </h3>
            <div class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="secondary">
                {{ item.category }}
              </Badge>
              <span>{{ item.books.length }} 本书</span>
            </div>
          </div>

          <div v-if="item.tags.length" class="flex flex-wrap items-center gap-1.5">
            <Badge v-for="tag in item.tags" :key="tag" variant="outline" class="font-normal">
              #{{ tag }}
            </Badge>
          </div>

          <div v-for="(book, index) in item.books" :key="index" class="rounded-lg border p-3">
            <div class="text-sm font-medium">
              《{{ book.name }}》
            </div>
            <div class="mt-1 text-xs text-muted-foreground">
              {{ book.author }} · {{ book.publisher }}
              <span v-if="book.isbn"> · ISBN {{ book.isbn }}</span>
            </div>
          </div>

          <div class="whitespace-pre-wrap text-sm leading-relaxed">
            {{ item.content }}
          </div>
        </template>

        <template v-else>
          <p class="whitespace-pre-wrap text-sm leading-relaxed">
            {{ item.content }}
          </p>
          <div v-if="item.post" class="rounded-lg border p-3 text-xs text-muted-foreground">
            所属书评：#{{ item.post.id }} · {{ item.post.title }}
          </div>
        </template>
      </div>

      <DialogFooter class="flex-col items-stretch gap-3 sm:flex-col sm:items-stretch">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs text-muted-foreground">审核状态</span>
          <Select v-model="nextState">
            <SelectTrigger class="w-36">
              <SelectValue placeholder="选择状态" />
            </SelectTrigger>
            <SelectContent>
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
          <span class="ml-auto text-xs text-muted-foreground">
            当前审核人：{{ item.reviewer?.name ?? item.reviewer?.id ?? '未审核' }}
          </span>
        </div>

        <Textarea
          v-if="needsReason"
          v-model="reason"
          class="min-h-20"
          placeholder="驳回理由（至少 4 个字符）"
        />

        <Button :disabled="isPending" class="self-end" @click="save">
          <Icon v-if="isPending" name="lucide:loader-circle" class="mr-2 animate-spin" />
          保存审核状态
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import type { RouterOutput, TPostState } from '~~/types';

const props = defineProps<{
  item: RouterOutput['content']['list']['items'][number];
  open: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void;
  (e: 'updated'): void;
}>();

const open = computed({
  get: () => props.open,
  set: value => emit('update:open', value),
});

const { $trpc } = useNuxtApp();

const nextState = ref<string>(props.item.state);
const reason = ref(props.item.rejectMessage ?? '');

const needsReason = computed(() => nextState.value === 'rejected' || nextState.value === 'force_rejected');

watch(() => props.item, (item) => {
  nextState.value = item.state;
  reason.value = item.rejectMessage ?? '';
});

const { mutate, isPending } = useMutation({
  mutationFn: (input: { type: 'post' | 'comment'; id: number; state: TPostState; rejectMessage?: string }) =>
    $trpc.content.moderate.mutate(input),
  onSuccess: () => {
    toast.success('审核状态已更新');
    emit('updated');
    emit('update:open', false);
  },
  onError: err => useErrorHandler(err),
});

function save() {
  mutate({
    type: props.item.type,
    id: props.item.id,
    state: nextState.value as TPostState,
    rejectMessage: needsReason.value ? reason.value.trim() : undefined,
  });
}
</script>
