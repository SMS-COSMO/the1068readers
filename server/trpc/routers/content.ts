import type { TPostState } from '~~/types';
import { TRPCError } from '@trpc/server';
import { and, asc, desc, eq, ilike, inArray, isNull, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '~~/server/db';
import { comments, postBooks, posts, postTags, users } from '~~/server/db/schema';
import { applyReviewState } from '~~/server/utils/review-actions';
import { protectedProcedure, requirePermission, router } from '../trpc';

export interface ContentAuthor {
  id: string;
  uid: number | null;
  name: string | null;
}

export interface ContentReviewer {
  id: string;
  name: string | null;
}

export interface ContentPostItem {
  type: 'post';
  id: number;
  title: string;
  content: string;
  category: string;
  state: TPostState;
  rejectMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
  author: ContentAuthor | null;
  reviewer: ContentReviewer | null;
  books: { name: string; author: string; publisher: string; isbn: string | null }[];
  tags: string[];
}

export interface ContentCommentItem {
  type: 'comment';
  id: number;
  content: string;
  state: TPostState;
  rejectMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
  author: ContentAuthor | null;
  reviewer: ContentReviewer | null;
  post: { id: number; title: string } | null;
}

export type ContentItem = ContentPostItem | ContentCommentItem;

const contentTypeSchema = z.enum(['post', 'comment']);
const contentStateSchema = z.enum(['pending', 'approved', 'rejected', 'force_rejected']);

const listInputSchema = z.object({
  type: contentTypeSchema.default('post'),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
  /** 'all' 表示不按审核状态筛选 */
  state: z.enum(['all', 'pending', 'approved', 'rejected', 'force_rejected']).default('all'),
  /** 'all' 表示不筛选；'none' 表示尚无审核人的内容 */
  reviewer: z.string().default('all'),
  /** 按学号或姓名模糊匹配发布人 */
  author: z.string().trim().default(''),
});

const moderateInputSchema = z.object({
  type: contentTypeSchema,
  id: z.number().int(),
  state: contentStateSchema,
  rejectMessage: z.string().trim().max(200, '驳回理由长度最大为200').optional(),
});

/** 该类型内容出现过的审核人，用于筛选下拉 */
async function loadReviewers(type: 'post' | 'comment'): Promise<ContentReviewer[]> {
  const rows = type === 'post'
    ? await db
        .selectDistinct({ id: users.id, name: users.name })
        .from(posts)
        .innerJoin(users, eq(posts.reviewedBy, users.id))
    : await db
        .selectDistinct({ id: users.id, name: users.name })
        .from(comments)
        .innerJoin(users, eq(comments.reviewedBy, users.id));

  return rows.map(row => ({ id: row.id, name: row.name }));
}

/** 按学号或姓名找出发布人，未命中时返回空数组 */
async function findAuthorIds(keyword: string): Promise<string[]> {
  const pattern = `%${keyword}%`;
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .where(or(ilike(users.id, pattern), ilike(users.name, pattern)));

  return rows.map(row => row.id);
}

export const contentRouter = router({
  /** 内容管理列表：按类型列出全站内容，支持按审核状态 / 审核人 / 发布人筛选 */
  list: protectedProcedure
    .use(requirePermission(['content']))
    .input(listInputSchema)
    .query(async ({ input }) => {
      const offset = (input.page - 1) * input.pageSize;
      const reviewers = await loadReviewers(input.type);

      const authorIds = input.author ? await findAuthorIds(input.author) : undefined;
      if (authorIds && !authorIds.length)
        return { total: 0, page: input.page, pageSize: input.pageSize, reviewers, items: [] as ContentItem[] };

      const stateFilter = input.state === 'all' ? undefined : input.state;
      const reviewerFilter = input.reviewer === 'all' ? undefined : input.reviewer;

      if (input.type === 'post') {
        const where = and(
          stateFilter ? eq(posts.state, stateFilter) : undefined,
          reviewerFilter === 'none'
            ? isNull(posts.reviewedBy)
            : reviewerFilter
              ? eq(posts.reviewedBy, reviewerFilter)
              : undefined,
          authorIds ? inArray(posts.authorId, authorIds) : undefined,
        );

        const [rows, totalRows] = await Promise.all([
          db.query.posts.findMany({
            where,
            orderBy: desc(posts.createdAt),
            limit: input.pageSize,
            offset,
            with: {
              author: {
                columns: { id: true, uid: true, name: true },
              },
              reviewer: {
                columns: { id: true, name: true },
              },
              books: {
                orderBy: asc(postBooks.position),
              },
              tags: {
                orderBy: asc(postTags.position),
                with: {
                  tag: {
                    columns: { name: true },
                  },
                },
              },
            },
          }),
          db.select({ value: sql<number>`count(*)`.mapWith(Number) }).from(posts).where(where),
        ]);

        const items: ContentItem[] = rows.map(row => ({
          type: 'post',
          id: row.id,
          title: row.title,
          content: row.content,
          category: row.category,
          state: row.state,
          rejectMessage: row.rejectMessage,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          author: row.author ?? null,
          reviewer: row.reviewer ?? null,
          books: row.books.map(book => ({
            name: book.name,
            author: book.author,
            publisher: book.publisher,
            isbn: book.isbn,
          })),
          tags: row.tags.map(item => item.tag.name),
        }));

        return {
          total: totalRows[0]?.value ?? 0,
          page: input.page,
          pageSize: input.pageSize,
          reviewers,
          items,
        };
      }

      const where = and(
        stateFilter ? eq(comments.state, stateFilter) : undefined,
        reviewerFilter === 'none'
          ? isNull(comments.reviewedBy)
          : reviewerFilter
            ? eq(comments.reviewedBy, reviewerFilter)
            : undefined,
        authorIds ? inArray(comments.authorId, authorIds) : undefined,
      );

      const [rows, totalRows] = await Promise.all([
        db.query.comments.findMany({
          where,
          orderBy: desc(comments.createdAt),
          limit: input.pageSize,
          offset,
          with: {
            author: {
              columns: { id: true, uid: true, name: true },
            },
            reviewer: {
              columns: { id: true, name: true },
            },
            post: {
              columns: { id: true, title: true },
            },
          },
        }),
        db.select({ value: sql<number>`count(*)`.mapWith(Number) }).from(comments).where(where),
      ]);

      const items: ContentItem[] = rows.map(row => ({
        type: 'comment',
        id: row.id,
        content: row.content,
        state: row.state,
        rejectMessage: row.rejectMessage,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        author: row.author ?? null,
        reviewer: row.reviewer ?? null,
        post: row.post ?? null,
      }));

      return {
        total: totalRows[0]?.value ?? 0,
        page: input.page,
        pageSize: input.pageSize,
        reviewers,
        items,
      };
    }),

  /** 内容管理改判：可把任意内容改为任意审核状态 */
  moderate: protectedProcedure
    .use(requirePermission(['content']))
    .input(moderateInputSchema)
    .mutation(async ({ ctx, input }) => {
      const needsReason = input.state === 'rejected' || input.state === 'force_rejected';
      const message = (input.rejectMessage ?? '').trim();
      if (needsReason && message.length < 4)
        throw new TRPCError({ code: 'BAD_REQUEST', message: '驳回理由不得小于4个字符' });

      const applied = await applyReviewState({
        target: input.type,
        id: input.id,
        state: input.state,
        rejectMessage: needsReason ? message : null,
        actor: ctx.user,
        viaContentManage: true,
      });
      if (!applied)
        throw new TRPCError({ code: 'NOT_FOUND', message: '内容不存在' });
    }),
});
