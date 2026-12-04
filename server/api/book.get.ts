import { cleanBookQuery, lookupBaike } from '~~/server/utils/baike';

/**
 * 读书月展示站的只读百科检索代理（只查百度百科）。
 *
 * GET /api/book?q=<关键词>
 *
 * 返回形状沿用原 Pages Function 的约定，方便展示站直接复用：
 *   { ok:true, q, items, source:'baike', via, cache? }
 *   { ok:false, reason:'blocked'|'timeout'|'empty', message, q }
 *
 * 失败也返回 HTTP 200（带 reason），让前端按原因给不同引导；
 * 只有参数为空时返回 400。这个端点只读公开页面，不需要登录。
 */
export default defineEventHandler(async (event) => {
  const q = cleanBookQuery(getQuery(event).q);
  setResponseHeader(event, 'cache-control', 'no-store');

  if (!q) {
    setResponseStatus(event, 400);
    return { ok: false, reason: 'empty', message: '先输入书名、作者或 ISBN 再查。', q: '' };
  }

  try {
    return await lookupBaike(q);
  } catch {
    return { ok: false, reason: 'blocked', message: '百科暂时查不了。过一会儿再试一次。', q };
  }
});
