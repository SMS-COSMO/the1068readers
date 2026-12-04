export default defineNuxtRouteMiddleware((to) => {
  const userStore = useUserStore();

  // /login 本身不需要登录；/api/ 是给展示站用的 JSON 接口，未匹配到具体
  // 端点时要返回 404，而不是被这里 302 成 /login 的 HTML（展示站会解析失败）。
  if (['/login'].includes(to.path) || to.path.startsWith('/api/'))
    return;

  if (!userStore.isLoggedIn()) {
    return navigateTo('/login');
  }
});
