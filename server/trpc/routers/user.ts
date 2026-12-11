import type { TPermission } from '~~/types';
import { TRPCError } from '@trpc/server';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { permissionNames } from '~~/constants';
import { db } from '~~/server/db';
import { users } from '~~/server/db/schema';
import { env } from '~~/server/env';
import { parseDuration } from '~~/server/utils/auth';
import { adminProcedure, protectedProcedure, publicProcedure, requirePermission, router } from '../trpc';

/** 过滤掉已下线（如原排歌权限）的历史权限值 */
function sanitizePermissions(permissions: TPermission[]): TPermission[] {
  return permissions.filter(permission => permissionNames.some(item => item.value === permission));
}

export const userRouter = router({
  login: publicProcedure
    .input(z.object({
      id: z.string(),
      password: z.string(),
    }))
    .mutation(async ({ input }) => {
      const seiue = await Seiue.init({
        schoolId: input.id,
        password: input.password,
      });

      if (!seiue)
        throw new TRPCError({ code: 'UNAUTHORIZED', message: '学号或密码错误' });

      let user = await db.query.users.findFirst({
        where: eq(users.id, input.id),
      });

      // auto register
      if (!user) {
        const me = await seiue.me();

        user = (
          await db
            .insert(users)
            .values({
              id: input.id,
              name: me.name,
              permissions: ['login'],
            })
            .returning()
        )[0];
      }

      // make sure registration is successful
      if (!user)
        throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: '登录失败' });

      // banned
      if (!user.permissions.includes('login'))
        throw new TRPCError({ code: 'UNAUTHORIZED', message: '无法登录' });

      const accessToken = await produceAccessToken(user.id);
      const expiresAt = new Date(Date.now() + parseDuration(env.TOKEN_EXPIRATION_TIME));
      return {
        ...user,
        permissions: sanitizePermissions(user.permissions),
        accessToken,
        expiresAt: expiresAt.toString(),
      };
    }),

  generatePhoneCode: publicProcedure
    .input(z.object({
      phone: z.string().min(1).max(30),
    }))
    .mutation(async ({ input }) => {
      const res = await Seiue.generatePhoneCode(input.phone);
      if (!res.ok)
        throw new TRPCError({ code: 'BAD_REQUEST', message: res.info });
      return res;
    }),

  phoneLogin: publicProcedure
    .input(z.object({
      phone: z.string().min(1).max(30),
      otp: z.array(z.string().length(1)),
      reminderId: z.string(),
    }))
    .mutation(async ({ input }) => {
      const seiue = await Seiue.phoneLogin(input.phone, input.otp.join(''), input.reminderId);
      if (!seiue)
        throw new TRPCError({ code: 'UNAUTHORIZED', message: '验证码错误' });

      const me = await seiue.me();

      if (!me.usin)
        throw new TRPCError({ code: 'UNAUTHORIZED', message: '登录失败' });

      let user = await db.query.users.findFirst({
        where: eq(users.id, me.usin),
      });

      // auto register
      if (!user) {
        user = (
          await db
            .insert(users)
            .values({
              id: me.usin,
              name: me.name,
              permissions: ['login'],
            })
            .returning()
        )[0];
      }

      // make sure registration is successful
      if (!user)
        throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: '登录失败' });

      // banned
      if (!user.permissions.includes('login'))
        throw new TRPCError({ code: 'UNAUTHORIZED', message: '无法登录' });

      const accessToken = await produceAccessToken(user.id);
      const expiresAt = new Date(Date.now() + parseDuration(env.TOKEN_EXPIRATION_TIME));

      return {
        ...user,
        permissions: sanitizePermissions(user.permissions),
        accessToken,
        expiresAt: expiresAt.toString(),
      };
    }),

  tokenValidity: protectedProcedure
    .query(() => { }), // protectedProcedure will check if user is logged in

  list: adminProcedure
    .use(requirePermission(['manageUser']))
    .query(async () => {
      const list = await db.query.users.findMany({
        orderBy: desc(users.createdAt),
        with: {
          posts: {
            columns: {
              id: true,
              title: true,
              category: true,
              state: true,
              createdAt: true,
            },
          },
          comments: {
            columns: {
              id: true,
              postId: true,
              content: true,
              state: true,
              createdAt: true,
            },
          },
        },
      });

      return list.map(user => ({
        ...user,
        permissions: sanitizePermissions(user.permissions),
      }));
    }),

  editPermission: adminProcedure
    .input(z.object({
      id: z.string(),
      permissions: z.enum(['login', 'admin', 'review', 'content', 'manageUser', 'time', 'blockWords']).array(),
    }))
    .use(requirePermission(['manageUser']))
    .mutation(async ({ input }) => {
      await db
        .update(users)
        .set({ permissions: sanitizePermissions(input.permissions) })
        .where(eq(users.id, input.id));
    }),
});
