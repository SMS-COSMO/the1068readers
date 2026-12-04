/* ==========================================================================
 * 百度百科检索代理（只读公开页面，无任何私有凭据）
 *
 * 背景：读书月展示站（GitHub Pages）是纯静态站点，浏览器直连百度百科会被
 * CORS 与人机验证挡住，所以由后端做一层只读代理。这里只搬了原来 Cloudflare
 * Pages Function 的逻辑（functions/api/book.js），关键词检索仍然只用百度百科：
 *
 *   1) /api/search            —— 老的 JSON 检索接口
 *   2) /api/openapi/BaikeLemmaCardApi —— 词条名片（JSON，最稳的一层）
 *   3) /item/<q> 与 /wapbaike/item/<q> —— 词条页 HTML 兜底
 *
 * 结果统一成：
 *   成功 { ok:true, q, items:[{title,summary,url,hasEntry}], source:'baike', via, cache? }
 *   失败 { ok:false, reason:'blocked'|'timeout'|'empty', message, q }
 *
 * 超时：整条链共用 6 秒预算；同一实例内成功结果缓存 10 分钟。
 * ========================================================================== */

export interface BaikeItem {
  title: string;
  summary: string;
  url: string;
  hasEntry: true;
}

export interface BaikeSuccess {
  ok: true;
  q: string;
  items: BaikeItem[];
  source: 'baike';
  via: string;
  cache?: boolean;
}

export interface BaikeFailure {
  ok: false;
  reason: 'blocked' | 'timeout' | 'empty';
  message: string;
  q: string;
}

export type BaikeResult = BaikeSuccess | BaikeFailure;

const TIMEOUT_MS = 6000;
const CACHE_TTL = 10 * 60 * 1000;
const CACHE_MAX = 200;
const MAX_ITEMS = 6;
const SUMMARY_MAX = 180;
const Q_MAX = 60;

const UA_DESKTOP
  = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const UA_MOBILE
  = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

const CACHE = new Map<string, { at: number; body: BaikeSuccess }>();

/* ------------------------------------------------------------------ 小工具 */

/** 参数清洗：去控制字符、合并空白，按码点限 60 字。 */
export function cleanBookQuery(raw: unknown): string {
  let s = String(raw == null ? '' : raw);
  // eslint-disable-next-line no-control-regex -- 百科关键词里可能混进控制字符，必须清掉
  s = s.replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028\u2029]/g, ' ');
  s = s.replace(/\s+/g, ' ').trim();
  const chars = Array.from(s);
  if (chars.length > Q_MAX)
    s = chars.slice(0, Q_MAX).join('').trim();
  return s;
}

function clip(text: unknown, max: number): string {
  const t = String(text == null ? '' : text)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!t)
    return '';
  const chars = Array.from(t);
  return chars.length > max ? `${chars.slice(0, max).join('')}…` : t;
}

function decodeEntities(s: unknown): string {
  return String(s == null ? '' : s)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      try {
        return String.fromCodePoint(Number.parseInt(hex, 16));
      } catch {
        return '';
      }
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      try {
        return String.fromCodePoint(Number.parseInt(dec, 10));
      } catch {
        return '';
      }
    })
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, '\'')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function itemUrl(title: unknown, fallback: unknown): string {
  const t = String(title || '').trim();
  if (t)
    return `https://baike.baidu.com/item/${encodeURIComponent(t)}`;
  const f = String(fallback || '').trim();
  if (!f)
    return 'https://baike.baidu.com/';
  return f.replace(/^http:\/\//i, 'https://');
}

function looksBlocked(status: number, body: string): boolean {
  if (status === 403 || status === 412 || status === 429)
    return true;
  if (!body)
    return false;
  const head = String(body).slice(0, 4000);
  return /百度安全验证|安全验证|人机验证|wappass|captcha|请输入验证码/i.test(head);
}

function fetchWithin(url: string, headers: Record<string, string>, deadline: number): Promise<Response> {
  const left = deadline - Date.now();
  if (left <= 0)
    return Promise.reject(Object.assign(new Error('timeout'), { code: 'timeout' }));

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), left);
  return fetch(url, {
    method: 'GET',
    headers,
    redirect: 'follow',
    signal: ctrl.signal,
  }).then((res) => {
    clearTimeout(timer);
    return res;
  }, (err: unknown) => {
    clearTimeout(timer);
    const name = (err as { name?: string } | null)?.name;
    const code = name === 'AbortError' ? 'timeout' : 'network';
    throw Object.assign(new Error(code), { code });
  });
}

async function readBody(res: Response): Promise<string> {
  try {
    return await res.text();
  } catch {
    return '';
  }
}

/* ------------------------------------------------------- 三级：百科检索实现 */

function parseSearchJson(body: string): BaikeItem[] {
  let data: unknown = null;
  try {
    data = JSON.parse(body);
  } catch {
    return [];
  }

  let list: unknown[] = [];
  if (Array.isArray(data)) {
    list = data;
  } else if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    for (const key of ['result', 'data', 'list', 'items', 'lemmaList']) {
      const value = obj[key];
      if (Array.isArray(value)) {
        list = value;
        break;
      }
      if (value && typeof value === 'object' && Array.isArray((value as Record<string, unknown>).list)) {
        list = (value as Record<string, unknown>).list as unknown[];
        break;
      }
    }
  }

  const out: BaikeItem[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object')
      continue;
    const rec = item as Record<string, unknown>;
    const title = rec.lemmaTitle || rec.title || rec.key || rec.name || rec.word || '';
    if (!title)
      continue;
    const summary = rec.lemmaDesc || rec.desc || rec.abstract || rec.summary || rec.content || '';
    const url = rec.lemmaUrl || rec.url || rec.link || '';
    out.push({ title: String(title), summary: String(summary), url: String(url), hasEntry: true });
  }
  return out;
}

function parseLemmaCard(body: string, _q: string): BaikeItem[] {
  let data: unknown = null;
  try {
    data = JSON.parse(body);
  } catch {
    return [];
  }
  if (!data || typeof data !== 'object')
    return [];

  const rec = data as Record<string, unknown>;
  const title = rec.key || rec.title || '';
  if (!title)
    return [];
  const summary = rec.abstract || rec.desc || '';
  return [{ title: String(title), summary: String(summary), url: String(rec.url || ''), hasEntry: true }];
}

function parseItemHtml(body: string, q: string): BaikeItem[] {
  const html = String(body || '');
  if (!html)
    return [];

  const pick = (re: RegExp): string => {
    const m = html.match(re);
    return m ? decodeEntities(m[1] || '') : '';
  };
  const meta = (name: string): string => {
    const a = pick(new RegExp(`<meta[^>]+name=["']${name}["'][^>]*content=["']([^"']*)["']`, 'i'));
    if (a)
      return a;
    return pick(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*name=["']${name}["']`, 'i'));
  };
  const og = (prop: string): string => {
    const a = pick(new RegExp(`<meta[^>]+property=["']${prop}["'][^>]*content=["']([^"']*)["']`, 'i'));
    if (a)
      return a;
    return pick(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*property=["']${prop}["']`, 'i'));
  };

  let title = og('og:title');
  if (!title)
    title = pick(/<title>([^<]*)<\/title>/i).replace(/[_-]\s*百度百科\s*$/i, '').trim();
  if (title.startsWith('百度百科'))
    title = '';

  const summary = meta('description') || og('og:description') || '';
  if (!title && !summary)
    return [];
  return [{ title: title || q, summary, url: '', hasEntry: true }];
}

function normalizeItems(raw: BaikeItem[], _q: string): BaikeItem[] {
  const seen = new Set<string>();
  const out: BaikeItem[] = [];
  for (const item of raw) {
    const title = clip(decodeEntities(item.title), 80);
    if (!title)
      continue;
    const key = title.toLowerCase();
    if (seen.has(key))
      continue;
    seen.add(key);
    out.push({
      title,
      summary: clip(decodeEntities(item.summary), SUMMARY_MAX),
      url: itemUrl(title, item.url),
      hasEntry: true,
    });
  }
  return out.slice(0, MAX_ITEMS);
}

function fail(reason: BaikeFailure['reason'], message: string, q: string): BaikeFailure {
  return { ok: false, reason, message, q: q || '' };
}

/* ------------------------------------------------------------- 主流程 */

async function lookup(q: string, deadline: number): Promise<BaikeResult> {
  const attempts: Array<() => Promise<BaikeItem[]>> = [];
  const blocked = { hit: false };
  const timeouts = { hit: false };
  const confirmed = { empty: false };

  /* 1) 老 JSON 检索接口 */
  attempts.push(async () => {
    const url = `https://baike.baidu.com/api/search?word=${encodeURIComponent(q)}`;
    const res = await fetchWithin(url, { 'user-agent': UA_DESKTOP, 'accept': 'application/json,text/plain,*/*' }, deadline);
    const body = await readBody(res);
    if (looksBlocked(res.status, body)) {
      blocked.hit = true;
      return [];
    }
    if (!res.ok)
      return [];
    const items = parseSearchJson(body);
    if (items.length)
      return items;
    if (/^\s*[[{]/.test(body))
      confirmed.empty = true;
    return [];
  });

  /* 2) 词条名片（JSON，最稳的一层） */
  attempts.push(async () => {
    const url = 'https://baike.baidu.com/api/openapi/BaikeLemmaCardApi'
      + `?scope=103&format=json&appid=379020&bk_length=600&bk_key=${encodeURIComponent(q)}`;
    const res = await fetchWithin(url, { 'user-agent': UA_DESKTOP, 'accept': 'application/json' }, deadline);
    const body = await readBody(res);
    if (looksBlocked(res.status, body)) {
      blocked.hit = true;
      return [];
    }
    if (!res.ok)
      return [];
    const items = parseLemmaCard(body, q);
    if (!items.length && /^\s*\{/.test(body))
      confirmed.empty = true;
    return items;
  });

  /* 3) 词条页 HTML（桌面 UA 可能被拦，再退移动端域） */
  attempts.push(async () => {
    const targets = [
      { url: `https://baike.baidu.com/item/${encodeURIComponent(q)}`, ua: UA_DESKTOP },
      { url: `https://wapbaike.baidu.com/item/${encodeURIComponent(q)}`, ua: UA_MOBILE },
    ];
    for (const target of targets) {
      if (Date.now() >= deadline) {
        timeouts.hit = true;
        break;
      }
      let res: Response;
      try {
        res = await fetchWithin(target.url, { 'user-agent': target.ua, 'accept': 'text/html,application/xhtml+xml' }, deadline);
      } catch (err) {
        if ((err as { code?: string } | null)?.code === 'timeout') {
          timeouts.hit = true;
          break;
        }
        continue;
      }
      const body = await readBody(res);
      if (looksBlocked(res.status, body)) {
        blocked.hit = true;
        continue;
      }
      if (!res.ok)
        continue;
      if (/error\.html|status=404/i.test(body)) {
        confirmed.empty = true;
        continue;
      }
      const items = parseItemHtml(body, q);
      if (items.length)
        return items;
      confirmed.empty = true;
    }
    return [];
  });

  let collected: BaikeItem[] = [];
  let via = '';
  const names = ['search', 'card', 'html'];

  for (let i = 0; i < attempts.length; i += 1) {
    if (Date.now() >= deadline) {
      timeouts.hit = true;
      break;
    }
    let items: BaikeItem[] = [];
    try {
      items = await attempts[i]!();
    } catch (err) {
      if ((err as { code?: string } | null)?.code === 'timeout')
        timeouts.hit = true;
      items = [];
    }
    if (items.length) {
      collected = items;
      via = names[i] ?? '';
      break;
    }
  }

  if (collected.length) {
    const items = normalizeItems(collected, q);
    if (items.length)
      return { ok: true, q, items, source: 'baike', via };
  }

  if (timeouts.hit)
    return fail('timeout', '百科那边一直没回应，可能是网络慢。再试一次。', q);
  if (confirmed.empty)
    return fail('empty', '百科里没找到这个词条。换个书名、作者或 ISBN 试试。', q);
  if (blocked.hit)
    return fail('blocked', '百科暂时查不了（对方要求人机验证）。过一会儿再试一次。', q);
  return fail('empty', '百科里没找到这个词条。换个书名、作者或 ISBN 试试。', q);
}

/* ------------------------------------------------------------------ 入口 */

export async function lookupBaike(q: string): Promise<BaikeResult> {
  const cacheKey = q.toLowerCase();
  const hit = CACHE.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_TTL)
    return { ...hit.body, cache: true };

  const deadline = Date.now() + TIMEOUT_MS;
  let result: BaikeResult;
  try {
    result = await lookup(q, deadline);
  } catch (err) {
    result = fail(
      (err as { code?: string } | null)?.code === 'timeout' ? 'timeout' : 'blocked',
      '百科暂时查不了。过一会儿再试一次。',
      q,
    );
  }

  /* 只缓存成功结果；失败（尤其 blocked）不缓存，免得一次被拦 10 分钟都查不了。 */
  if (result.ok) {
    if (CACHE.size >= CACHE_MAX) {
      const oldest = CACHE.keys().next();
      if (!oldest.done)
        CACHE.delete(oldest.value);
    }
    CACHE.set(cacheKey, { at: Date.now(), body: result });
  }

  return result;
}
