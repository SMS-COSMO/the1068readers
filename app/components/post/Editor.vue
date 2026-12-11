<template>
  <form
    class="flex flex-col gap-6"
    @submit="onSubmit"
  >
    <FormField v-slot="{ componentField }" name="title">
      <FormItem>
        <FormLabel>标题</FormLabel>
        <FormControl>
          <Input type="text" placeholder="书评标题" v-bind="componentField" />
        </FormControl>
        <FormMessage />
      </FormItem>
    </FormField>

    <FormField v-slot="{ value, handleChange }" name="category">
      <FormItem>
        <FormLabel>分类</FormLabel>
        <Select :model-value="value" @update:model-value="handleChange">
          <SelectTrigger>
            <SelectValue placeholder="选择分类" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="category in postCategories" :key="category" :value="category">
              {{ category }}
            </SelectItem>
          </SelectContent>
        </Select>
        <FormMessage />
      </FormItem>
    </FormField>

    <div class="flex flex-col gap-3">
      <div class="flex items-center justify-between">
        <div class="flex flex-col">
          <Label>关联书籍</Label>
          <span class="text-xs text-muted-foreground">至少一本，可以关联多本。</span>
        </div>
        <Button type="button" variant="outline" size="sm" class="gap-1" @click="addBook">
          <Icon name="lucide:plus" size="14" />
          添加书籍
        </Button>
      </div>

      <div
        v-for="(book, index) in books"
        :key="index"
        class="flex flex-col gap-3 rounded-lg border p-4"
      >
        <div class="flex items-center justify-between">
          <span class="text-xs text-muted-foreground">书籍 {{ index + 1 }}</span>
          <Button
            v-if="books.length > 1"
            type="button"
            variant="ghost"
            size="icon"
            class="size-7"
            @click="removeBook(index)"
          >
            <Icon name="lucide:trash-2" size="14" />
          </Button>
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <div class="grid gap-2">
            <Label :for="`book-name-${index}`">书名</Label>
            <Input :id="`book-name-${index}`" v-model="book.name" placeholder="书名" />
          </div>
          <div class="grid gap-2">
            <Label :for="`book-author-${index}`">作者</Label>
            <Input :id="`book-author-${index}`" v-model="book.author" placeholder="作者" />
          </div>
          <div class="grid gap-2">
            <Label :for="`book-publisher-${index}`">出版社</Label>
            <Input :id="`book-publisher-${index}`" v-model="book.publisher" placeholder="出版社" />
          </div>
          <div class="grid gap-2">
            <Label :for="`book-isbn-${index}`">ISBN（可选）</Label>
            <Input :id="`book-isbn-${index}`" v-model="book.isbn" placeholder="ISBN" />
          </div>
        </div>
      </div>

      <p v-if="bookError" class="text-sm text-destructive">
        {{ bookError }}
      </p>
    </div>

    <div class="flex flex-col gap-3">
      <div class="flex flex-col">
        <Label>标签</Label>
        <span class="text-xs text-muted-foreground">可选，最多 {{ postTagLimits.count }} 个，每个不超过 {{ postTagLimits.length }} 字。</span>
      </div>

      <PostTagsField ref="tagsField" v-model="tags" />

      <p v-if="tagsError" class="text-sm text-destructive">
        {{ tagsError }}
      </p>
    </div>

    <FormField v-slot="{ componentField }" name="content">
      <FormItem>
        <FormLabel>书评内容</FormLabel>
        <FormControl>
          <Textarea v-bind="componentField" placeholder="写下你的书评……" class="min-h-60" />
        </FormControl>
        <FormMessage />
      </FormItem>
    </FormField>

    <Button type="submit" class="self-end" :disabled="submitting">
      <Icon v-if="submitting" name="lucide:loader-circle" class="mr-2 animate-spin" />
      {{ submitLabel }}
    </Button>
  </form>
</template>

<script setup lang="ts">
import type { TPostForm } from '~~/constants/validation';
import { postCategories } from '~~/constants';
import { postBooksSchema, postFormSchema, postTagLimits, postTagsSchema } from '~~/constants/validation';

type TFormFields = Omit<TPostForm, 'book' | 'tags'>;
type TBookForm = TPostForm['book'][number];

const props = defineProps<{
  initialValue?: TPostForm;
  submitting?: boolean;
  submitLabel?: string;
}>();

const emit = defineEmits<{ (e: 'submit', value: TPostForm): void }>();

function emptyBook(): TBookForm {
  return { name: '', author: '', publisher: '', isbn: '' };
}

// vee-validate 返回的 values 是只读的，书籍与标签单独维护，提交时再与标量字段合并
const books = ref<TBookForm[]>(
  props.initialValue
    ? props.initialValue.book.map(book => ({ ...book }))
    : [emptyBook()],
);

const tags = ref<string[]>(props.initialValue?.tags ? [...props.initialValue.tags] : []);
const tagsField = ref<{ commit: () => boolean }>();

const { handleSubmit } = useForm<TFormFields>({
  validationSchema: toTypedSchema(postFormSchema.omit({ book: true, tags: true })),
  initialValues: {
    title: props.initialValue?.title ?? '',
    category: props.initialValue?.category ?? postCategories[0],
    content: props.initialValue?.content ?? '',
  },
});

function addBook() {
  books.value.push(emptyBook());
}

function removeBook(index: number) {
  books.value.splice(index, 1);
}

const bookError = ref('');
const tagsError = ref('');

watch(books, () => {
  bookError.value = '';
}, { deep: true });

watch(tags, () => {
  tagsError.value = '';
}, { deep: true });

const onSubmit = handleSubmit((formValues) => {
  const parsed = postBooksSchema.safeParse(books.value);
  if (!parsed.success) {
    bookError.value = parsed.error.issues[0]?.message ?? '请完整填写书籍信息';
    return;
  }

  // 输入框里还可能留着没按回车的内容，先把它落成标签
  if (tagsField.value?.commit() === false) {
    tagsError.value = '还有未添加的标签，请修改或清空后再提交';
    return;
  }

  const parsedTags = postTagsSchema.safeParse(tags.value);
  if (!parsedTags.success) {
    tagsError.value = parsedTags.error.issues[0]?.message ?? '标签不合法';
    return;
  }

  bookError.value = '';
  tagsError.value = '';
  emit('submit', {
    ...formValues,
    book: parsed.data,
    tags: parsedTags.data,
  });
});
</script>
