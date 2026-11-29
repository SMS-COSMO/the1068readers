import { db } from '../db';

/**
 * 判断文本中是否出现屏蔽词。
 * 中文按子串匹配，英文/数字按整体相等匹配，与原点歌投稿的判定口径保持一致。
 */
export async function containsBlockWords(texts: string[]): Promise<boolean> {
  const joined = texts.filter(Boolean).join(' ');
  const chinese = joined.match(/[\u4E00-\u9FA5]+/g);
  const english = joined.match(/[\da-zA-Z]+/g);
  if (!chinese && !english)
    return false;

  const blockWords = await db.query.blockWords.findMany();
  if (!blockWords.length)
    return false;

  if (chinese?.some(segment => blockWords.some(word => segment.includes(word.word))))
    return true;
  if (english?.some(segment => blockWords.some(word => segment === word.word)))
    return true;
  return false;
}
