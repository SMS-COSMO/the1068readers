import { and, eq, sql } from 'drizzle-orm';
import { forceRejectLimit } from '~~/constants';
import { db } from '../db';
import { comments, posts } from '../db/schema';

/** 统计用户被强制驳回的投稿数量（书评与评论都计入） */
export async function getForceRejectedCount(userId: string): Promise<number> {
  const [postRows, commentRows] = await Promise.all([
    db
      .select({ value: sql<number>`count(*)`.mapWith(Number) })
      .from(posts)
      .where(and(eq(posts.authorId, userId), eq(posts.state, 'force_rejected'))),
    db
      .select({ value: sql<number>`count(*)`.mapWith(Number) })
      .from(comments)
      .where(and(eq(comments.authorId, userId), eq(comments.state, 'force_rejected'))),
  ]);

  return (postRows[0]?.value ?? 0) + (commentRows[0]?.value ?? 0);
}

/** 该用户是否已因强制驳回数量达到上限被禁止投稿 */
export async function isSubmissionBanned(userId: string): Promise<boolean> {
  return (await getForceRejectedCount(userId)) >= forceRejectLimit;
}
