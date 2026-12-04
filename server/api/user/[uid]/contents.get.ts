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

  const query = getQuery(event);
  const page = readPage(query.page, Number.MAX_SAFE_INTEGER);
  /* type 是展示站扩展：只取书评或只取评论。不传时保持「混合按时间倒序」的契约行为。
   * 展示站的「我的投稿」只看书评，混合分页会被评论挤掉旧帖子。 */
  const type = String(query.type ?? '').trim();
  const onlyPosts = type === 'post';
  const onlyComments = type === 'comment';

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

  const postRecords = onlyComments
    ? []
    : await db.query.posts.findMany({
        where: postWhere,
        orderBy: [desc(posts.createdAt), desc(posts.id)],
        limit: take,
        with: {
          author: {
            columns: { uid: true, name: true },
          },
        },
      });

  const commentRecords = onlyPosts
    ? []
    : await db.query.comments.findMany({
        where: commentWhere,
        orderBy: desc(comments.createdAt),
        limit: take,
        with: {
          author: {
            columns: { uid: true, name: true },
          },
        },
      });

  const [postDtos, commentDtos] = await Promise.all([
    serializeBasicPosts(postRecords, viewer?.id),
    serializeComments(commentRecords, viewer?.id),
  ]);

  const merged = [...postDtos, ...commentDtos].sort((a, b) => b.time - a.time);
  return apiOk(merged.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE));
});
