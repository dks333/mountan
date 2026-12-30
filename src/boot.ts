export type Skeleton = {
  args: Record<string, unknown>;
  data: Record<string, unknown>;
};

export type ViewBoot = {
  name: string;
  title: string;
  tool: string;
  skeleton?: Skeleton;
  resource?: {
    uri: string;
    csp: { connectDomains: string[]; resourceDomains: string[] };
  };
};
