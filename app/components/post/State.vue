<template>
  <div class="flex flex-wrap items-center gap-1">
    <Badge v-if="state && meta" class="flex items-center" :class="meta.className" variant="outline">
      <Icon :name="meta.icon" class="mr-1" />
      <span class="text-xs">{{ meta.label }}</span>
    </Badge>
    <Badge v-if="(state === 'rejected' || state === 'force_rejected') && reason && !hideReason" variant="secondary">
      <span class="truncate font-normal">{{ reason }}</span>
    </Badge>
  </div>
</template>

<script setup lang="ts">
import type { TPostState } from '~~/types';

const { state, reason, hideReason = false } = defineProps<{
  state?: TPostState;
  reason?: string | null;
  hideReason?: boolean;
}>();

const states: Record<
  TPostState,
  {
    label: string;
    icon: string;
    className: string;
  }
> = {
  pending: {
    label: '审核中',
    icon: 'lucide:clock',
    className: 'bg-amber-50 dark:bg-amber-200/50 border-amber-100 dark:border-amber-200 text-amber-700 dark:text-amber-200',
  },
  approved: {
    label: '审核通过',
    icon: 'lucide:thumbs-up',
    className: 'bg-green-50 dark:bg-green-200/50 border-green-100 dark:border-green-200 text-green-700 dark:text-green-200',
  },
  rejected: {
    label: '审核未通过',
    icon: 'lucide:thumbs-down',
    className: 'bg-red-50 dark:bg-red-200/50 border-red-100 dark:border-red-200 text-red-700 dark:text-red-200',
  },
  force_rejected: {
    label: '强制驳回',
    icon: 'lucide:ban',
    className: 'bg-red-100 dark:bg-red-900/40 border-red-300 dark:border-red-800 text-red-900 dark:text-red-100',
  },
};

const meta = computed(() => (state ? states[state] : undefined));
</script>
