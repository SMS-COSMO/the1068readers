import { and, eq } from 'drizzle-orm';
import { db } from '~~/server/db';
import { postLikes, posts } from '~~/server/db/schema';
import { apiFail, apiOk, getApiViewer, readId } from '~~/server/utils/api';

export default defineEventHandler(async (event) => {
  const pid = readId(getRouterParam(event, 'pid'));
  if (!pid)
    return apiFail(event, 400, '参数错误');

  const viewer = await getApiViewer(event);
  if (!viewer)
    return apiFail(event, 401, '用户未登录');

  const post = await db.query.posts.findFirst({
    where: and(eq(posts.id, pid), eq(posts.state, 'approved')),
    columns: { id: true },
  });
  if (!post)
    return apiFail(event, 404, '书评不存在');

  // 重复点赞视为成功，不重复计数
  await db
    .insert(postLikes)
    .values({ postId: pid, userId: viewer.id })
    .onConflictDoNothing();

  return apiOk(undefined);
});
