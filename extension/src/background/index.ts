import { ScriptInjectionBlocker } from '@/blocking/ScriptInjectionBlocker';
import { focusController } from '@/focus/FocusController';
import { onMessage } from '@/messaging/MessageBus';
import type { Message, MessageResponse } from '@/messaging/types';
import { sessionRepository } from '@/storage/SessionRepository';
import { settingsRepository } from '@/storage/SettingsRepository';
import { schedulerService } from '@/scheduler/SchedulerService';
import { extractDomain } from '@/shared/domain';
import type { EventCategory } from '@/schemas/events';

async function handleMessage(
  message: Message,
  sender: chrome.runtime.MessageSender,
): Promise<MessageResponse> {
  switch (message.type) {
    case 'FOCUS_TOGGLE': {
      const state = await focusController.toggleFocus();
      return { success: true, data: state };
    }
    case 'FOCUS_GET_STATE': {
      const state = await focusController.getFocusState();
      return { success: true, data: state };
    }
    case 'BLOCKED_EVENT': {
      const tabId = sender.tab?.id ?? message.payload.tabId;
      const url = message.payload.url ?? sender.tab?.url;
      const domain = url ? extractDomain(url) : message.payload.domain;
      await focusController.recordBlockedEvent({
        ...message.payload,
        tabId,
        domain,
        category: message.payload.category as EventCategory,
        url,
      });
      return { success: true, data: null };
    }
    case 'REQUEST_HOST_PERMISSION': {
      const granted = await chrome.permissions.request({ origins: ['<all_urls>'] });
      if (granted) {
        const prefs = await settingsRepository.getPreferences();
        await settingsRepository.savePreferences({ ...prefs, hostPermissionGranted: true });
      }
      return { success: true, data: { granted } };
    }
    case 'PREFERENCES_UPDATED': {
      await settingsRepository.savePreferences(message.payload);
      return { success: true, data: message.payload };
    }
    case 'SCHEDULE_UPDATED': {
      await settingsRepository.saveSchedules(message.payload);
      await schedulerService.reschedule();
      return { success: true, data: message.payload };
    }
    case 'WHITELIST_UPDATED': {
      await settingsRepository.saveWhitelist(message.payload);
      return { success: true, data: message.payload };
    }
    case 'GET_SESSION': {
      const session = await sessionRepository.getSession(message.payload.sessionId);
      return { success: true, data: session };
    }
    case 'GET_SESSION_HISTORY': {
      const sessions = await sessionRepository.getAllSessions();
      return { success: true, data: sessions };
    }
    case 'GET_SCHEDULES': {
      const schedules = await settingsRepository.getSchedules();
      return { success: true, data: schedules };
    }
    case 'GET_WHITELIST': {
      const whitelist = await settingsRepository.getWhitelist();
      return { success: true, data: whitelist };
    }
    default:
      return { success: false, error: 'Unknown message type' };
  }
}

chrome.runtime.onInstalled.addListener(() => {
  void focusController.initialize();
});

chrome.runtime.onStartup.addListener(() => {
  void focusController.initialize();
});

chrome.commands.onCommand.addListener((command) => {
  if (command === 'toggle-focus') {
    void focusController.toggleFocus();
  }
});

const scriptInjector = new ScriptInjectionBlocker();

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'loading' && tab.url?.startsWith('http')) {
    void focusController.getRuntimeState().then(async (runtime) => {
      if (!runtime.focusActive) return;
      await scriptInjector.injectIntoTab(tabId);
    });
  }
});

onMessage(handleMessage);
void focusController.initialize();
