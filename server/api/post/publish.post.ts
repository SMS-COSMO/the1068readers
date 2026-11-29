import { eq } from 'drizzle-orm';
import { postFormSchema } from '~~/constants/validation';
import { db } from '~~/server/db';
import { posts } from '~~/server/db/schema';
import { apiFail, apiOk, getApiViewer } from '~~/server/utils/api';
import { serializeBasicPosts } from '~~/server/utils/content';
import { containsBlockWords } from '~~/server/utils/moderation';
import { createPost, postTextFields } from '~~/server/utils/post-service';
import { fitsInTime } from '~~/server/utils/time-window';

export default defineEventHandler(async (event) => {
  const viewer = await getApiViewer(event);
  if (!viewer)
    return apiFail(event, 401, '用户未登录');

  const body = await readBody(event);
  const parsed = postFormSchema.safeParse(body);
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
