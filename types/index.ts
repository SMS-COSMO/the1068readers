import type { inferRouterInputs, inferRouterOutputs } from '@trpc/server';
import type { AppRouter } from '~~/server/trpc/routers';

export type RouterOutput = inferRouterOutputs<AppRouter>;
export type RouterInput = inferRouterInputs<AppRouter>;

// login: 登录站点；admin: 进入后台；review: 审核书评与评论；content: 内容管理（可改判审核状态）；
// time: 设置开放时间；blockWords: 管理屏蔽词；manageUser: 管理用户
export type TPermission = 'login' | 'admin' | 'review' | 'content' | 'time' | 'blockWords' | 'manageUser';

export type TPostState = 'pending' | 'approved' | 'rejected' | 'force_rejected';

/** 首页数据看板中的一条书评投稿 */
export interface TSubmissionPost {
  type: 'post';
  id: number;
  title: string;
  state: TPostState;
  reason?: string | null;
  time: number;
  tags: string[];
  commentCount: number;
  likeCount: number;
}

/** 首页数据看板中的一条评论投稿 */
export interface TSubmissionComment {
  type: 'comment';
  id: number;
  postId: number;
  postTitle: string;
  content: string;
  state: TPostState;
  reason?: string | null;
  time: number;
  likeCount: number;
}

export type TSubmission = TSubmissionPost | TSubmissionComment;

// Seiue
export interface TCredentials { schoolId: string; password: string };
export interface TDirectCredentials { accessToken: string; activeReflectionId: number }
export interface TSeiueAuthResponse {
  token_type: 'bearer';
  expires_in: number;
  access_token: string;
  active_reflection_id: number;
};

// https://open.seiue.com/docs/api-users.html
export interface TSeiueUser {
  id?: number; // seiue internal id
  name: string; // name
  usin?: string; // school id
  pinyin: string;
  role: 'teacher' | 'guardian' | 'staff' | 'student' | 'shadow';
  phone?: string;
  status?: 'normal' | 'archived';
  gender?: 'm' | 'f';
}

export interface TSeiueSemester {
  id: number;
  name: string;
  is_current: boolean;
}

export type TSeiueSemesterList = TSeiueSemester[];

export interface TSeiueClass {
  id: number;
  name: string;
  extra_fields: {
    subject_name: string;
  };
}

export type TSeiueClassList = TSeiueClass[];

export interface TSeiueClassMember {
  reflection: {
    id: number;
    admin_classes: string[];
    usin: string;
    name: string;
    grade: {
      id: number;
      name: string;
    };
    graduates_in: {
      id: number;
      name: string;
    };
  };
}

export type TSeiueClassMemberList = TSeiueClassMember[];

export type TSeiueGeneratedPhoneCode = {
  ok: true;
  reminder_id: string;
} | {
  ok: false;
  info: string;
};
