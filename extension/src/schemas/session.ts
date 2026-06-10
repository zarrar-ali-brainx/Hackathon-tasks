import { z } from 'zod';

export const domainMetricsSchema = z.object({
  notificationAttempts: z.number().int().nonnegative().default(0),
  permissionRequests: z.number().int().nonnegative().default(0),
  pushAttempts: z.number().int().nonnegative().default(0),
  overlayDetections: z.number().int().nonnegative().default(0),
  distractionDetections: z.number().int().nonnegative().default(0),
  totalScore: z.number().nonnegative().default(0),
});

export const focusSessionSchema = z.object({
  sessionId: z.string().uuid(),
  startedAt: z.string().datetime(),
  endedAt: z.string().datetime().optional(),
  durationMs: z.number().nonnegative().optional(),
  blockedCount: z.number().int().nonnegative().default(0),
  distractionScore: z.number().nonnegative().default(0),
  domains: z.record(domainMetricsSchema).default({}),
  source: z.enum(['manual', 'schedule', 'recovered']).default('manual'),
  status: z.enum(['active', 'ended', 'orphaned']).default('active'),
});

export const manualOverrideSchema = z.object({
  type: z.enum(['force_off', 'force_on']),
  until: z.string().datetime().optional(),
});

export const runtimeStateSchema = z.object({
  focusActive: z.boolean().default(false),
  activeSessionId: z.string().uuid().optional(),
  manualOverride: manualOverrideSchema.optional(),
  contentSettingsSnapshot: z
    .object({
      globalSetting: z.enum(['allow', 'block', 'ask']),
    })
    .optional(),
  registeredBlockers: z.array(z.string()).default([]),
  lastHeartbeat: z.string().datetime().optional(),
});

export type DomainMetrics = z.infer<typeof domainMetricsSchema>;
export type FocusSession = z.infer<typeof focusSessionSchema>;
export type ManualOverride = z.infer<typeof manualOverrideSchema>;
export type RuntimeState = z.infer<typeof runtimeStateSchema>;
