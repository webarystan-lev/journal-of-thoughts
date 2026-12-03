import { mutation, query } from './_generated/server';
import { v } from 'convex/values';
import { journalIdValidator } from './schema';

export const list = query({
  args: { journalId: journalIdValidator },
  handler: async (ctx, args) => {
    const pins = await ctx.db
      .query('pins')
      .withIndex('by_journal', (q) => q.eq('journalId', args.journalId))
      .collect();
    return pins.sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const add = mutation({
  args: {
    journalId: journalIdValidator,
    question: v.string(),
    answer: v.string(),
    model: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('pins')
      .withIndex('by_journal', (q) => q.eq('journalId', args.journalId))
      .collect();
    const dup = existing.find((p) => p.question === args.question && p.answer === args.answer);
    if (dup) return dup._id;
    return await ctx.db.insert('pins', { ...args, createdAt: Date.now() });
  },
});

export const remove = mutation({
  args: { id: v.id('pins') },
  handler: async (ctx, args) => {
    await ctx.db.delete(args.id);
  },
});
