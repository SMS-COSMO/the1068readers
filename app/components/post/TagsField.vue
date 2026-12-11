<template>
  <div class="flex flex-col gap-1.5">
    <div class="flex flex-wrap items-center gap-1.5 rounded-md border p-2">
      <Badge
        v-for="(tag, index) in modelValue"
        :key="tag"
        variant="secondary"
        class="gap-1 pr-1 font-normal"
      >
        <span class="max-w-40 truncate">{{ tag }}</span>
        <button
          type="button"
          class="rounded-sm p-0.5 transition-colors hover:bg-foreground/10"
          :aria-label="`移除标签 ${tag}`"
          @click="remove(index)"
        >
          <Icon name="lucide:x" size="12" />
        </button>
      </Badge>

      <Input
        v-if="modelValue.length < limit"
        v-model="draft"
        class="h-7 w-40 border-0 px-1 shadow-none focus-visible:ring-0"
        :maxlength="lengthLimit + 10"
        placeholder="输入后回车或失焦添加"
        @keydown="onKeydown"
        @blur="onBlur"
      />
      <span v-else class="px-1 text-xs text-muted-foreground">
        已达上限
      </span>
    </div>

    <div class="flex items-center justify-between gap-2">
      <span v-if="hint" class="text-xs text-destructive">{{ hint }}</span>
      <span v-else class="text-xs text-muted-foreground">字母会统一转为小写，重复标签自动合并。</span>
      <span class="shrink-0 text-xs text-muted-foreground">{{ modelValue.length }} / {{ limit }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { postTagLimits } from '~~/constants/validation';

const props = withDefaults(defineProps<{
  modelValue: string[];
  limit?: number;
  lengthLimit?: number;
}>(), {
  limit: postTagLimits.count,
  lengthLimit: postTagLimits.length,
});

const emit = defineEmits<{ (e: 'update:modelValue', value: string[]): void }>();

const draft = ref('');
const hint = ref('');

function commit(): boolean {
  const name = draft.value.trim().toLowerCase();

  if (!name) {
    draft.value = '';
    return true;
  }

  if (name.length > props.lengthLimit) {
    hint.value = `标签长度最大为${props.lengthLimit}`;
    return false;
  }

  if (props.modelValue.includes(name)) {
    draft.value = '';
    hint.value = '该标签已存在';
    return true;
  }

  if (props.modelValue.length >= props.limit) {
    hint.value = `最多${props.limit}个标签`;
    return false;
  }

  hint.value = '';
  draft.value = '';
  emit('update:modelValue', [...props.modelValue, name]);
  return true;
}

function onKeydown(event: KeyboardEvent) {
  if (event.isComposing)
    return;
  if (event.key !== 'Enter' && event.key !== ',' && event.key !== '，')
    return;
  event.preventDefault();
  commit();
}

/** 失焦时把还在输入框里的内容提交为标签，避免“没按回车就丢失” */
function onBlur() {
  commit();
}

function remove(index: number) {
  hint.value = '';
  emit('update:modelValue', props.modelValue.filter((_, i) => i !== index));
}

watch(draft, (value) => {
  // 只在新输入时清掉提示；提交后清空输入框不应把刚设置的提示也清掉
  if (value)
    hint.value = '';
});

defineExpose({ commit });
</script>
