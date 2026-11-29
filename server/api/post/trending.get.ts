import { desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '~~/server/db';
import { postLikes, posts } from '~~/server/db/schema';
import { apiOk, getApiViewer, readPage } from '~~/server/utils/api';
import { serializeBasicPosts } from '~~/server/utils/content';

const PAGE_SIZE = 10;

export default defineEventHandler(async (event) => {
  const page = readPage(getQuery(event).page);
  const viewer = await getApiViewer(event);

  // 先按获赞数排序取出当前页的编号，再加载完整数据
  const likeCount = sql`(select count(*) from ${postLikes} where ${postLikes.postId} = ${posts.id})`;

  const ordered = await db
    .select({ id: posts.id })
    .from(posts)
    .where(eq(posts.state, 'approved'))
    .orderBy(desc(likeCount), desc(posts.createdAt), desc(posts.id))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);

  if (!ordered.length)
    return apiOk([]);

  const records = await db.query.posts.findMany({
    where: inArray(posts.id, ordered.map(row => row.id)),
    with: {
      author: {
        columns: { uid: true, name: true },
      },
    },
  });
  const recordMap = new Map(records.map(record => [record.id, record]));

  const sorted: typeof records = [];
  for (const row of ordered) {
    const record = recordMap.get(row.id);
    if (record)
      sorted.push(record);
  }

  return apiOk(await serializeBasicPosts(sorted, viewer?.id));
});
