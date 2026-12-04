import type { TPermission } from '~~/types';

/**
 * 书评分类预设列表。
 * 全站唯一来源：前端选择器、后端校验、对外 API 文档均从这里取值，修改时只需改这一处。
 */
export const postCategories = [
  '小说',
  '散文',
  '传记',
  '历史',
  '科普',
  '哲学',
  '社科',
  '其他',
] as const;

export type TPostCategory = (typeof postCategories)[number];

/**
 * 允许跨域调用对外 API 的网站列表。
 * 需要放开新的展示站时，在这里追加完整 origin（协议 + 域名 + 端口，不含末尾斜杠）。
 *
 * @example ['https://review.example.com', 'http://localhost:3001']
 */
export const apiAllowedOrigins: string[] = [
  // 读书月展示站（GitHub Pages），登录回跳与对外 API 需要跨域
  'https://yykkxx.github.io',
  // 本地联调：Nuxt 后台
  'https://localhost:3000',
  // 本地联调：读书月静态站（tools/serve.mjs 默认 4173）
  'http://localhost:4173',
  'http://127.0.0.1:4173',
];

export const permissionNames: ({ value: TPermission; label: string; icon: string })[] = [
  { value: 'login', label: '登录', icon: 'lucide:log-in' },
  { value: 'admin', label: '管理', icon: 'lucide:settings-2' },
  { value: 'manageUser', label: '管理用户', icon: 'lucide:user-cog' },
  { value: 'review', label: '审核投稿', icon: 'lucide:clipboard-check' },
  { value: 'time', label: '开放时间', icon: 'lucide:clock' },
  { value: 'blockWords', label: '屏蔽词', icon: 'lucide:ban' },
];

export const breadCrumb: Record<string, string> = {
  'admin': '管理',
  'user': '用户管理',
  'review-post': '书评审核',
  'review-comment': '评论审核',
  'post': '书评管理',
  'time': '开放时间',
  'words': '屏蔽词',
  'stats': '数据统计',
};
