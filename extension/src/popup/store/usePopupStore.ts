import { create } from 'zustand';
import { sendMessage } from '@/messaging/MessageBus';
import type { Message, SuggestionsData, UndoStateData, IncognitoInfoData, CloseImpactData } from '@/messaging/types';

type ModalState = { type: 'last-window'; impact: CloseImpactData } | null;

type PopupState = {
  loading: boolean;
  error: string | null;
  suggestions: SuggestionsData | null;
  selectedTabIds: Set<number>;
  undoState: UndoStateData;
  incognitoInfo: IncognitoInfoData | null;
  modal: ModalState;
  restoredMessage: string | null;

  load: () => Promise<void>;
  toggleTab: (tabId: number) => void;
  setWindowSelected: (tabIds: number[], selected: boolean) => void;
  selectAll: () => void;
  selectNone: () => void;
  requestCleanup: () => Promise<void>;
  confirmCleanup: (acknowledgedWindowClose: boolean) => Promise<void>;
  cancelModal: () => void;
  undo: () => Promise<void>;
};

function allTabIds(suggestions: SuggestionsData | null): number[] {
  return suggestions ? suggestions.windows.flatMap((w) => w.tabs.map((t) => t.tabId)) : [];
}

export const usePopupStore = create<PopupState>((set, get) => ({
  loading: true,
  error: null,
  suggestions: null,
  selectedTabIds: new Set(),
  undoState: { active: false },
  incognitoInfo: null,
  modal: null,
  restoredMessage: null,

  load: async () => {
    set({ loading: true, error: null });
    const [suggestionsRes, undoRes, incognitoRes] = await Promise.all([
      sendMessage<SuggestionsData>({ type: 'GET_SUGGESTIONS' }),
      sendMessage<UndoStateData>({ type: 'GET_UNDO_STATE' }),
      sendMessage<IncognitoInfoData>({ type: 'GET_INCOGNITO_INFO' }),
    ]);

    if (!suggestionsRes.success) {
      set({ loading: false, error: suggestionsRes.error });
      return;
    }

    set({
      loading: false,
      suggestions: suggestionsRes.data,
      selectedTabIds: new Set(allTabIds(suggestionsRes.data)),
      undoState: undoRes.success ? undoRes.data : { active: false },
      incognitoInfo: incognitoRes.success ? incognitoRes.data : null,
    });
  },

  toggleTab: (tabId) => {
    const next = new Set(get().selectedTabIds);
    if (next.has(tabId)) next.delete(tabId);
    else next.add(tabId);
    set({ selectedTabIds: next });
  },

  setWindowSelected: (tabIds, selected) => {
    const next = new Set(get().selectedTabIds);
    for (const id of tabIds) {
      if (selected) next.add(id);
      else next.delete(id);
    }
    set({ selectedTabIds: next });
  },

  selectAll: () => set({ selectedTabIds: new Set(allTabIds(get().suggestions)) }),
  selectNone: () => set({ selectedTabIds: new Set() }),

  requestCleanup: async () => {
    const tabIds = [...get().selectedTabIds];
    if (tabIds.length === 0) return;
    const impactRes = await sendMessage<CloseImpactData>({ type: 'CHECK_CLOSE_IMPACT', payload: { tabIds } });
    if (impactRes.success && impactRes.data.willCloseWindowIds.length > 0) {
      set({ modal: { type: 'last-window', impact: impactRes.data } });
      return;
    }
    await get().confirmCleanup(false);
  },

  confirmCleanup: async (acknowledgedWindowClose) => {
    const tabIds = [...get().selectedTabIds];
    set({ modal: null });
    const res = await sendMessage<{ closedCount: number }>({
      type: 'CONFIRM_CLEANUP',
      payload: { tabIds, acknowledgedWindowClose },
    });
    if (!res.success) {
      set({ error: res.error });
      return;
    }
    const undoRes = await sendMessage<UndoStateData>({ type: 'GET_UNDO_STATE' });
    set({
      suggestions: null,
      selectedTabIds: new Set(),
      undoState: undoRes.success ? undoRes.data : { active: false },
      restoredMessage: null,
    });
  },

  cancelModal: () => set({ modal: null }),

  undo: async () => {
    const res = await sendMessage<{ restoredCount: number }>({ type: 'UNDO_CLEANUP' });
    if (!res.success) {
      set({ error: res.error, undoState: { active: false } });
      return;
    }
    set({
      undoState: { active: false },
      restoredMessage: `Restored ${res.data.restoredCount} tab${res.data.restoredCount === 1 ? '' : 's'}.`,
    });
    await get().load();
  },
}));

// Keep the popup's undo state in sync even if it changes from elsewhere (e.g. the undo
// notification button) while the popup happens to be open.
chrome.runtime.onMessage.addListener((message: Message) => {
  if (message.type === 'UNDO_STATE_CHANGED') {
    usePopupStore.setState({ undoState: message.payload });
  }
});
