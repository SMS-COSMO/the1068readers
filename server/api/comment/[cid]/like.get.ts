import { and, eq } from 'drizzle-orm';
import { db } from '~~/server/db';
import { commentLikes, comments } from '~~/server/db/schema';
import { apiFail, apiOk, getApiViewer, readId } from '~~/server/utils/api';

export default defineEventHandler(async (event) => {
  const cid = readId(getRouterParam(event, 'cid'));
  if (!cid)
    return apiFail(event, 400, '参数错误');

  const viewer = await getApiViewer(event);
  if (!viewer)
    return apiFail(event, 401, '用户未登录');

  const comment = await db.query.comments.findFirst({
    where: and(eq(comments.id, cid), eq(comments.state, 'approved')),
    columns: { id: true },
  });
  if (!comment)
    return apiFail(event, 404, '评论不存在');

  await db
    .insert(commentLikes)
    .values({ commentId: cid, userId: viewer.id })
    .onConflictDoNothing();

  return apiOk(undefined);
});
