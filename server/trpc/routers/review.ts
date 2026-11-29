import { asc, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '~~/server/db';
import { comments, postBooks, posts } from '~~/server/db/schema';
import { adminProcedure, requirePermission, router } from '../trpc';

export const reviewRouter = router({
  /** 待审核书评队列 */
  listPosts: adminProcedure
    .use(requirePermission(['review']))
    .query(async () => {
      return await db.query.posts.findMany({
        where: eq(posts.state, 'pending'),
        orderBy: desc(posts.createdAt),
        with: {
          author: {
            columns: { id: true, uid: true, name: true },
          },
          books: {
            orderBy: asc(postBooks.position),
          },
        },
      });
    }),

  /** 待审核评论队列，附带所属书评内容 */
  listComments: adminProcedure
    .use(requirePermission(['review']))
    .query(async () => {
      return await db.query.comments.findMany({
        where: eq(comments.state, 'pending'),
        orderBy: desc(comments.createdAt),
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
    }),

  approvePost: adminProcedure
    .input(z.object({
      id: z.number().int(),
    }))
    .use(requirePermission(['review']))
    .mutation(async ({ input }) => {
      await db
        .update(posts)
        .set({ state: 'approved', rejectMessage: null, updatedAt: new Date() })
        .where(eq(posts.id, input.id));
    }),

  rejectPost: adminProcedure
    .input(z.object({
      id: z.number().int(),
      rejectMessage: z.string().trim().min(4, '拒绝理由不得小于4个字符'),
    }))
    .use(requirePermission(['review']))
    .mutation(async ({ input }) => {
      await db
        .update(posts)
        .set({ state: 'rejected', rejectMessage: input.rejectMessage, updatedAt: new Date() })
        .where(eq(posts.id, input.id));
    }),

  approveComment: adminProcedure
    .input(z.object({
      id: z.number().int(),
    }))
    .use(requirePermission(['review']))
    .mutation(async ({ input }) => {
      await db
        .update(comments)
        .set({ state: 'approved', rejectMessage: null, updatedAt: new Date() })
        .where(eq(comments.id, input.id));
    }),

  rejectComment: adminProcedure
    .input(z.object({
      id: z.number().int(),
      rejectMessage: z.string().trim().min(4, '拒绝理由不得小于4个字符'),
    }))
    .use(requirePermission(['review']))
    .mutation(async ({ input }) => {
      await db
        .update(comments)
        .set({ state: 'rejected', rejectMessage: input.rejectMessage, updatedAt: new Date() })
        .where(eq(comments.id, input.id));
    }),
});
