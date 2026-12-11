import { z } from 'zod';
import { postCategories } from './index';

/**
 * 投稿表单校验规则。
 * 前端表单、站内 tRPC 与对外 REST API 共用同一份定义，避免三处规则漂移。
 */
export const postBookSchema = z.object({
  name: z.string().trim().min(1, '请输入书名').max(100, '书名长度最大为100'),
  author: z.string().trim().min(1, '请输入作者').max(60, '作者长度最大为60'),
  publisher: z.string().trim().min(1, '请输入出版社').max(100, '出版社长度最大为100'),
  isbn: z.string().trim().max(32, 'ISBN 长度最大为32').optional(),
});

export const postBooksSchema = z.array(postBookSchema).min(1, '请至少关联一本书').max(10, '最多关联10本书');

/** 书评标签的数量与长度上限 */
export const postTagLimits = {
  count: 10,
  length: 20,
} as const;

/** 单个标签：去空白、长度 1-20，统一转小写 */
export const postTagSchema = z
  .string()
  .trim()
  .min(1, '标签不能为空')
  .max(postTagLimits.length, `标签长度最大为${postTagLimits.length}`)
  .transform(value => value.toLowerCase());

/** 标签列表：先按小写去重，再限制至多 10 个 */
export const postTagsSchema = z
  .array(postTagSchema)
  .transform(value => [...new Set(value)])
  .pipe(z.array(z.string()).max(postTagLimits.count, `最多${postTagLimits.count}个标签`));

export const postFormSchema = z.object({
  title: z.string().trim().min(1, '请输入标题').max(100, '标题长度最大为100'),
  category: z.enum(postCategories),
  book: postBooksSchema,
  tags: postTagsSchema.default([]),
  content: z.string().trim().min(1, '请输入书评内容').max(20000, '书评内容长度最大为20000'),
});

export type TPostForm = z.infer<typeof postFormSchema>;

export const commentFormSchema = z.object({
  content: z.string().trim().min(1, '请输入评论内容').max(2000, '评论长度最大为2000'),
});
