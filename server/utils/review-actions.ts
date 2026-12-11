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
 * 审核数量按“这篇内容当前归属哪个审核人”记账，状态变化时整体转移：
 * - 内容原来有审核人、改判后不再归他（换了人或退回审核中）→ 原审核人 -1；
 * - 改判后有新的审核人（非审核中）且操作者具有 review 权限 → 新审核人 +1；
 * - 同一个人改自己审核过的内容（例如审核完自己的稿件再去内容管理改判）净变化为 0，
 *   不会每改一次就涨一次；
 * - 状态没有变化时不改审核人，也不动审核数量。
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
      // 退回审核中等于撤销审核结论，此时内容没有审核人
      const nextReviewer = input.state === 'pending' ? null : input.actor.id;

      if (changed) {
        // 原审核人不再拥有这篇内容时，扣掉他的计数
        if (current.reviewedBy && current.reviewedBy !== nextReviewer)
          await changeReviewCount(tx, current.reviewedBy, -1);

        // 新的审核人接手，且他自己还没拿过这篇内容的计数时才 +1
        if (nextReviewer && current.reviewedBy !== nextReviewer && input.actor.permissions.includes('review'))
          await changeReviewCount(tx, nextReviewer, 1);
      }

      await tx
        .update(posts)
        .set({
          state: input.state,
          rejectMessage: input.rejectMessage,
          ...(changed ? { reviewedBy: nextReviewer } : {}),
          updatedAt: new Date(),
        })
        .where(eq(posts.id, input.id));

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
    // 退回审核中等于撤销审核结论，此时内容没有审核人
    const nextReviewer = input.state === 'pending' ? null : input.actor.id;

    if (changed) {
      // 原审核人不再拥有这条评论时，扣掉他的计数
      if (current.reviewedBy && current.reviewedBy !== nextReviewer)
        await changeReviewCount(tx, current.reviewedBy, -1);

      // 新的审核人接手，且他自己还没拿过这条评论的计数时才 +1
      if (nextReviewer && current.reviewedBy !== nextReviewer && input.actor.permissions.includes('review'))
        await changeReviewCount(tx, nextReviewer, 1);
    }

    await tx
      .update(comments)
      .set({
        state: input.state,
        rejectMessage: input.rejectMessage,
        ...(changed ? { reviewedBy: nextReviewer } : {}),
        updatedAt: new Date(),
      })
      .where(eq(comments.id, input.id));

    return true;
  });
}
