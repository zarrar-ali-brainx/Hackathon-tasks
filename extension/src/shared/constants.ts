export const STORAGE_KEYS = {
  RUNTIME: 'fma:runtime',
  SESSIONS: 'fma:sessions',
  EVENTS: 'fma:events',
  SETTINGS: 'fma:settings',
  SCHEDULES: 'fma:schedules',
  WHITELIST: 'fma:whitelist',
  DOMAIN_ANALYTICS: 'fma:domain_analytics',
  SYNC_FALLBACK: 'fma:sync_fallback',
} as const;

export const ALARM_NAMES = {
  NEXT_TRANSITION: 'fma-next-transition',
} as const;

export const SCRIPT_IDS = {
  MAIN_GUARD: 'fma-main-guard',
  ISOLATED_BRIDGE: 'fma-isolated-bridge',
} as const;

export const DEFAULT_SCORING_WEIGHTS = {
  notification: 5,
  permission: 3,
  push: 4,
  overlay: 2,
  distraction: 1,
} as const;

export const MAX_SESSION_HISTORY = 100;
export const EVENT_FLUSH_INTERVAL_MS = 500;
export const EVENT_DEDUPE_WINDOW_MS = 2000;
