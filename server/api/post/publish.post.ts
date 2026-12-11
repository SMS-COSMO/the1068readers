import { eq } from 'drizzle-orm';
import { submissionBannedMessage } from '~~/constants';
import { db } from '~~/server/db';
import { posts } from '~~/server/db/schema';
import { apiFail, apiOk, getApiViewer, isJsonObject, readJsonBody } from '~~/server/utils/api';
import { serializeBasicPosts } from '~~/server/utils/content';
import { containsBlockWords } from '~~/server/utils/moderation';
import { createPost, postTextFields, publishPostSchema } from '~~/server/utils/post-service';
import { isSubmissionBanned } from '~~/server/utils/submission';
import { fitsInTime } from '~~/server/utils/time-window';

export default defineEventHandler(async (event) => {
  const viewer = await getApiViewer(event);
  if (!viewer)
    return apiFail(event, 401, '用户未登录');

  if (await isSubmissionBanned(viewer.id))
    return apiFail(event, 403, submissionBannedMessage);

  const body = await readJsonBody(event);
  if (!isJsonObject(body))
    return apiFail(event, 400, '请求体必须是 JSON 对象（请设置 Content-Type: application/json）');

  const parsed = publishPostSchema.safeParse(body);
  if (!parsed.success)
    return apiFail(event, 400, parsed.error.issues[0]?.message ?? '请求参数错误');

  if (!(await fitsInTime(new Date())))
    return apiFail(event, 403, '当前不在投稿开放时间内');

  if (await containsBlockWords(postTextFields(parsed.data)))
    return apiFail(event, 400, '投稿包含屏蔽词');

  const id = await createPost(viewer.id, parsed.data);

  const record = await db.query.posts.findFirst({
    where: eq(posts.id, id),
    with: {
      author: {
        columns: { uid: true, name: true },
      },
    },
  });

  const [created] = await serializeBasicPosts(record ? [record] : [], viewer.id);
  return apiOk(created);
});
