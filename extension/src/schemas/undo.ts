import { z } from 'zod';

export const closedTabRecordSchema = z.object({
  /** Original tab id — invalid immediately after close, kept only for debugging/logging. */
  tabId: z.number().int(),
  /** Original window id — used to try to restore into the same window. */
  windowId: z.number().int(),
  url: z.string(),
  title: z.string(),
  /** Position within its window, so restore can rebuild the original order. */
  index: z.number().int(),
  pinned: z.boolean(),
  incognito: z.boolean(),
});
export type ClosedTabRecord = z.infer<typeof closedTabRecordSchema>;

export const undoSnapshotSchema = z.object({
  snapshotId: z.string().uuid(),
  createdAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
  closedTabs: z.array(closedTabRecordSchema),
  /** Windows that became empty and closed as a side effect of this cleanup. */
  closedWindowIds: z.array(z.number().int()).default([]),
  notificationId: z.string().optional(),
});
export type UndoSnapshot = z.infer<typeof undoSnapshotSchema>;
