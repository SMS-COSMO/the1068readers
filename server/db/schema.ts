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
  /** 累计审核投稿数量（书评与评论皆计入），被内容管理改判时回退 */
  reviewCount: integer().notNull().default(0),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const posts = pgTable('posts', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  authorId: text().notNull().references(() => users.id, { onDelete: 'cascade' }),
  title: text().notNull(),
  content: text().notNull(),
  /** 预设分类之一，单值存储；对外 API 以单元素数组返回 */
  category: text().notNull(),
  state: text({ enum: ['pending', 'approved', 'rejected', 'force_rejected'] }).notNull().default('pending'),
  rejectMessage: text(),
  /** 最近一次改变审核状态的用户；用户被删除时置空 */
  reviewedBy: text().references(() => users.id, { onDelete: 'set null' }),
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

/**
 * 标签词表：名称统一小写后全站去重，供后续按标签聚合、筛选等功能复用。
 */
export const tags = pgTable('tags', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: text().notNull().unique(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/**
 * 书评与标签的关联表：一篇书评至多 10 个标签，position 保持投稿时的顺序。
 */
export const postTags = pgTable('post_tags', {
  postId: integer().notNull().references(() => posts.id, { onDelete: 'cascade' }),
  tagId: integer().notNull().references(() => tags.id, { onDelete: 'cascade' }),
  position: integer().notNull().default(0),
}, table => [
  primaryKey({ columns: [table.postId, table.tagId] }),
  index('post_tags_tag_id_idx').on(table.tagId),
]);

export const comments = pgTable('comments', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  postId: integer().notNull().references(() => posts.id, { onDelete: 'cascade' }),
  authorId: text().notNull().references(() => users.id, { onDelete: 'cascade' }),
  content: text().notNull(),
  state: text({ enum: ['pending', 'approved', 'rejected', 'force_rejected'] }).notNull().default('pending'),
  rejectMessage: text(),
  /** 最近一次改变审核状态的用户；用户被删除时置空 */
  reviewedBy: text().references(() => users.id, { onDelete: 'set null' }),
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
  posts: many(posts, { relationName: 'posts_author' }),
  comments: many(comments, { relationName: 'comments_author' }),
  reviewedPosts: many(posts, { relationName: 'posts_reviewer' }),
  reviewedComments: many(comments, { relationName: 'comments_reviewer' }),
  postLikes: many(postLikes),
  commentLikes: many(commentLikes),
}));

export const postsRelations = relations(posts, ({ one, many }) => ({
  author: one(users, {
    fields: [posts.authorId],
    references: [users.id],
    relationName: 'posts_author',
  }),
  reviewer: one(users, {
    fields: [posts.reviewedBy],
    references: [users.id],
    relationName: 'posts_reviewer',
  }),
  books: many(postBooks),
  tags: many(postTags),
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
    relationName: 'comments_author',
  }),
  reviewer: one(users, {
    fields: [comments.reviewedBy],
    references: [users.id],
    relationName: 'comments_reviewer',
  }),
  likes: many(commentLikes),
}));

export const tagsRelations = relations(tags, ({ many }) => ({
  posts: many(postTags),
}));

export const postTagsRelations = relations(postTags, ({ one }) => ({
  post: one(posts, {
    fields: [postTags.postId],
    references: [posts.id],
  }),
  tag: one(tags, {
    fields: [postTags.tagId],
    references: [tags.id],
  }),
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
