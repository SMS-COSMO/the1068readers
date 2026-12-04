import { apiFail, apiOk, getApiViewer } from '~~/server/utils/api';

/**
 * 展示站用的「我是谁」端点（契约外扩展）。
 *
 * 后端登录回跳只把不透明令牌交给展示站，令牌本身解不出身份；
 * 展示站需要知道自己的数字 UID 才能读「我的投稿」，审核台也需要知道
 * 当前账号是否有 review 权限。这里只返回公开身份与权限，不返回令牌。
 *
 * GET /api/me
 *   → { ok:true, data:{ id, uid, name, permissions, role } }
 *   → 401 { ok:false, data:undefined, message:'用户未登录' }
 */
export default defineEventHandler(async (event) => {
  const viewer = await getApiViewer(event);
  if (!viewer)
    return apiFail(event, 401, '用户未登录');

  const permissions = viewer.permissions ?? [];
  const uid = viewer.uid ?? 0;

  setResponseHeader(event, 'cache-control', 'no-store');
  return apiOk({
    id: uid,
    uid,
    name: viewer.name ?? '',
    permissions,
    role: permissions.includes('review') ? 'reviewer' : 'reader',
  });
});
