import { installFocusGuard } from './injection/main-world-guard';
import { installIsolatedBridge } from './injection/isolated-bridge';
import type { BlockerContext, BlockerStrategy } from './types';

export class ScriptInjectionBlocker implements BlockerStrategy {
  id = 'script-injection';
  private active = false;

  isActive(): boolean {
    return this.active;
  }

  async activate(_ctx: BlockerContext): Promise<void> {
    await this.injectIntoAllTabs();
    this.active = true;
  }

  async deactivate(): Promise<void> {
    this.active = false;
  }

  async injectIntoTab(tabId: number): Promise<void> {
    try {
      await chrome.scripting.executeScript({
        target: { tabId, allFrames: true },
        world: 'MAIN',
        func: installFocusGuard,
      });
      await chrome.scripting.executeScript({
        target: { tabId, allFrames: true },
        func: installIsolatedBridge,
      });
    } catch {
      // Restricted pages (chrome://, Web Store, etc.)
    }
  }

  private async injectIntoAllTabs(): Promise<void> {
    const tabs = await chrome.tabs.query({});
    await Promise.all(
      tabs
        .filter((tab) => tab.id && tab.url?.startsWith('http'))
        .map((tab) => this.injectIntoTab(tab.id!)),
    );
  }
}
