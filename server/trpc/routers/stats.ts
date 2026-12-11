import { eq, inArray, sql } from 'drizzle-orm';
import { db } from '~~/server/db';
import { commentLikes, comments, postLikes, posts, users } from '~~/server/db/schema';
import { toTimeZoneDateKey } from '~~/server/utils/time-zone';
import { adminProcedure, protectedProcedure, router } from '../trpc';

// 按北京时间分桶，避免服务器在 UTC 时把深夜的投稿算到前一天
function toDateKey(date: Date) {
  return toTimeZoneDateKey(date);
}

export const statsRouter = router({
  /** 后台数据看板 */
  dashboard: adminProcedure
    .query(async () => {
      const [postTotal, commentTotal, userTotal, pendingPosts, pendingComments] = await Promise.all([
        db.select({ value: sql<number>`count(*)`.mapWith(Number) }).from(posts),
        db.select({ value: sql<number>`count(*)`.mapWith(Number) }).from(comments),
        db.select({ value: sql<number>`count(*)`.mapWith(Number) }).from(users),
        db.select({ value: sql<number>`count(*)`.mapWith(Number) }).from(posts).where(eq(posts.state, 'pending')),
        db.select({ value: sql<number>`count(*)`.mapWith(Number) }).from(comments).where(eq(comments.state, 'pending')),
      ]);

      const postTimes = await db.select({ createdAt: posts.createdAt }).from(posts);
      const commentTimes = await db.select({ createdAt: comments.createdAt }).from(comments);

      const map = new Map<string, { post: number; comment: number }>();
      const bump = (date: Date, key: 'post' | 'comment') => {
        const day = toDateKey(date);
        const value = map.get(day) ?? { post: 0, comment: 0 };
        value[key]++;
        map.set(day, value);
      };
      for (const row of postTimes)
        bump(row.createdAt, 'post');
      for (const row of commentTimes)
        bump(row.createdAt, 'comment');

      return {
        postCount: postTotal?.[0]?.value ?? 0,
        commentCount: commentTotal?.[0]?.value ?? 0,
        userCount: userTotal?.[0]?.value ?? 0,
        pendingCount: (pendingPosts?.[0]?.value ?? 0) + (pendingComments?.[0]?.value ?? 0),
        chart: Array.from(map, ([date, value]) => ({ date, ...value }))
          .toSorted((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()),
      };
    }),

  /** 公开统计页概览 */
  overview: protectedProcedure
    .query(async () => {
      const [postTotal, commentTotal, userTotal] = await Promise.all([
        db.select({ value: sql<number>`count(*)`.mapWith(Number) }).from(posts),
        db.select({ value: sql<number>`count(*)`.mapWith(Number) }).from(comments),
        db.select({ value: sql<number>`count(*)`.mapWith(Number) }).from(users),
      ]);

      return {
        postCount: postTotal?.[0]?.value ?? 0,
        commentCount: commentTotal?.[0]?.value ?? 0,
        userCount: userTotal?.[0]?.value ?? 0,
      };
    }),

  /** 获赞最多的用户排行榜（只统计审核通过内容收到的赞） */
  ranking: protectedProcedure
    .query(async () => {
      const [postRows, commentRows] = await Promise.all([
        db
          .select({ authorId: posts.authorId, value: sql<number>`count(*)`.mapWith(Number) })
          .from(postLikes)
          .innerJoin(posts, eq(postLikes.postId, posts.id))
          .where(eq(posts.state, 'approved'))
          .groupBy(posts.authorId),
        db
          .select({ authorId: comments.authorId, value: sql<number>`count(*)`.mapWith(Number) })
          .from(commentLikes)
          .innerJoin(comments, eq(commentLikes.commentId, comments.id))
          .where(eq(comments.state, 'approved'))
          .groupBy(comments.authorId),
      ]);

      const totals = new Map<string, number>();
      for (const row of [...postRows, ...commentRows])
        totals.set(row.authorId, (totals.get(row.authorId) ?? 0) + row.value);

      const top = Array.from(totals, ([userId, likeCount]) => ({ userId, likeCount }))
        .toSorted((a, b) => b.likeCount - a.likeCount)
        .slice(0, 20);
      if (!top.length)
        return [];

      const userRows = await db
        .select({ id: users.id, uid: users.uid, name: users.name })
        .from(users)
        .where(inArray(users.id, top.map(row => row.userId)));
      const userMap = new Map(userRows.map(row => [row.id, row]));

      return top.map((row, index) => ({
        rank: index + 1,
        uid: userMap.get(row.userId)?.uid ?? 0,
        name: userMap.get(row.userId)?.name ?? '',
        likeCount: row.likeCount,
      }));
    }),
});
