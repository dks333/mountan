export type Example = {
  prompt?: string;
  args?: Record<string, unknown>;
  data?: Record<string, unknown>;
  answers?: Record<string, Record<string, unknown>>;
};

export type AppDefinition = {
  title: string;
  tool: string;
  csp?: {
    connectDomains?: string[];
    resourceDomains?: string[];
  };
  skeleton?: boolean;
  examples?: Record<string, Example>;
};

export const defineApp = (app: AppDefinition): AppDefinition => app;
