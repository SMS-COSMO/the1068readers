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

/** 站点名称，浏览器标题等展示品牌的地方统一取这里 */
export const siteName = 'the1068readers';

/**
 * 服务端统一使用的时区。
 * 进程时区、投稿开放时间的星期/时分判断、后台按日统计都按这个时区算，不跟随服务器所在时区。
 */
export const timeZone = 'Asia/Shanghai';

/** 被强制驳回的投稿累计达到该数量后，禁止该用户继续投稿任何内容 */
export const forceRejectLimit = 3;

/** 投稿被禁止时的统一提示文案 */
export const submissionBannedMessage = `存在 ${forceRejectLimit} 篇及以上被强制驳回的投稿，你已被禁止投稿`;

/**
 * 允许跨域调用对外 API 的网站列表。
 * 需要放开新的展示站时，在这里追加完整 origin（协议 + 域名 + 端口，不含末尾斜杠）。
 *
 * @example ['https://review.example.com', 'http://localhost:3001']
 */
export const apiAllowedOrigins: string[] = [
  'https://reading.the1068.pictures', // production: frontend url
  'https://sms-cosmo.github.io', // production: GitHub Pages（SMS-COSMO/the1068reading）
  'https://reading-month.pages.dev', // production: COSMO Reading Month on Cloudflare Pages
  'http://localhost:3000', // test: local nuxt dev server
  'https://yykkxx.github.io', // test: frontend testing url（仓库迁移前的旧地址）
  'http://localhost:4173', // test: local frontend dev server
  'http://127.0.0.1:4173', // test: local frontend dev server（127.0.0.1）
];

export const permissionNames: ({ value: TPermission; label: string; icon: string })[] = [
  { value: 'login', label: '登录', icon: 'lucide:log-in' },
  { value: 'admin', label: '管理', icon: 'lucide:settings-2' },
  { value: 'manageUser', label: '管理用户', icon: 'lucide:user-cog' },
  { value: 'review', label: '审核投稿', icon: 'lucide:clipboard-check' },
  { value: 'content', label: '内容管理', icon: 'lucide:layout-list' },
  { value: 'time', label: '开放时间', icon: 'lucide:clock' },
  { value: 'blockWords', label: '屏蔽词', icon: 'lucide:ban' },
];

export const breadCrumb: Record<string, string> = {
  'admin': '管理',
  'user': '用户管理',
  'review-post': '书评审核',
  'review-comment': '评论审核',
  'content': '内容管理',
  'post': '书评管理',
  'time': '开放时间',
  'words': '屏蔽词',
  'stats': '数据统计',
};
