import type { BlockerContext, BlockerStrategy } from './types';

export class BlockerRegistry {
  private strategies: BlockerStrategy[] = [];
  private activeIds: string[] = [];

  register(strategy: BlockerStrategy): void {
    this.strategies.push(strategy);
  }

  async activateAll(ctx: BlockerContext): Promise<string[]> {
    const activated: string[] = [];
    for (const strategy of this.strategies) {
      if (!strategy.isActive()) {
        await strategy.activate(ctx);
        activated.push(strategy.id);
      }
    }
    this.activeIds = activated;
    return activated;
  }

  async deactivateAll(): Promise<void> {
    for (const strategy of this.strategies) {
      if (strategy.isActive()) {
        await strategy.deactivate();
      }
    }
    this.activeIds = [];
  }

  getActiveIds(): string[] {
    return [...this.activeIds];
  }
}
