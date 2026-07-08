import { z } from 'zod';
import { DEFAULT_IDLE_THRESHOLD_MS, DEFAULT_MIN_TAB_AGE_MS, MIN_UNDO_WINDOW_MS } from '@/shared/constants';

export const settingsSchema = z.object({
  /** How long a tab must go unfocused before it's eligible to be scored as "stale". */
  idleThresholdMs: z.number().int().positive().default(DEFAULT_IDLE_THRESHOLD_MS),
  /** Grace period: tabs younger than this are never scored and never grouped as duplicates. */
  minTabAgeMs: z.number().int().nonnegative().default(DEFAULT_MIN_TAB_AGE_MS),
  /** How long the undo affordance stays available after a cleanup. Floored at MIN_UNDO_WINDOW_MS
   *  because chrome.alarms cannot reliably fire faster than that. */
  undoWindowMs: z.number().int().min(MIN_UNDO_WINDOW_MS).default(MIN_UNDO_WINDOW_MS),
  duplicateDetectionEnabled: z.boolean().default(true),
  badgeEnabled: z.boolean().default(true),
});
export type Settings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: Settings = settingsSchema.parse({});
