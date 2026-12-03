import { internalMutation, mutation, query } from './_generated/server';
import { v } from 'convex/values';
import { internal } from './_generated/api';
import { journalIdValidator } from './schema';

const RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
const PRUNE_BATCH = 200;

const entryValidator = v.object({
  journalId: journalIdValidator,
  date: v.string(),
  body: v.string(),
});

export const list = query({
  args: { journalId: journalIdValidator },
  handler: async (ctx, args) => {
    const entries = await ctx.db
      .query('entries')
      .withIndex('by_journal', (q) => q.eq('journalId', args.journalId))
      .collect();
    return entries.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  },
});

export const add = mutation({
  args: entryValidator.fields,
  handler: async (ctx, args) => {
    const now = Date.now();
    return await ctx.db.insert('entries', { ...args, createdAt: now, updatedAt: now });
  },
});

export const update = mutation({
  args: {
    id: v.id('entries'),
    date: v.optional(v.string()),
    body: v.optional(v.string()),
    pinned: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { id, ...fields } = args;
    const patch: { date?: string; body?: string; pinned?: boolean; updatedAt: number } = {
      updatedAt: Date.now(),
    };
    if (fields.date !== undefined) patch.date = fields.date;
    if (fields.body !== undefined) patch.body = fields.body;
    if (fields.pinned !== undefined) patch.pinned = fields.pinned;
    await ctx.db.patch(id, patch);
  },
});

export const remove = mutation({
  args: { id: v.id('entries') },
  handler: async (ctx, args) => {
    await ctx.db.delete(args.id);
  },
});

// Одноразовый сид текущих зашитых записей: npx convex run entries:seed
export const seed = mutation({
  args: { entries: v.array(entryValidator) },
  handler: async (ctx, args) => {
    const now = Date.now();
    let inserted = 0;
    for (const entry of args.entries) {
      await ctx.db.insert('entries', { ...entry, createdAt: now, updatedAt: now });
      inserted += 1;
    }
    return inserted;
  },
});

// Ретенция: записи старше 90 дней удаляются. Вызывается cron'ом раз в сутки
// и может быть запущена вручную для разовой чистки.
export const prune = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - RETENTION_MS;
    const stale = await ctx.db
      .query('entries')
      .withIndex('by_created', (q) => q.lt('createdAt', cutoff))
      .filter((q) => q.neq(q.field('pinned'), true))
      .take(PRUNE_BATCH);
    for (const doc of stale) {
      await ctx.db.delete(doc._id);
    }
    if (stale.length === PRUNE_BATCH) {
      await ctx.scheduler.runAfter(0, internal.entries.prune, {});
    }
    return stale.length;
  },
});
