import { TRPCError } from '@trpc/server';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '~~/server/db';
import { comments, postBooks, posts } from '~~/server/db/schema';
import { applyReviewState } from '~~/server/utils/review-actions';
import { loadPostTags } from '~~/server/utils/tags';
import { adminProcedure, requirePermission, router } from '../trpc';

const rejectMessageSchema = z.string().trim().min(4, '拒绝理由不得小于4个字符');

export const reviewRouter = router({
  /** 待审核书评队列 */
  listPosts: adminProcedure
    .use(requirePermission(['review']))
    .query(async () => {
      const rows = await db.query.posts.findMany({
        where: eq(posts.state, 'pending'),
        orderBy: asc(posts.createdAt),
        with: {
          author: {
            columns: { id: true, uid: true, name: true },
          },
          books: {
            orderBy: asc(postBooks.position),
          },
        },
      });

      const tagMap = await loadPostTags(rows.map(row => row.id));
      return rows.map(row => ({ ...row, tags: tagMap.get(row.id) ?? [] }));
    }),

  /** 待审核评论队列，附带所属书评内容 */
  listComments: adminProcedure
    .use(requirePermission(['review']))
    .query(async () => {
      const rows = await db.query.comments.findMany({
        where: eq(comments.state, 'pending'),
        orderBy: asc(comments.createdAt),
        with: {
          author: {
            columns: { id: true, uid: true, name: true },
          },
          post: {
            columns: {
              id: true,
              title: true,
              content: true,
              category: true,
              createdAt: true,
            },
            with: {
              author: {
                columns: { id: true, uid: true, name: true },
              },
              books: {
                orderBy: asc(postBooks.position),
              },
            },
          },
        },
      });

      const tagMap = await loadPostTags(rows.map(row => row.postId));
      return rows.map(row => ({
        ...row,
        post: { ...row.post, tags: tagMap.get(row.postId) ?? [] },
      }));
    }),

  approvePost: adminProcedure
    .input(z.object({
      id: z.number().int(),
    }))
    .use(requirePermission(['review']))
    .mutation(async ({ ctx, input }) => {
      const applied = await applyReviewState({
        target: 'post',
        id: input.id,
        state: 'approved',
        rejectMessage: null,
        actor: ctx.user,
        viaContentManage: false,
      });
      if (!applied)
        throw new TRPCError({ code: 'NOT_FOUND', message: '书评不存在' });
    }),

  rejectPost: adminProcedure
    .input(z.object({
      id: z.number().int(),
      rejectMessage: rejectMessageSchema,
    }))
    .use(requirePermission(['review']))
    .mutation(async ({ ctx, input }) => {
      const applied = await applyReviewState({
        target: 'post',
        id: input.id,
        state: 'rejected',
        rejectMessage: input.rejectMessage,
        actor: ctx.user,
        viaContentManage: false,
      });
      if (!applied)
        throw new TRPCError({ code: 'NOT_FOUND', message: '书评不存在' });
    }),

  approveComment: adminProcedure
    .input(z.object({
      id: z.number().int(),
    }))
    .use(requirePermission(['review']))
    .mutation(async ({ ctx, input }) => {
      const applied = await applyReviewState({
        target: 'comment',
        id: input.id,
        state: 'approved',
        rejectMessage: null,
        actor: ctx.user,
        viaContentManage: false,
      });
      if (!applied)
        throw new TRPCError({ code: 'NOT_FOUND', message: '评论不存在' });
    }),

  rejectComment: adminProcedure
    .input(z.object({
      id: z.number().int(),
      rejectMessage: rejectMessageSchema,
    }))
    .use(requirePermission(['review']))
    .mutation(async ({ ctx, input }) => {
      const applied = await applyReviewState({
        target: 'comment',
        id: input.id,
        state: 'rejected',
        rejectMessage: input.rejectMessage,
        actor: ctx.user,
        viaContentManage: false,
      });
      if (!applied)
        throw new TRPCError({ code: 'NOT_FOUND', message: '评论不存在' });
    }),
});
