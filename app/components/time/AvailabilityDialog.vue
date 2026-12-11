<template>
  <ClientOnly>
    <template #fallback>
      <slot />
    </template>
    <Dialog>
      <DialogTrigger>
        <slot />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            开放投稿时间段
          </DialogTitle>
        </DialogHeader>
        <ol>
          <template v-for="time in timeList" :key="time.id">
            <li>{{ getTimeDescription(time) }}</li>
          </template>
          <span v-if="!timeList?.length">
            暂无开放时间段～
          </span>
        </ol>
      </DialogContent>
    </Dialog>
  </ClientOnly>
</template>

<script setup lang="ts">
import type { RouterOutput } from '~~/types';

const dayNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function getTimeDescription(time: RouterOutput['time']['listSafe'][0]) {
  if (time.repeats) {
    const startDay = dayNames[getZonedParts(time.startAt).weekday % 7];
    const endDay = dayNames[getZonedParts(time.endAt).weekday % 7];
    return `每${startDay} ${formatTime(time.startAt)} - 每${endDay} ${formatTime(time.endAt)}`;
  }
  return `${formatDate(time.startAt)} ${formatTime(time.startAt)} - ${formatDate(time.endAt)} ${formatTime(time.endAt)}`;
}

const { $trpc } = useNuxtApp();
const { data: timeList, suspense } = useQuery({
  queryFn: () => $trpc.time.listSafe.query(),
  queryKey: ['time.listSafe'],
});
await suspense();
</script>
