import type { TPostForm } from '~~/constants/validation';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { postCategories } from '~~/constants';
import { postFormSchema, postTagsSchema } from '~~/constants/validation';
import { db } from '../db';
import { postBooks, posts } from '../db/schema';

/**
 * 对外 API 的发布书评入参。
 * 接口文档里 category 是 string[]（且只能选一个），这里同时兼容裸字符串并归一成单值。
 * tags 可选，缺省为 []（对外契约更友好：不传即没有标签）。
 */
export const publishPostSchema = postFormSchema.extend({
  category: z.union([
    z.enum(postCategories, { errorMap: () => ({ message: '分类不在预设列表中' }) }),
    z.array(z.enum(postCategories, { errorMap: () => ({ message: '分类不在预设列表中' }) }))
      .length(1, '分类只能选择一个'),
  ]).transform(value => (Array.isArray(value) ? value[0]! : value)),
  tags: postTagsSchema.optional().default([]),
});

/** 去重 + 清空，保持原顺序；最多 3 个，单标签 1–12 字 */
export function normalizeTags(input?: string[] | null): string[] {
  if (!Array.isArray(input))
    return [];
  return Array.from(new Set(input.map(tag => tag.trim()).filter(tag => tag.length > 0 && tag.length <= 12))).slice(0, 3);
}

/** 参与屏蔽词校验的全部文本 */
export function postTextFields(input: TPostForm): string[] {
  return [
    input.title,
    input.content,
    ...input.book.flatMap(book => [book.name, book.author, book.publisher, book.isbn ?? '']),
  ];
}

/**
 * 创建一篇待审核书评，返回新书评编号。
 * 书籍与书评在同一事务中写入，避免出现没有书籍的空书评。
 */
export async function createPost(authorId: string, input: TPostForm): Promise<number> {
  return await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(posts)
      .values({
        authorId,
        title: input.title,
        content: input.content,
        category: input.category,
        tags: normalizeTags(input.tags),
      })
      .returning({ id: posts.id });

    if (!created)
      throw new Error('Failed to create post');

    await tx
      .insert(postBooks)
      .values(input.book.map((book, index) => ({
        postId: created.id,
        name: book.name,
        author: book.author,
        publisher: book.publisher,
        isbn: book.isbn?.trim() || null,
        position: index,
      })));

    return created.id;
  });
}

/**
 * 修改自己的书评。任何修改都会清空驳回理由并重新进入审核队列。
 * 返回 false 表示书评不存在或不属于当前用户。
 */
export async function updatePost(authorId: string, id: number, input: TPostForm): Promise<boolean> {
  const existing = await db.query.posts.findFirst({
    where: and(eq(posts.id, id), eq(posts.authorId, authorId)),
    columns: { id: true, tags: true },
  });
  if (!existing)
    return false;

  /* 后台编辑不传 tags 时保留原标签，避免编辑其它字段把标签清空；
   * 显式传 tags（含空数组）则按新值覆盖。 */
  const tags = input.tags === undefined ? (existing.tags ?? []) : normalizeTags(input.tags);

  await db.transaction(async (tx) => {
    await tx
      .update(posts)
      .set({
        title: input.title,
        content: input.content,
        category: input.category,
        tags,
        state: 'pending',
        rejectMessage: null,
        updatedAt: new Date(),
      })
      .where(eq(posts.id, id));

    await tx.delete(postBooks).where(eq(postBooks.postId, id));

    await tx
      .insert(postBooks)
      .values(input.book.map((book, index) => ({
        postId: id,
        name: book.name,
        author: book.author,
        publisher: book.publisher,
        isbn: book.isbn?.trim() || null,
        position: index,
      })));
  });

  return true;
}
