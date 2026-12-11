/**
 * 对外展示站 API 的响应类型，与提供给前端开发者的接口文档保持一致。
 */

export interface ApiBasicUser {
  id: number;
  name: string;
}

export interface ApiBook {
  name: string;
  isbn: string;
  author: string;
  publisher: string;
}

export interface ApiReviewStatus {
  pending: boolean;
  approved?: boolean;
  reason?: string;
}

export interface ApiBasicPost {
  type: 'post';
  id: number;
  reviewStatus: ApiReviewStatus;
  title: string;
  author: ApiBasicUser;
  time: number;
  category: string[];
  book: ApiBook[];
  /** 自定义标签，已统一小写 */
  tags: string[];
  preview: string;
  viewCount: number;
  commentCount: number;
  likeCount: number;
  liked: boolean;
  comments: ApiComment[];
}

export interface ApiComment {
  type: 'comment';
  id: number;
  reviewStatus: ApiReviewStatus;
  author: ApiBasicUser;
  time: number;
  content: string;
  likeCount: number;
  liked: boolean;
}

/** 书评详情：不返回 preview，改为返回完整 content。 */
export interface ApiPost extends Omit<ApiBasicPost, 'preview'> {
  preview?: undefined;
  content: string;
}

export type ApiContent = ApiBasicPost | ApiComment;

export interface ApiUser extends ApiBasicUser {
  postCount: number;
  commentCount: number;
  likeCount: number;
  posts: ApiBasicPost[];
}

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiFailure {
  ok: false;
  data: undefined;
  message: string;
}
