import { mutation, query } from './_generated/server';
import { v } from 'convex/values';
import { journalIdValidator } from './schema';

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
    date: v.string(),
    body: v.string(),
  },
  handler: async (ctx, args) => {
    const { id, ...fields } = args;
    await ctx.db.patch(id, { ...fields, updatedAt: Date.now() });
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
