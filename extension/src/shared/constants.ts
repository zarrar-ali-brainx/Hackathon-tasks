export const STORAGE_KEYS = {
  TABS: 'thc:tabs',
  SETTINGS: 'thc:settings',
  UNDO: 'thc:undo',
} as const;

export const ALARM_NAMES = {
  BADGE_REFRESH: 'thc:badge-refresh',
  UNDO_EXPIRY: 'thc:undo-expiry',
} as const;

export const MIN_UNDO_WINDOW_MS = 60_000;
export const DEFAULT_IDLE_THRESHOLD_MS = 1000 * 60 * 60 * 72; // 3 days
export const DEFAULT_MIN_TAB_AGE_MS = 1000 * 60 * 10; // 10 minutes
export const DUPLICATE_SCORE_BONUS = 40;
export const BADGE_REFRESH_PERIOD_MINUTES = 1;
