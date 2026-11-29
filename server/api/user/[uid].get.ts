import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '~~/server/db';
import { commentLikes, comments, postLikes, posts, users } from '~~/server/db/schema';
import { apiFail, apiOk, getApiViewer, readId } from '~~/server/utils/api';
import { serializeBasicPosts } from '~~/server/utils/content';

export default defineEventHandler(async (event) => {
  const uid = readId(getRouterParam(event, 'uid'));
  if (!uid)
    return apiFail(event, 400, '参数错误');

  const user = await db.query.users.findFirst({
    where: eq(users.uid, uid),
  });
  if (!user)
    return apiFail(event, 404, '用户不存在');

  const viewer = await getApiViewer(event);

  const [postCountRow, commentCountRow, postLikeRow, commentLikeRow] = await Promise.all([
    db
      .select({ value: sql<number>`count(*)`.mapWith(Number) })
      .from(posts)
      .where(and(eq(posts.authorId, user.id), eq(posts.state, 'approved'))),
    db
      .select({ value: sql<number>`count(*)`.mapWith(Number) })
      .from(comments)
      .where(and(eq(comments.authorId, user.id), eq(comments.state, 'approved'))),
    db
      .select({ value: sql<number>`count(*)`.mapWith(Number) })
      .from(postLikes)
      .innerJoin(posts, eq(postLikes.postId, posts.id))
      .where(and(eq(posts.authorId, user.id), eq(posts.state, 'approved'))),
    db
      .select({ value: sql<number>`count(*)`.mapWith(Number) })
      .from(commentLikes)
      .innerJoin(comments, eq(commentLikes.commentId, comments.id))
      .where(and(eq(comments.authorId, user.id), eq(comments.state, 'approved'))),
  ]);

  const records = await db.query.posts.findMany({
    where: and(eq(posts.authorId, user.id), eq(posts.state, 'approved')),
    orderBy: [desc(posts.createdAt), desc(posts.id)],
    limit: 5,
    with: {
      author: {
        columns: { uid: true, name: true },
      },
    },
  });

  return apiOk({
    id: user.uid ?? uid,
    name: user.name ?? '',
    postCount: postCountRow?.[0]?.value ?? 0,
    commentCount: commentCountRow?.[0]?.value ?? 0,
    likeCount: (postLikeRow?.[0]?.value ?? 0) + (commentLikeRow?.[0]?.value ?? 0),
    posts: await serializeBasicPosts(records, viewer?.id),
  });
});
