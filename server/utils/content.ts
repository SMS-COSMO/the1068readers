import type { TPostState } from '~~/types';
import type { ApiBasicPost, ApiBasicUser, ApiBook, ApiComment, ApiPost, ApiReviewStatus } from '~~/types/api';
import type { posts } from '../db/schema';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db';
import { commentLikes, comments, postBooks, postLikes } from '../db/schema';
import { loadPostTags } from './tags';

interface AuthorInfo {
  uid: number | null;
  name: string | null;
}

export type PostRecord = typeof posts.$inferSelect & { author?: AuthorInfo | null };
export type CommentRecord = typeof comments.$inferSelect & { author?: AuthorInfo | null };

export interface PostAggregate {
  likeCount: number;
  commentCount: number;
  liked: boolean;
}

export interface CommentAggregate {
  likeCount: number;
  liked: boolean;
}

function toBasicUser(author?: AuthorInfo | null): ApiBasicUser {
  return {
    id: author?.uid ?? 0,
    name: author?.name ?? '',
  };
}

export function toReviewStatus(state: TPostState, rejectMessage: string | null, expose: boolean): ApiReviewStatus {
  if (!expose)
    return { pending: false, approved: true };
  if (state === 'pending')
    return { pending: true };
  if (state === 'approved')
    return { pending: false, approved: true };
  return { pending: false, approved: false, reason: rejectMessage ?? '' };
}

export function makePreview(content: string): string {
  return content.slice(0, 50);
}

/** 批量统计书评的获赞数、通过审核的评论数与当前用户是否已点赞 */
export async function getPostStats(postIds: number[], viewerId?: string): Promise<Map<number, PostAggregate>> {
  const stats = new Map<number, PostAggregate>();
  for (const id of postIds)
    stats.set(id, { likeCount: 0, commentCount: 0, liked: false });
  if (!postIds.length)
    return stats;

  const [likeRows, commentRows, likedRows] = await Promise.all([
    db
      .select({ postId: postLikes.postId, value: sql<number>`count(*)`.mapWith(Number) })
      .from(postLikes)
      .where(inArray(postLikes.postId, postIds))
      .groupBy(postLikes.postId),
    db
      .select({ postId: comments.postId, value: sql<number>`count(*)`.mapWith(Number) })
      .from(comments)
      .where(and(inArray(comments.postId, postIds), eq(comments.state, 'approved')))
      .groupBy(comments.postId),
    viewerId
      ? db
          .select({ postId: postLikes.postId })
          .from(postLikes)
          .where(and(inArray(postLikes.postId, postIds), eq(postLikes.userId, viewerId)))
      : Promise.resolve([] as { postId: number }[]),
  ]);

  for (const row of likeRows) {
    const item = stats.get(row.postId);
    if (item)
      item.likeCount = row.value;
  }
  for (const row of commentRows) {
    const item = stats.get(row.postId);
    if (item)
      item.commentCount = row.value;
  }
  for (const row of likedRows) {
    const item = stats.get(row.postId);
    if (item)
      item.liked = true;
  }

  return stats;
}

/** 批量统计评论的获赞数与当前用户是否已点赞 */
export async function getCommentStats(commentIds: number[], viewerId?: string): Promise<Map<number, CommentAggregate>> {
  const stats = new Map<number, CommentAggregate>();
  for (const id of commentIds)
    stats.set(id, { likeCount: 0, liked: false });
  if (!commentIds.length)
    return stats;

  const [likeRows, likedRows] = await Promise.all([
    db
      .select({ commentId: commentLikes.commentId, value: sql<number>`count(*)`.mapWith(Number) })
      .from(commentLikes)
      .where(inArray(commentLikes.commentId, commentIds))
      .groupBy(commentLikes.commentId),
    viewerId
      ? db
          .select({ commentId: commentLikes.commentId })
          .from(commentLikes)
          .where(and(inArray(commentLikes.commentId, commentIds), eq(commentLikes.userId, viewerId)))
      : Promise.resolve([] as { commentId: number }[]),
  ]);

  for (const row of likeRows) {
    const item = stats.get(row.commentId);
    if (item)
      item.likeCount = row.value;
  }
  for (const row of likedRows) {
    const item = stats.get(row.commentId);
    if (item)
      item.liked = true;
  }

  return stats;
}

async function loadBooks(postIds: number[]): Promise<Map<number, ApiBook[]>> {
  const map = new Map<number, ApiBook[]>();
  if (!postIds.length)
    return map;

  const rows = await db
    .select()
    .from(postBooks)
    .where(inArray(postBooks.postId, postIds))
    .orderBy(postBooks.position);

  for (const row of rows) {
    const list = map.get(row.postId) ?? [];
    list.push({
      name: row.name,
      isbn: row.isbn ?? '',
      author: row.author,
      publisher: row.publisher,
    });
    map.set(row.postId, list);
  }

  return map;
}

export async function serializeComments(records: CommentRecord[], viewerId?: string): Promise<ApiComment[]> {
  if (!records.length)
    return [];

  const stats = await getCommentStats(records.map(record => record.id), viewerId);

  return records.map(record => ({
    type: 'comment',
    id: record.id,
    reviewStatus: toReviewStatus(record.state, record.rejectMessage, !!viewerId && record.authorId === viewerId),
    author: toBasicUser(record.author),
    time: record.createdAt.getTime(),
    content: record.content,
    likeCount: stats.get(record.id)?.likeCount ?? 0,
    liked: stats.get(record.id)?.liked ?? false,
  }));
}

async function loadTopComments(postIds: number[], viewerId?: string): Promise<Map<number, ApiComment[]>> {
  const map = new Map<number, ApiComment[]>();
  if (!postIds.length)
    return map;

  const rows = await db.query.comments.findMany({
    where: and(inArray(comments.postId, postIds), eq(comments.state, 'approved')),
    with: {
      author: {
        columns: { uid: true, name: true },
      },
    },
  });
  const serialized = await serializeComments(rows, viewerId);

  rows.forEach((row, index) => {
    const item = serialized[index];
    if (!item)
      return;
    const list = map.get(row.postId) ?? [];
    list.push(item);
    map.set(row.postId, list);
  });

  for (const [postId, list] of map) {
    list.sort((a, b) => b.likeCount - a.likeCount || b.time - a.time);
    map.set(postId, list.slice(0, 5));
  }

  return map;
}

/** 把数据库行序列化为对外 API 的书评基本信息 */
export async function serializeBasicPosts(records: PostRecord[], viewerId?: string): Promise<ApiBasicPost[]> {
  if (!records.length)
    return [];

  const ids = records.map(record => record.id);
  const [books, tags, stats, topComments] = await Promise.all([
    loadBooks(ids),
    loadPostTags(ids),
    getPostStats(ids, viewerId),
    loadTopComments(ids, viewerId),
  ]);

  return records.map((record) => {
    const aggregate = stats.get(record.id) ?? { likeCount: 0, commentCount: 0, liked: false };
    return {
      type: 'post',
      id: record.id,
      reviewStatus: toReviewStatus(record.state, record.rejectMessage, !!viewerId && record.authorId === viewerId),
      title: record.title,
      author: toBasicUser(record.author),
      time: record.createdAt.getTime(),
      category: [record.category],
      book: books.get(record.id) ?? [],
      tags: tags.get(record.id) ?? [],
      preview: makePreview(record.content),
      viewCount: record.viewCount,
      commentCount: aggregate.commentCount,
      likeCount: aggregate.likeCount,
      liked: aggregate.liked,
      comments: topComments.get(record.id) ?? [],
    };
  });
}

/** 把数据库行序列化为对外 API 的书评详情（含完整正文） */
export async function serializePostDetail(record: PostRecord, viewerId?: string): Promise<ApiPost> {
  const [basic] = await serializeBasicPosts([record], viewerId);
  if (!basic)
    throw new Error('Failed to serialize post');

  const { preview: _preview, ...rest } = basic;
  return {
    ...rest,
    content: record.content,
  };
}
