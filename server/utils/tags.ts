import { eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db';
import { postTags, tags } from '../db/schema';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * 批量读取书评标签。
 * 返回的 Map 保持投稿时的标签顺序；没有标签的书评不会出现在结果里。
 */
export async function loadPostTags(postIds: number[]): Promise<Map<number, string[]>> {
  const map = new Map<number, string[]>();
  if (!postIds.length)
    return map;

  const rows = await db
    .select({ postId: postTags.postId, name: tags.name, position: postTags.position })
    .from(postTags)
    .innerJoin(tags, eq(postTags.tagId, tags.id))
    .where(inArray(postTags.postId, postIds))
    .orderBy(postTags.postId, postTags.position);

  for (const row of rows) {
    const list = map.get(row.postId) ?? [];
    list.push(row.name);
    map.set(row.postId, list);
  }

  return map;
}

/**
 * 整体替换一篇书评的标签关联。
 * 标签名已在校验层统一小写并去重；词表中的同名标签会被复用而不是重复插入，
 * 词表本身不随书评删除而清理，便于后续按标签聚合。
 */
export async function savePostTags(tx: Tx, postId: number, names: string[]): Promise<void> {
  const unique = [...new Set(names)];

  await tx.delete(postTags).where(eq(postTags.postId, postId));
  if (!unique.length)
    return;

  const existing = await tx
    .insert(tags)
    .values(unique.map(name => ({ name })))
    .onConflictDoUpdate({
      target: tags.name,
      set: { name: sql`excluded.name` },
    })
    .returning({ id: tags.id, name: tags.name });

  const idByName = new Map(existing.map(row => [row.name, row.id]));
  const links = unique.flatMap((name, position) => {
    const tagId = idByName.get(name);
    return tagId === undefined ? [] : [{ postId, tagId, position }];
  });

  if (links.length)
    await tx.insert(postTags).values(links);
}
