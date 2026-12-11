import type { TPostForm } from '~~/constants/validation';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { postCategories } from '~~/constants';
import { postFormSchema } from '~~/constants/validation';
import { db } from '../db';
import { postBooks, posts } from '../db/schema';
import { savePostTags } from './tags';

/**
 * 对外 API 的发布书评入参。
 * 接口文档里 category 是 string[]（且只能选一个），这里同时兼容裸字符串并归一成单值。
 */
export const publishPostSchema = postFormSchema.extend({
  category: z.union([
    z.enum(postCategories, { errorMap: () => ({ message: '分类不在预设列表中' }) }),
    z.array(z.enum(postCategories, { errorMap: () => ({ message: '分类不在预设列表中' }) }))
      .length(1, '分类只能选择一个'),
  ]).transform(value => (Array.isArray(value) ? value[0]! : value)),
});

/** 参与屏蔽词校验的全部文本 */
export function postTextFields(input: TPostForm): string[] {
  return [
    input.title,
    input.content,
    ...input.tags,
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

    await savePostTags(tx, created.id, input.tags);

    return created.id;
  });
}

export type UpdatePostResult = 'ok' | 'not_found' | 'locked';

/**
 * 修改自己的书评。任何修改都会清空驳回理由并重新进入审核队列。
 * 被强制驳回的书评不允许修改，返回 locked。
 */
export async function updatePost(authorId: string, id: number, input: TPostForm): Promise<UpdatePostResult> {
  const existing = await db.query.posts.findFirst({
    where: and(eq(posts.id, id), eq(posts.authorId, authorId)),
    columns: { id: true, state: true },
  });
  if (!existing)
    return 'not_found';
  if (existing.state === 'force_rejected')
    return 'locked';

  await db.transaction(async (tx) => {
    await tx
      .update(posts)
      .set({
        title: input.title,
        content: input.content,
        category: input.category,
        state: 'pending',
        rejectMessage: null,
        reviewedBy: null,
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

    await savePostTags(tx, id, input.tags);
  });

  return 'ok';
}
