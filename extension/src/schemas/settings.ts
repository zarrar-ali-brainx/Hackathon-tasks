import { z } from 'zod';

export const scoringWeightsSchema = z.object({
  notification: z.number().positive().default(5),
  permission: z.number().positive().default(3),
  push: z.number().positive().default(4),
  overlay: z.number().positive().default(2),
  distraction: z.number().positive().default(1),
});

export const preferencesSchema = z.object({
  scoringWeights: scoringWeightsSchema.default({
    notification: 5,
    permission: 3,
    push: 4,
    overlay: 2,
    distraction: 1,
  }),
  keyboardShortcutEnabled: z.boolean().default(true),
  showSummaryOnEnd: z.boolean().default(true),
  overlayBlockingEnabled: z.boolean().default(false),
  hostPermissionGranted: z.boolean().default(false),
});

export const whitelistEntrySchema = z.object({
  domain: z.string().min(1),
  addedAt: z.string().datetime(),
});

export const scheduleWindowSchema = z.object({
  days: z.array(z.number().int().min(0).max(6)),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
});

export const scheduleSchema = z.object({
  scheduleId: z.string().uuid(),
  name: z.string().min(1),
  enabled: z.boolean().default(true),
  timezone: z.string().default('UTC'),
  windows: z.array(scheduleWindowSchema).default([]),
  pauseUntil: z.string().datetime().optional(),
});

export type ScoringWeights = z.infer<typeof scoringWeightsSchema>;
export type Preferences = z.infer<typeof preferencesSchema>;
export type WhitelistEntry = z.infer<typeof whitelistEntrySchema>;
export type ScheduleWindow = z.infer<typeof scheduleWindowSchema>;
export type Schedule = z.infer<typeof scheduleSchema>;
