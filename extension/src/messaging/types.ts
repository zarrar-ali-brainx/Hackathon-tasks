import type { Settings } from '@/schemas/settings';
import type { TabSuggestion } from '@/scoring/types';

export type WindowGroupDTO = {
  windowId: number;
  incognito: boolean;
  focused: boolean;
  label: string;
  tabs: TabSuggestion[];
};

export type SuggestionsData = {
  generatedAt: string;
  windows: WindowGroupDTO[];
};

export type CloseImpactData = {
  willCloseWindowIds: number[];
  willCloseAllOpenWindows: boolean;
};

export type UndoStateData = { active: true; remainingMs: number; closedCount: number } | { active: false };

export type IncognitoInfoData = { allowed: boolean; incognitoWindowCount: number };

export type Message =
  | { type: 'GET_SUGGESTIONS' }
  | { type: 'CHECK_CLOSE_IMPACT'; payload: { tabIds: number[] } }
  | { type: 'CONFIRM_CLEANUP'; payload: { tabIds: number[]; acknowledgedWindowClose: boolean } }
  | { type: 'UNDO_CLEANUP' }
  | { type: 'GET_UNDO_STATE' }
  | { type: 'UNDO_STATE_CHANGED'; payload: UndoStateData }
  | { type: 'GET_SETTINGS' }
  | { type: 'SAVE_SETTINGS'; payload: Settings }
  | { type: 'GET_INCOGNITO_INFO' };

export type MessageResponse<T = unknown> = { success: true; data: T } | { success: false; error: string };
