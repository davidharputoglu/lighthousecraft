import { t, type TFunction } from "./i18n";
import { localizeServerMessage } from "./serverMessages";

export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;
  constructor(status: number, message: string, data: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    throw new ApiError(
      res.status,
      localizeServerMessage((data?.error as string) ?? t("common.error")),
      data ?? {},
    );
  }
  return data as T;
}

export function statusLabel(status: string, translate: TFunction): string {
  switch (status) {
    case "running":
      return translate("status.running");
    case "starting":
      return translate("status.starting");
    case "stopping":
      return translate("status.stopping");
    case "downloading":
      return translate("status.downloading");
    case "installing":
      return translate("status.installing");
    case "crashed":
      return translate("status.crashed");
    default:
      return translate("status.stopped");
  }
}

const TYPE_LABELS: Record<string, string> = {
  vanilla: "Vanilla",
  paper: "Paper",
  purpur: "Purpur",
  folia: "Folia",
  fabric: "Fabric",
  quilt: "Quilt",
  forge: "Forge",
  neoforge: "NeoForge",
  velocity: "Velocity",
  waterfall: "Waterfall",
  bungeecord: "BungeeCord",
  bedrock: "Bedrock Dedicated Server",
};

export function typeLabel(type: string): string {
  return TYPE_LABELS[type] ?? type;
}
