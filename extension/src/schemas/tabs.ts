import { z } from 'zod';

export const tabRecordSchema = z.object({
  tabId: z.number().int(),
  windowId: z.number().int(),
  url: z.string(),
  title: z.string().default(''),
  pinned: z.boolean().default(false),
  audible: z.boolean().default(false),
  incognito: z.boolean().default(false),
  /** Our own substitute for "tab opened at" — Chrome does not expose tab creation time. */
  firstSeenAt: z.string().datetime(),
  /** Last time this tab was the active tab in its window. Idle time is measured from here. */
  lastActivatedAt: z.string().datetime(),
  /** True when this record was created by reconciling a live scan rather than an onCreated event. */
  ageUnknown: z.boolean().default(false),
});
export type TabRecord = z.infer<typeof tabRecordSchema>;

// Keyed by String(tabId) — chrome.storage values must be plain JSON-serializable objects.
export const tabRecordMapSchema = z.record(z.string(), tabRecordSchema);
export type TabRecordMap = z.infer<typeof tabRecordMapSchema>;
