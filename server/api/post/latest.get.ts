import { desc, eq } from 'drizzle-orm';
import { db } from '~~/server/db';
import { posts } from '~~/server/db/schema';
import { apiOk, getApiViewer, readPage } from '~~/server/utils/api';
import { serializeBasicPosts } from '~~/server/utils/content';

const PAGE_SIZE = 10;

export default defineEventHandler(async (event) => {
  const page = readPage(getQuery(event).page);
  const viewer = await getApiViewer(event);

  const records = await db.query.posts.findMany({
    where: eq(posts.state, 'approved'),
    orderBy: [desc(posts.createdAt), desc(posts.id)],
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
    with: {
      author: {
        columns: { uid: true, name: true },
      },
    },
  });

  return apiOk(await serializeBasicPosts(records, viewer?.id));
});
