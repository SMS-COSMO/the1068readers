import { and, eq } from 'drizzle-orm';
import { submissionBannedMessage } from '~~/constants';
import { commentFormSchema } from '~~/constants/validation';
import { db } from '~~/server/db';
import { comments, posts } from '~~/server/db/schema';
import { apiFail, apiOk, getApiViewer, isJsonObject, readId, readJsonBody } from '~~/server/utils/api';
import { serializeComments } from '~~/server/utils/content';
import { containsBlockWords } from '~~/server/utils/moderation';
import { isSubmissionBanned } from '~~/server/utils/submission';

export default defineEventHandler(async (event) => {
  const pid = readId(getRouterParam(event, 'pid'));
  if (!pid)
    return apiFail(event, 400, '参数错误');

  const viewer = await getApiViewer(event);
  if (!viewer)
    return apiFail(event, 401, '用户未登录');

  if (await isSubmissionBanned(viewer.id))
    return apiFail(event, 403, submissionBannedMessage);

  const body = await readJsonBody(event);
  if (!isJsonObject(body))
    return apiFail(event, 400, '请求体必须是 JSON 对象（请设置 Content-Type: application/json）');

  const parsed = commentFormSchema.safeParse(body);
  if (!parsed.success)
    return apiFail(event, 400, parsed.error.issues[0]?.message ?? '请求参数错误');

  const post = await db.query.posts.findFirst({
    where: and(eq(posts.id, pid), eq(posts.state, 'approved')),
    columns: { id: true },
  });
  if (!post)
    return apiFail(event, 404, '书评不存在');

  if (await containsBlockWords([parsed.data.content]))
    return apiFail(event, 400, '投稿包含屏蔽词');

  const [created] = await db
    .insert(comments)
    .values({
      postId: pid,
      authorId: viewer.id,
      content: parsed.data.content,
    })
    .returning({ id: comments.id });

  if (!created)
    return apiFail(event, 500, '评论发布失败');

  const record = await db.query.comments.findFirst({
    where: eq(comments.id, created.id),
    with: {
      author: {
        columns: { uid: true, name: true },
      },
    },
  });

  const [comment] = await serializeComments(record ? [record] : [], viewer.id);
  return apiOk(comment);
});
