export interface BlockerContext {
  whitelistDomains: string[];
}

export interface BlockerStrategy {
  id: string;
  activate(ctx: BlockerContext): Promise<void>;
  deactivate(): Promise<void>;
  isActive(): boolean;
}
