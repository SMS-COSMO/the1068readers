import type { TPostForm } from '~~/constants/validation';
import { TRPCError } from '@trpc/server';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { forceRejectLimit, submissionBannedMessage } from '~~/constants';
import { postFormSchema } from '~~/constants/validation';
import { db } from '~~/server/db';
import { comments, postBooks, posts } from '~~/server/db/schema';
import { getCommentStats, getPostStats } from '~~/server/utils/content';
import { containsBlockWords } from '~~/server/utils/moderation';
import { createPost, postTextFields, updatePost } from '~~/server/utils/post-service';
import { getForceRejectedCount, isSubmissionBanned } from '~~/server/utils/submission';
import { loadPostTags } from '~~/server/utils/tags';
import { fitsInTime } from '~~/server/utils/time-window';
import { protectedProcedure, router } from '../trpc';

async function assertPostable(input: TPostForm) {
  if (await containsBlockWords(postTextFields(input)))
    throw new TRPCError({ code: 'BAD_REQUEST', message: '投稿包含屏蔽词' });
}

async function assertNotBanned(userId: string) {
  if (await isSubmissionBanned(userId))
    throw new TRPCError({ code: 'FORBIDDEN', message: submissionBannedMessage });
}

export const postRouter = router({
  create: protectedProcedure
    .input(postFormSchema)
    .mutation(async ({ ctx, input }) => {
      await assertNotBanned(ctx.user.id);

      if (!(await fitsInTime(new Date())))
        throw new TRPCError({ code: 'BAD_REQUEST', message: '当前不在投稿开放时间内' });

      await assertPostable(input);
      return await createPost(ctx.user.id, input);
    }),

  update: protectedProcedure
    .input(postFormSchema.extend({ id: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...rest } = input;

      await assertNotBanned(ctx.user.id);
      await assertPostable(rest);

      const result = await updatePost(ctx.user.id, id, rest);
      if (result === 'not_found')
        throw new TRPCError({ code: 'NOT_FOUND', message: '书评不存在' });
      if (result === 'locked')
        throw new TRPCError({ code: 'FORBIDDEN', message: '该投稿已被强制驳回，无法修改' });
    }),

  canSubmit: protectedProcedure
    .query(async ({ ctx }) => {
      const [open, forceRejectedCount] = await Promise.all([
        fitsInTime(new Date()),
        getForceRejectedCount(ctx.user.id),
      ]);

      return {
        open,
        banned: forceRejectedCount >= forceRejectLimit,
        forceRejectedCount,
      };
    }),

  /** 首页数据看板：全站/个人投稿统计 + 个人全部投稿 */
  dashboard: protectedProcedure
    .query(async ({ ctx }) => {
      const userId = ctx.user.id;

      const [globalPosts, globalComments, minePosts, mineComments] = await Promise.all([
        db
          .select({
            total: sql<number>`count(*)`.mapWith(Number),
            pending: sql<number>`count(*) filter (where ${posts.state} = 'pending')`.mapWith(Number),
          })
          .from(posts),
        db
          .select({
            total: sql<number>`count(*)`.mapWith(Number),
            pending: sql<number>`count(*) filter (where ${comments.state} = 'pending')`.mapWith(Number),
          })
          .from(comments),
        db
          .select({
            total: sql<number>`count(*)`.mapWith(Number),
            pending: sql<number>`count(*) filter (where ${posts.state} = 'pending')`.mapWith(Number),
          })
          .from(posts)
          .where(eq(posts.authorId, userId)),
        db
          .select({
            total: sql<number>`count(*)`.mapWith(Number),
            pending: sql<number>`count(*) filter (where ${comments.state} = 'pending')`.mapWith(Number),
          })
          .from(comments)
          .where(eq(comments.authorId, userId)),
      ]);

      const myPostRows = await db
        .select({
          id: posts.id,
          title: posts.title,
          category: posts.category,
          state: posts.state,
          rejectMessage: posts.rejectMessage,
          createdAt: posts.createdAt,
          viewCount: posts.viewCount,
        })
        .from(posts)
        .where(eq(posts.authorId, userId))
        .orderBy(desc(posts.createdAt));

      const myCommentRows = await db
        .select({
          id: comments.id,
          postId: comments.postId,
          postTitle: posts.title,
          content: comments.content,
          state: comments.state,
          rejectMessage: comments.rejectMessage,
          createdAt: comments.createdAt,
        })
        .from(comments)
        .innerJoin(posts, eq(comments.postId, posts.id))
        .where(eq(comments.authorId, userId))
        .orderBy(desc(comments.createdAt));

      const [postAggregates, commentAggregates] = await Promise.all([
        getPostStats(myPostRows.map(row => row.id), userId),
        getCommentStats(myCommentRows.map(row => row.id), userId),
      ]);

      const postTags = await loadPostTags(myPostRows.map(row => row.id));

      return {
        global: {
          postCount: globalPosts?.[0]?.total ?? 0,
          commentCount: globalComments?.[0]?.total ?? 0,
          pendingPostCount: globalPosts?.[0]?.pending ?? 0,
          pendingCommentCount: globalComments?.[0]?.pending ?? 0,
        },
        mine: {
          postCount: minePosts?.[0]?.total ?? 0,
          commentCount: mineComments?.[0]?.total ?? 0,
          pendingPostCount: minePosts?.[0]?.pending ?? 0,
          pendingCommentCount: mineComments?.[0]?.pending ?? 0,
        },
        posts: myPostRows.map(row => ({
          ...row,
          tags: postTags.get(row.id) ?? [],
          commentCount: postAggregates.get(row.id)?.commentCount ?? 0,
          likeCount: postAggregates.get(row.id)?.likeCount ?? 0,
        })),
        comments: myCommentRows.map(row => ({
          ...row,
          likeCount: commentAggregates.get(row.id)?.likeCount ?? 0,
        })),
      };
    }),

  /** 书评管理页：自己的书评详情 + 收到的评论 */
  detail: protectedProcedure
    .input(z.number().int())
    .query(async ({ ctx, input }) => {
      const record = await db.query.posts.findFirst({
        where: and(eq(posts.id, input), eq(posts.authorId, ctx.user.id)),
        with: {
          books: {
            orderBy: asc(postBooks.position),
          },
        },
      });
      if (!record)
        throw new TRPCError({ code: 'NOT_FOUND', message: '书评不存在' });

      const postTags = await loadPostTags([record.id]);

      const commentRows = await db.query.comments.findMany({
        where: and(eq(comments.postId, record.id), eq(comments.state, 'approved')),
        orderBy: desc(comments.createdAt),
        with: {
          author: {
            columns: { uid: true, name: true },
          },
        },
      });

      const [aggregate, commentAggregates] = await Promise.all([
        getPostStats([record.id], ctx.user.id),
        getCommentStats(commentRows.map(row => row.id), ctx.user.id),
      ]);

      return {
        post: {
          id: record.id,
          title: record.title,
          content: record.content,
          category: record.category,
          state: record.state,
          rejectMessage: record.rejectMessage,
          viewCount: record.viewCount,
          createdAt: record.createdAt,
          updatedAt: record.updatedAt,
          commentCount: aggregate.get(record.id)?.commentCount ?? 0,
          likeCount: aggregate.get(record.id)?.likeCount ?? 0,
          tags: postTags.get(record.id) ?? [],
          book: record.books.map(book => ({
            name: book.name,
            author: book.author,
            publisher: book.publisher,
            isbn: book.isbn ?? '',
          })),
        },
        comments: commentRows.map(row => ({
          id: row.id,
          content: row.content,
          time: row.createdAt.getTime(),
          likeCount: commentAggregates.get(row.id)?.likeCount ?? 0,
          authorName: row.author?.name ?? '',
        })),
      };
    }),
});
