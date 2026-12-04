import { apiAllowedOrigins } from '~~/constants';

/**
 * 对外 API 的 CORS 处理。
 * 只有出现在 constants/apiAllowedOrigins 里的网站才被允许跨域调用；
 * 站内 tRPC（/api/trpc）始终同源，不参与跨域放行。
 */
export default defineEventHandler((event) => {
  const path = event.path.split('?')[0] ?? '';
  if (!path.startsWith('/api/') || path.startsWith('/api/trpc'))
    return;
  
  setResponseHeaders(event, { 'Vary': 'Origin' });

  const origin = getRequestHeader(event, 'Origin');
  if (origin && apiAllowedOrigins.includes(origin)) {
    setResponseHeaders(event, {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
    });
  }

  if (event.method === 'OPTIONS') {
    setResponseStatus(event, 204);
    return '';
  }
});
