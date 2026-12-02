import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export const journalIdValidator = v.union(
  v.literal('short'),
  v.literal('long'),
  v.literal('ai'),
  v.literal('school-of-christ')
);

export default defineSchema({
  entries: defineTable({
    journalId: journalIdValidator,
    date: v.string(),
    body: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index('by_journal', ['journalId']),
});
