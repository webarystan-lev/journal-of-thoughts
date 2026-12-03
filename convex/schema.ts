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
    pinned: v.optional(v.boolean()),
  }).index('by_journal', ['journalId']).index('by_created', ['createdAt']),
  pins: defineTable({
    journalId: journalIdValidator,
    question: v.string(),
    answer: v.string(),
    model: v.string(),
    createdAt: v.number(),
  }).index('by_journal', ['journalId']),
});
