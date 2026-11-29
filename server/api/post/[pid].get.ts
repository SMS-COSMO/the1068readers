import { eq, sql } from 'drizzle-orm';
import { db } from '~~/server/db';
import { posts } from '~~/server/db/schema';
import { apiFail, apiOk, getApiViewer, readId } from '~~/server/utils/api';
import { serializePostDetail } from '~~/server/utils/content';

export default defineEventHandler(async (event) => {
  const pid = readId(getRouterParam(event, 'pid'));
  if (!pid)
    return apiFail(event, 400, '参数错误');

  const viewer = await getApiViewer(event);

  const record = await db.query.posts.findFirst({
    where: eq(posts.id, pid),
    with: {
      author: {
        columns: { uid: true, name: true },
      },
    },
  });

  // 未通过审核的书评只有作者本人能查看
  if (!record || (record.state !== 'approved' && record.authorId !== viewer?.id))
    return apiFail(event, 404, '书评不存在');

  if (record.state === 'approved') {
    await db
      .update(posts)
      .set({ viewCount: sql`${posts.viewCount} + 1` })
      .where(eq(posts.id, pid));
    record.viewCount += 1;
  }

  return apiOk(await serializePostDetail(record, viewer?.id));
});
