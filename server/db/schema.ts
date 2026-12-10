import type { TPermission } from '~~/types';
import { relations } from 'drizzle-orm';
import { boolean, index, integer, json, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  /** 学号（希悦 usin），站内与希悦接口的唯一标识 */
  id: text().primaryKey(),
  /** 对外 API 使用的数字 UID */
  uid: integer().generatedAlwaysAsIdentity().unique(),
  name: text(),
  permissions: json().notNull().$type<TPermission[]>().default(['login']),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const posts = pgTable('posts', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  authorId: text().notNull().references(() => users.id, { onDelete: 'cascade' }),
  title: text().notNull(),
  content: text().notNull(),
  /** 预设分类之一，单值存储；对外 API 以单元素数组返回 */
  category: text().notNull(),
  /** 投稿标签：0–3 个，每个 trim 后 1–12 字；老数据迁移后默认 [] */
  tags: json().$type<string[]>().notNull().default([]),
  state: text({ enum: ['pending', 'approved', 'rejected'] }).notNull().default('pending'),
  rejectMessage: text(),
  viewCount: integer().notNull().default(0),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index('posts_state_created_at_idx').on(table.state, table.createdAt),
  index('posts_author_created_at_idx').on(table.authorId, table.createdAt),
]);

export const postBooks = pgTable('post_books', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  postId: integer().notNull().references(() => posts.id, { onDelete: 'cascade' }),
  name: text().notNull(),
  author: text().notNull(),
  publisher: text().notNull(),
  /** 可选 */
  isbn: text(),
  /** 保持投稿时填写的书籍顺序 */
  position: integer().notNull().default(0),
}, table => [
  index('post_books_post_id_idx').on(table.postId),
]);

export const comments = pgTable('comments', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  postId: integer().notNull().references(() => posts.id, { onDelete: 'cascade' }),
  authorId: text().notNull().references(() => users.id, { onDelete: 'cascade' }),
  content: text().notNull(),
  state: text({ enum: ['pending', 'approved', 'rejected'] }).notNull().default('pending'),
  rejectMessage: text(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index('comments_post_state_created_at_idx').on(table.postId, table.state, table.createdAt),
  index('comments_author_created_at_idx').on(table.authorId, table.createdAt),
]);

export const postLikes = pgTable('post_likes', {
  postId: integer().notNull().references(() => posts.id, { onDelete: 'cascade' }),
  userId: text().notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  primaryKey({ columns: [table.postId, table.userId] }),
  index('post_likes_user_id_idx').on(table.userId),
]);

export const commentLikes = pgTable('comment_likes', {
  commentId: integer().notNull().references(() => comments.id, { onDelete: 'cascade' }),
  userId: text().notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  primaryKey({ columns: [table.commentId, table.userId] }),
  index('comment_likes_user_id_idx').on(table.userId),
]);

export const times = pgTable('times', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: text().notNull(),
  startAt: timestamp({ withTimezone: true }).notNull(),
  endAt: timestamp({ withTimezone: true }).notNull(),
  repeats: boolean().notNull().default(false),
  isActive: boolean().notNull().default(true),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const blockWords = pgTable('block-words', {
  word: text().primaryKey(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const usersRelations = relations(users, ({ many }) => ({
  posts: many(posts),
  comments: many(comments),
  postLikes: many(postLikes),
  commentLikes: many(commentLikes),
}));

export const postsRelations = relations(posts, ({ one, many }) => ({
  author: one(users, {
    fields: [posts.authorId],
    references: [users.id],
  }),
  books: many(postBooks),
  comments: many(comments),
  likes: many(postLikes),
}));

export const postBooksRelations = relations(postBooks, ({ one }) => ({
  post: one(posts, {
    fields: [postBooks.postId],
    references: [posts.id],
  }),
}));

export const commentsRelations = relations(comments, ({ one, many }) => ({
  post: one(posts, {
    fields: [comments.postId],
    references: [posts.id],
  }),
  author: one(users, {
    fields: [comments.authorId],
    references: [users.id],
  }),
  likes: many(commentLikes),
}));

export const postLikesRelations = relations(postLikes, ({ one }) => ({
  post: one(posts, {
    fields: [postLikes.postId],
    references: [posts.id],
  }),
  user: one(users, {
    fields: [postLikes.userId],
    references: [users.id],
  }),
}));

export const commentLikesRelations = relations(commentLikes, ({ one }) => ({
  comment: one(comments, {
    fields: [commentLikes.commentId],
    references: [comments.id],
  }),
  user: one(users, {
    fields: [commentLikes.userId],
    references: [users.id],
  }),
}));
