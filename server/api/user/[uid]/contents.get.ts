import { and, desc, eq } from 'drizzle-orm';
import { db } from '~~/server/db';
import { comments, posts, users } from '~~/server/db/schema';
import { apiFail, apiOk, getApiViewer, readId, readPage } from '~~/server/utils/api';
import { serializeBasicPosts, serializeComments } from '~~/server/utils/content';

const PAGE_SIZE = 10;

export default defineEventHandler(async (event) => {
  const uid = readId(getRouterParam(event, 'uid'));
  if (!uid)
    return apiFail(event, 400, '参数错误');

  const page = readPage(getQuery(event).page, Number.MAX_SAFE_INTEGER);

  const user = await db.query.users.findFirst({
    where: eq(users.uid, uid),
  });
  if (!user)
    return apiFail(event, 404, '用户不存在');

  const viewer = await getApiViewer(event);
  const isSelf = viewer?.id === user.id;
  const take = page * PAGE_SIZE;

  // 他人只能看到审核通过的内容，本人可以看到自己全部投稿
  const postWhere = isSelf
    ? eq(posts.authorId, user.id)
    : and(eq(posts.authorId, user.id), eq(posts.state, 'approved'));
  const commentWhere = isSelf
    ? eq(comments.authorId, user.id)
    : and(eq(comments.authorId, user.id), eq(comments.state, 'approved'));

  const [postRecords, commentRecords] = await Promise.all([
    db.query.posts.findMany({
      where: postWhere,
      orderBy: [desc(posts.createdAt), desc(posts.id)],
      limit: take,
      with: {
        author: {
          columns: { uid: true, name: true },
        },
      },
    }),
    db.query.comments.findMany({
      where: commentWhere,
      orderBy: desc(comments.createdAt),
      limit: take,
      with: {
        author: {
          columns: { uid: true, name: true },
        },
      },
    }),
  ]);

  const [postDtos, commentDtos] = await Promise.all([
    serializeBasicPosts(postRecords, viewer?.id),
    serializeComments(commentRecords, viewer?.id),
  ]);

  const merged = [...postDtos, ...commentDtos].sort((a, b) => b.time - a.time);
  return apiOk(merged.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE));
});
