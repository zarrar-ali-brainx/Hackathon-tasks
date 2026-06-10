import { runtimeStateSchema, type FocusSession, type RuntimeState } from '@/schemas/session';
import type { EventCategory } from '@/schemas/events';
import { applyBlockedEvent, calculateSessionScore } from '@/analytics/DistractionScorer';
import { buildSessionReport } from '@/analytics/ReportBuilder';
import { eventTracker } from '@/analytics/EventTracker';
import { BlockerRegistry } from '@/blocking/BlockerRegistry';
import { ContentSettingsBlocker } from '@/blocking/ContentSettingsBlocker';
import { ScriptInjectionBlocker } from '@/blocking/ScriptInjectionBlocker';
import { extractDomain, isWhitelisted } from '@/shared/domain';
import { sessionRepository } from '@/storage/SessionRepository';
import { settingsRepository } from '@/storage/SettingsRepository';
import { schedulerService } from '@/scheduler/SchedulerService';
import type { FocusState } from '@/messaging/types';

function generateId(): string {
  return crypto.randomUUID();
}

export class FocusController {
  private registry = new BlockerRegistry();
  private contentSettingsBlocker = new ContentSettingsBlocker();

  constructor() {
    this.registry.register(new ScriptInjectionBlocker());
    this.registry.register(this.contentSettingsBlocker);
  }

  async initialize(): Promise<void> {
    schedulerService.setTransitionHandler(async (action) => {
      const runtime = await this.getRuntimeState();
      if (action === 'activate' && !runtime.focusActive) {
        await this.activateFocus('schedule');
      } else if (action === 'deactivate' && runtime.focusActive) {
        await this.deactivateFocus();
      }
    });
    schedulerService.setupAlarmListener();
    await schedulerService.reschedule();
    await this.recoverOnStartup();
  }

  async recoverOnStartup(): Promise<void> {
    const runtime = await this.getRuntimeState();
    if (runtime.focusActive && runtime.activeSessionId) {
      const session = await sessionRepository.getSession(runtime.activeSessionId);
      if (session?.status === 'active') {
        await this.activateBlockers();
        return;
      }
    }

    const scheduleAction = await schedulerService.evaluateNow(runtime.manualOverride);
    if (scheduleAction === 'activate') {
      await this.activateFocus('schedule');
    }
  }

  async getRuntimeState(): Promise<RuntimeState> {
    const state = await sessionRepository.getRuntimeState();
    return runtimeStateSchema.parse(state ?? {});
  }

  async getFocusState(): Promise<FocusState> {
    const runtime = await this.getRuntimeState();
    const session = runtime.activeSessionId
      ? await sessionRepository.getSession(runtime.activeSessionId)
      : null;
    const preferences = await settingsRepository.getPreferences();

    return {
      focusActive: runtime.focusActive,
      session,
      blockedCount: session?.blockedCount ?? 0,
      preferences,
    };
  }

  async toggleFocus(): Promise<FocusState> {
    const runtime = await this.getRuntimeState();
    if (runtime.focusActive) {
      await this.deactivateFocus();
    } else {
      const hasPermission = await this.ensureHostPermission();
      if (!hasPermission) {
        throw new Error('Host permission required to block notifications');
      }
      await this.activateFocus('manual');
    }
    return this.getFocusState();
  }

  async activateFocus(source: FocusSession['source'] = 'manual'): Promise<FocusState> {
    const runtime = await this.getRuntimeState();
    if (runtime.focusActive) return this.getFocusState();

    const sessionId = generateId();
    const session: FocusSession = {
      sessionId,
      startedAt: new Date().toISOString(),
      blockedCount: 0,
      distractionScore: 0,
      domains: {},
      source: source === 'manual' ? 'manual' : source,
      status: 'active',
    };

    await sessionRepository.saveSession(session);
    await this.activateBlockers();

    const snapshot = this.contentSettingsBlocker.getSnapshot();
    const newRuntime: RuntimeState = {
      focusActive: true,
      activeSessionId: sessionId,
      contentSettingsSnapshot: snapshot ? { globalSetting: snapshot } : undefined,
      registeredBlockers: this.registry.getActiveIds(),
      lastHeartbeat: new Date().toISOString(),
    };
    await sessionRepository.saveRuntimeState(newRuntime);

    await this.updateBadge(true);
    return this.getFocusState();
  }

  async deactivateFocus(): Promise<FocusState> {
    const runtime = await this.getRuntimeState();
    if (!runtime.focusActive || !runtime.activeSessionId) {
      return this.getFocusState();
    }

    const session = await sessionRepository.getSession(runtime.activeSessionId);
    if (session) {
      const endedAt = new Date().toISOString();
      const durationMs = new Date(endedAt).getTime() - new Date(session.startedAt).getTime();
      const finalized: FocusSession = {
        ...session,
        endedAt,
        durationMs,
        distractionScore: calculateSessionScore(session.domains),
        status: 'ended',
      };
      await sessionRepository.saveSession(finalized);
      await this.showSessionSummary(finalized);
    }

    await this.registry.deactivateAll();

    await sessionRepository.saveRuntimeState(
      runtimeStateSchema.parse({
        focusActive: false,
        activeSessionId: undefined,
        registeredBlockers: [],
        lastHeartbeat: new Date().toISOString(),
      }),
    );

    await this.updateBadge(false);
    return this.getFocusState();
  }

  async recordBlockedEvent(payload: {
    domain?: string;
    tabId: number;
    category: EventCategory;
    timestamp: string;
    url?: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    const runtime = await this.getRuntimeState();
    if (!runtime.focusActive || !runtime.activeSessionId) return;

    const domain =
      payload.domain ||
      (payload.url ? extractDomain(payload.url) : 'unknown');

    const whitelist = await settingsRepository.getWhitelistDomains();
    if (isWhitelisted(domain, whitelist)) return;

    if (!eventTracker.shouldRecord(runtime.activeSessionId, domain, payload.category)) {
      return;
    }

    const session = await sessionRepository.getSession(runtime.activeSessionId);
    if (!session) return;

    const preferences = await settingsRepository.getPreferences();
    const domains = applyBlockedEvent(
      session.domains,
      domain,
      payload.category,
      preferences.scoringWeights,
    );

    const updated: FocusSession = {
      ...session,
      domains,
      blockedCount: session.blockedCount + 1,
      distractionScore: calculateSessionScore(domains),
    };

    await sessionRepository.saveSession(updated);
    await sessionRepository.appendEvent({
      eventId: generateId(),
      sessionId: session.sessionId,
      domain,
      tabId: payload.tabId,
      category: payload.category,
      timestamp: payload.timestamp,
      metadata: payload.metadata,
    });
  }

  private async activateBlockers(): Promise<void> {
    const whitelist = await settingsRepository.getWhitelistDomains();
    await this.registry.activateAll({ whitelistDomains: whitelist });
  }

  private async ensureHostPermission(): Promise<boolean> {
    const prefs = await settingsRepository.getPreferences();
    const hasHosts = await chrome.permissions.contains({ origins: ['<all_urls>'] });
    if (hasHosts) {
      if (!prefs.hostPermissionGranted) {
        await settingsRepository.savePreferences({ ...prefs, hostPermissionGranted: true });
      }
      return true;
    }
    return chrome.permissions.request({ origins: ['<all_urls>'] });
  }

  private async updateBadge(active: boolean): Promise<void> {
    await chrome.action.setBadgeText({ text: active ? 'ON' : '' });
    await chrome.action.setBadgeBackgroundColor({ color: '#22c55e' });
  }

  private async showSessionSummary(session: FocusSession): Promise<void> {
    const prefs = await settingsRepository.getPreferences();
    if (!prefs.showSummaryOnEnd) return;

    const report = buildSessionReport(session);
    const topSite = report.topSites[0];

    await chrome.notifications.create(`session-${session.sessionId}`, {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icon.svg'),
      title: 'Focus Session Complete',
      message: `Duration: ${report.focusDuration}\nBlocked: ${report.totalBlocked}${topSite ? `\nTop: ${topSite.domain} (${topSite.count})` : ''}`,
    });

    const url = chrome.runtime.getURL(
      `src/report/index.html?sessionId=${session.sessionId}`,
    );
    await chrome.tabs.create({ url });
  }
}

export const focusController = new FocusController();
