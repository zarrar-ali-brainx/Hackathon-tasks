import { z } from 'zod';

export const eventCategorySchema = z.enum([
  'notification',
  'permission',
  'push',
  'overlay',
  'distraction',
]);

export const blockedEventSchema = z.object({
  eventId: z.string().uuid(),
  sessionId: z.string().uuid(),
  domain: z.string(),
  tabId: z.number(),
  frameId: z.number().optional(),
  category: eventCategorySchema,
  timestamp: z.string().datetime(),
  metadata: z.record(z.unknown()).optional(),
});

export type EventCategory = z.infer<typeof eventCategorySchema>;
export type BlockedEvent = z.infer<typeof blockedEventSchema>;
