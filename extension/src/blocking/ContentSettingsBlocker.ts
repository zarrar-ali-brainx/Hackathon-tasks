import { domainToPattern } from '@/shared/domain';
import type { BlockerContext, BlockerStrategy } from './types';

export class ContentSettingsBlocker implements BlockerStrategy {
  id = 'content-settings';
  private active = false;
  private snapshot: 'allow' | 'block' | 'ask' | null = null;

  isActive(): boolean {
    return this.active;
  }

  async activate(ctx: BlockerContext): Promise<void> {
    const global = await chrome.contentSettings.notifications.get({
      primaryUrl: '<all_urls>',
    });
    this.snapshot = global.setting as 'allow' | 'block' | 'ask';

    await chrome.contentSettings.notifications.set({
      primaryPattern: '<all_urls>',
      setting: 'block',
    });

    for (const domain of ctx.whitelistDomains) {
      await chrome.contentSettings.notifications.set({
        primaryPattern: domainToPattern(domain),
        setting: 'allow',
      });
    }

    this.active = true;
  }

  async deactivate(): Promise<void> {
    await chrome.contentSettings.notifications.clear({ scope: 'regular' });
    this.active = false;
    this.snapshot = null;
  }

  getSnapshot() {
    return this.snapshot;
  }
}
