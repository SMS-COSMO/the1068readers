import type { H3Event } from 'h3';
import type { ApiFailure, ApiSuccess } from '~~/types/api';
import type { users } from '../db/schema';
import { getUserFromToken } from './auth';

export type ApiViewer = typeof users.$inferSelect;

export function apiOk<T>(data: T): ApiSuccess<T> {
  return { ok: true, data };
}

export function apiFail(event: H3Event, status: number, message: string): ApiFailure {
  setResponseStatus(event, status);
  return { ok: false, data: undefined, message };
}

/**
 * 解析分页参数，非法值回落到第 1 页，超过上限时夹到上限。
 */
export function readPage(value: unknown, maxPage = 5): number {
  const page = Number(value ?? 1);
  if (!Number.isFinite(page) || page < 1)
    return 1;
  return Math.min(Math.floor(page), maxPage);
}

/**
 * 解析路径上的数字编号，非法时返回 undefined。
 */
export function readId(value: string | undefined): number | undefined {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0)
    return undefined;
  return id;
}

/**
 * 读取 JSON 请求体。
 * 部分客户端发送 JSON 字符串但忘记带 Content-Type: application/json，
 * 此时 readBody 会把原文当字符串返回，这里再做一次解析兜底。
 */
export async function readJsonBody(event: H3Event): Promise<unknown> {
  const body = await readBody(event);
  if (typeof body !== 'string')
    return body;
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}

export function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * 对外 API 的当前用户：优先读 Cookie `client_token`，其次读 `Authorization`。
 * 未携带或令牌无效时返回 undefined（匿名访问）。
 */
export async function getApiViewer(event: H3Event): Promise<ApiViewer | undefined> {
  let token = getCookie(event, 'client_token');
  if (!token) {
    const authorization = getRequestHeader(event, 'Authorization');
    if (authorization)
      token = authorization.replace(/^Bearer\s+/i, '');
  }
  if (!token)
    return undefined;

  const result = await getUserFromToken(token);
  if ('user' in result)
    return result.user;
  return undefined;
}
