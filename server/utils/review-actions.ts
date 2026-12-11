import type { TPermission, TPostState } from '~~/types';
import { eq, sql } from 'drizzle-orm';
import { db } from '../db';
import { comments, posts, users } from '../db/schema';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export interface ReviewActor {
  id: string;
  permissions: TPermission[];
}

export interface ApplyReviewStateInput {
  target: 'post' | 'comment';
  id: number;
  state: TPostState;
  /** 驳回与强制驳回为理由，其余状态为 null */
  rejectMessage: string | null;
  /** 改判操作者 */
  actor: ReviewActor;
  /** 是否为「内容管理」改判：需要回退原审核人的审核数量 */
  viaContentManage: boolean;
}

async function changeReviewCount(tx: Tx, userId: string, delta: number): Promise<void> {
  await tx
    .update(users)
    .set({ reviewCount: sql`greatest(${users.reviewCount} + ${delta}, 0)` })
    .where(eq(users.id, userId));
}

/**
 * 统一写入审核状态，并维护「审核人」与「审核数量」。
 *
 * - 状态真实发生变化且操作者具有 review 权限时，操作者审核数量 +1；
 * - 内容管理改判时，原审核人的审核数量 -1（与原审核人相同则不重复扣减）。
 *
 * 返回 false 表示目标内容不存在。
 */
export async function applyReviewState(input: ApplyReviewStateInput): Promise<boolean> {
  return await db.transaction(async (tx) => {
    if (input.target === 'post') {
      const [current] = await tx
        .select({ state: posts.state, reviewedBy: posts.reviewedBy })
        .from(posts)
        .where(eq(posts.id, input.id))
        .limit(1);
      if (!current)
        return false;

      const changed = current.state !== input.state;

      if (input.viaContentManage && current.reviewedBy && current.reviewedBy !== input.actor.id)
        await changeReviewCount(tx, current.reviewedBy, -1);

      await tx
        .update(posts)
        .set({
          state: input.state,
          rejectMessage: input.rejectMessage,
          // 退回审核中等于撤销审核结论，不再保留审核人
          reviewedBy: input.state === 'pending' ? null : input.actor.id,
          updatedAt: new Date(),
        })
        .where(eq(posts.id, input.id));

      if (changed && input.state !== 'pending' && input.actor.permissions.includes('review'))
        await changeReviewCount(tx, input.actor.id, 1);

      return true;
    }

    const [current] = await tx
      .select({ state: comments.state, reviewedBy: comments.reviewedBy })
      .from(comments)
      .where(eq(comments.id, input.id))
      .limit(1);
    if (!current)
      return false;

    const changed = current.state !== input.state;

    if (input.viaContentManage && current.reviewedBy && current.reviewedBy !== input.actor.id)
      await changeReviewCount(tx, current.reviewedBy, -1);

    await tx
      .update(comments)
      .set({
        state: input.state,
        rejectMessage: input.rejectMessage,
        reviewedBy: input.state === 'pending' ? null : input.actor.id,
        updatedAt: new Date(),
      })
      .where(eq(comments.id, input.id));

    if (changed && input.state !== 'pending' && input.actor.permissions.includes('review'))
      await changeReviewCount(tx, input.actor.id, 1);

    return true;
  });
}
