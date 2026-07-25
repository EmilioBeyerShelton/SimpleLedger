// The canonical SQLite schema for LedgerData — six tables, expressed as a
// Drizzle `sqliteTable` schema rather than raw DDL strings. This is what
// `drizzle-kit generate` reads to produce versioned migration files (see
// drizzle.config.ts, ./drizzle/*.sql), and what every platform's
// `createDrizzleDb()` (drizzleExecutor.ts) query-builder instance is
// created against. It replaced the old hand-written
// CREATE_TABLE_STATEMENTS in schema.ts (deleted) — every adapter now
// applies the schema via `runMigrations()` (see migrations/runner.ts)
// against the SQL this file generates, instead of running DDL directly.
//
// Column-shape notes carried over from schema.ts (see that file for the
// full rationale on each):
//  - `groups.members` and `transactions.tags` are JSON-text columns, not
//    their own tables — plain labels with no attributes of their own.
//  - `splits` IS its own table (one row per member per group_transaction).
//  - `settings` is a single-row-per-key table so it can grow without a
//    schema migration.
//  - `transactions.photo` is nullable TEXT (a compressed data URL), not a
//    BLOB, to keep the wire format identical across every adapter
//    boundary.
//  - Every `id`/`*_id` integer column is `INTEGER PRIMARY KEY` *without*
//    Drizzle's `{ autoIncrement: true }` — ids are app-assigned (see
//    src/business/shared/nextId.ts), not database-generated, same as the
//    plain `INTEGER PRIMARY KEY` in schema.ts today (SQLite's rowid alias
//    accepts an explicit value on INSERT either way).
import { sqliteTable, text, integer, real, index } from 'drizzle-orm/sqlite-core';

export const accounts = sqliteTable('accounts', {
  id: text('id').primaryKey(),
  title: text('title').notNull()
});

export const transactions = sqliteTable(
  'transactions',
  {
    id: integer('id').primaryKey(),
    date: text('date').notNull(),
    title: text('title').notNull(),
    amount: real('amount').notNull(),
    fromAccount: text('from_account')
      .notNull()
      .references(() => accounts.id),
    toAccount: text('to_account')
      .notNull()
      .references(() => accounts.id),
    photo: text('photo'),
    tags: text('tags'),
    status: text('status')
  },
  table => [
    index('idx_transactions_from').on(table.fromAccount),
    index('idx_transactions_to').on(table.toAccount),
    index('idx_transactions_date').on(table.date)
  ]
);

export const groups = sqliteTable('groups', {
  id: integer('id').primaryKey(),
  name: text('name').notNull(),
  members: text('members').notNull(),
  budget: real('budget')
});

export const groupTransactions = sqliteTable(
  'group_transactions',
  {
    id: integer('id').primaryKey(),
    groupId: integer('group_id')
      .notNull()
      .references(() => groups.id),
    transactionId: integer('transaction_id')
      .notNull()
      .references(() => transactions.id)
  },
  table => [
    index('idx_group_transactions_group').on(table.groupId),
    index('idx_group_transactions_tx').on(table.transactionId)
  ]
);

export const splits = sqliteTable(
  'splits',
  {
    groupTransactionId: integer('group_transaction_id')
      .notNull()
      .references(() => groupTransactions.id),
    member: text('member').notNull(),
    amount: real('amount').notNull()
  },
  table => [index('idx_splits_gtx').on(table.groupTransactionId)]
);

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value')
});
