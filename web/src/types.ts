export type RamTierId = "min" | "medium" | "optimal" | "max";

export type RamTier = {
  id: RamTierId;
  memoryMb: number;
  players: number;
};

export type MemoryPlan = {
  totalRamMb: number;
  cores: number;
  maxRamMb: number;
  tiers: RamTier[];
};

export type SystemInfo = {
  totalRamMb: number;
  freeRamMb: number;
  cores: number;
  platform: string;
  arch: string;
  hostname: string;
  recommendedMemoryMb: number;
  memoryPlan?: MemoryPlan;
};

export type JavaInstall = {
  path: string;
  version: string;
  major: number;
  vendor: string;
  source: string;
};

export type VersionEntry = { id: string; type: string; releaseTime: string };

export type ServerStatus = "downloading" | "installing" | "stopped" | "starting" | "running" | "stopping" | "crashed";

export type Server = {
  id: string;
  name: string;
  type: string;
  edition: "java" | "bedrock";
  version: string;
  memoryMb: number;
  players: number;
  cpus: number | null;
  jvmArgs: string;
  port: number;
  accessMode: string;
  world: {
    name: string;
    seed: string;
    type: string;
    difficulty: string;
    gamemode: string;
  };
  createdAt: string;
  javaMajorRequired: number;
  javaPath: string | null;
  eulaAccepted: boolean;
  softwareVersion?: string | null;
  installed?: boolean;
  status: ServerStatus;
  cause: string | null;
  startedAt: number | null;
  exitCode: number | null;
  download: { received: number; total: number; done: boolean; error: string | null } | null;
};

export type LogLine = { t: number; line: string };

export type PortCheck = { port: number; free: boolean; message: string };

export type PluginHit = {
  projectId: string;
  slug: string;
  title: string;
  description: string;
  author: string;
  downloads: number;
  iconUrl: string | null;
};

export type PluginList = {
  supported: boolean;
  loaders: string[];
  plugins: { fileName: string; size: number }[];
};

export type SettingProperty = { key: string; value: string };

export type ServerSettingsData = {
  proxy: boolean;
  bedrock: boolean;
  eulaAccepted: boolean;
  started: boolean;
  memoryMb: number;
  jvmArgs: string;
  properties: SettingProperty[];
};

export type SettingsSaveResult = { server: Server; settings: ServerSettingsData };

export type PlayerEntry = { uuid: string; name: string };
export type OpEntry = PlayerEntry & { level: number; bypassesPlayerLimit: boolean };

export type PlayersData = {
  proxy: boolean;
  bedrock: boolean;
  started: boolean;
  onlineMode: boolean;
  whitelistEnabled: boolean;
  whitelist: PlayerEntry[];
  ops: OpEntry[];
  port: number;
  addresses: { label: string; address: string }[];
};

export type AppLanguageCode = "" | "fr" | "en" | "it" | "pt" | "es" | "tr";

export type AppConfig = {
  language: AppLanguageCode;
  dataDir: string;
  port: number;
  defaultServerPort: number;
  browserName: string;
};

export type HostsInfo = {
  supported: boolean;
  entryPresent: boolean;
  resolvedLocally: boolean | null;
};

export type AppConfigRuntime = {
  desktop: boolean;
  installDir: string | null;
  dataDir: string;
  interfacePort: number;
  browserUrl: string;
  hosts: HostsInfo;
};

export type AppConfigResponse = {
  config: AppConfig;
  runtime: AppConfigRuntime;
  restartRequired: boolean;
};

export type HostsResult = { ok: boolean; reason?: string; detail?: string };
export type HostsChangeResponse = AppConfigResponse & { result: HostsResult };
