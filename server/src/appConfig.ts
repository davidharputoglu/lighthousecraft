import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import dns from "node:dns/promises";
import { spawn } from "node:child_process";
import { DATA_DIR } from "./paths.js";

/** Application-level settings (desktop app): installer choices and in-app settings. */
export const APP_LANGUAGES = ["", "fr", "en", "it", "pt", "es", "tr", "ar"] as const;
export type AppLanguage = (typeof APP_LANGUAGES)[number];

export type AppConfig = {
  language: AppLanguage;
  dataDir: string;
  port: number;
  defaultServerPort: number;
  browserName: string;
};

export const DEFAULT_APP_CONFIG: AppConfig = {
  language: "",
  dataDir: "",
  port: 8787,
  defaultServerPort: 25565,
  browserName: "",
};

export class ConfigError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

const CONFIG_DIR = process.env.MC_CONFIG_DIR ? path.resolve(process.env.MC_CONFIG_DIR) : null;
const CONFIG_FILE = CONFIG_DIR ? path.join(CONFIG_DIR, "settings.json") : null;
const INSTALLER_INI = CONFIG_DIR ? path.join(CONFIG_DIR, "installer.ini") : null;
const HOSTNAME_RE = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/;

function isValidPort(value: unknown, min: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= 65535;
}

export function normalizeHostname(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/\.$/, "");
}

function sanitize(raw: Partial<Record<keyof AppConfig, unknown>>): AppConfig {
  return {
    language: APP_LANGUAGES.includes(raw.language as AppLanguage) ? (raw.language as AppLanguage) : "",
    dataDir: (() => {
      const dir = typeof raw.dataDir === "string" ? raw.dataDir.trim().replace(/^"(.*)"$/, "$1") : "";
      return dir && path.isAbsolute(dir) ? dir : "";
    })(),
    port: isValidPort(raw.port, 1024) ? raw.port : DEFAULT_APP_CONFIG.port,
    defaultServerPort: isValidPort(raw.defaultServerPort, 1) ? raw.defaultServerPort : DEFAULT_APP_CONFIG.defaultServerPort,
    browserName: HOSTNAME_RE.test(normalizeHostname(raw.browserName)) ? normalizeHostname(raw.browserName) : "",
  };
}

function readInstallerIni(file: string): Partial<Record<keyof AppConfig, unknown>> | null {
  let buf: Buffer;
  try {
    buf = fs.readFileSync(file);
  } catch {
    return null;
  }
  let text: string;
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) text = buf.subarray(2).toString("utf16le");
  else text = buf.toString("utf8").replace(/^\uFEFF/, "");
  const values: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("[")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) value = value.slice(1, -1);
    values[key] = value;
  }
  const data: Partial<Record<keyof AppConfig, unknown>> = {};
  if ("language" in values) data.language = values.language;
  if ("dataDir" in values) data.dataDir = values.dataDir;
  if ("port" in values) data.port = Number(values.port);
  if ("defaultServerPort" in values) data.defaultServerPort = Number(values.defaultServerPort);
  if ("browserName" in values) data.browserName = values.browserName;
  return Object.keys(data).length ? data : null;
}

function load(): AppConfig {
  if (!CONFIG_DIR || !CONFIG_FILE) return { ...DEFAULT_APP_CONFIG };
  try {
    const parsed = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8")) as Partial<Record<keyof AppConfig, unknown>>;
    return sanitize(parsed ?? {});
  } catch {
    /* no settings file yet: check the installer choices */
  }
  if (INSTALLER_INI) {
    const ini = readInstallerIni(INSTALLER_INI);
    if (ini) {
      const config = sanitize(ini);
      try {
        fs.mkdirSync(CONFIG_DIR, { recursive: true });
        fs.writeFileSync(CONFIG_FILE!, JSON.stringify(config, null, 2));
        fs.rmSync(INSTALLER_INI, { force: true });
      } catch {
        /* keep the installer file for the next start */
      }
      return config;
    }
  }
  return { ...DEFAULT_APP_CONFIG };
}

let cached: AppConfig | null = null;

export function getConfig(): AppConfig {
  if (!cached) cached = load();
  return { ...cached };
}

export function saveConfig(patch: Partial<Record<keyof AppConfig, unknown>>): AppConfig {
  if (!CONFIG_DIR || !CONFIG_FILE) {
    throw new ConfigError("Les réglages ne sont pas disponibles dans cette version.");
  }
  const current = getConfig();
  const next: AppConfig = { ...current };
  if ("language" in patch) {
    if (!APP_LANGUAGES.includes(patch.language as AppLanguage)) throw new ConfigError("Langue invalide.");
    next.language = patch.language as AppLanguage;
  }
  if ("dataDir" in patch) {
    const dir = typeof patch.dataDir === "string" ? patch.dataDir.trim() : "";
    if (dir && !path.isAbsolute(dir)) throw new ConfigError("Le dossier des serveurs doit être un chemin absolu.");
    next.dataDir = dir;
  }
  if ("port" in patch) {
    const port = Number(patch.port);
    if (!isValidPort(port, 1024)) throw new ConfigError("Le port de l'interface doit être un nombre entre 1024 et 65535.");
    next.port = port;
  }
  if ("defaultServerPort" in patch) {
    const port = Number(patch.defaultServerPort);
    if (!isValidPort(port, 1)) throw new ConfigError("Le port des serveurs doit être un nombre entre 1 et 65535.");
    next.defaultServerPort = port;
  }
  if ("browserName" in patch) {
    const name = normalizeHostname(patch.browserName);
    if (name && !HOSTNAME_RE.test(name)) throw new ConfigError("Nom de navigateur invalide. Exemple : popo.com");
    next.browserName = name;
  }
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(next, null, 2));
  cached = next;
  return { ...next };
}

export function getRuntimeInfo() {
  const desktop = Boolean(CONFIG_DIR);
  const interfacePort = Number(process.env.MC_PORT ?? 8787);
  const config = getConfig();
  return {
    desktop,
    installDir: process.env.MC_INSTALL_DIR || null,
    dataDir: DATA_DIR,
    interfacePort,
    browserUrl: config.browserName ? `http://${config.browserName}:${interfacePort}` : `http://127.0.0.1:${interfacePort}`,
    hosts: { supported: hostsFile() !== null, entryPresent: hostsEntryPresent(config.browserName), resolvedLocally: null as boolean | null },
  };
}

export function isRestartRequired(next: AppConfig): boolean {
  const desktop = Boolean(CONFIG_DIR);
  if (!desktop) return false;
  const wantedDataDir = next.dataDir ? path.resolve(next.dataDir) : path.join(CONFIG_DIR!, "data");
  const currentDataDir = path.resolve(DATA_DIR);
  const sameDir =
    process.platform === "win32"
      ? wantedDataDir.toLowerCase() === currentDataDir.toLowerCase()
      : wantedDataDir === currentDataDir;
  const wantedPort = next.port;
  const currentPort = Number(process.env.MC_PORT ?? 8787);
  return !sameDir || wantedPort !== currentPort;
}

/* ---------- Windows hosts file (custom browser name) ---------- */

const HOSTS_BEGIN = "# BEGIN atelier-minecraft";
const HOSTS_END = "# END atelier-minecraft";

function hostsFile(): string | null {
  if (process.platform !== "win32") return null;
  const root = process.env.SystemRoot ?? process.env.windir ?? "C:\\Windows";
  return path.join(root, "System32", "drivers", "etc", "hosts");
}

function hostsEntryPresent(name: string): boolean {
  const file = hostsFile();
  if (!file || !name) return false;
  try {
    const text = fs.readFileSync(file, "utf8");
    const escaped = name.replace(/\./g, "\\.");
    return new RegExp(`^\\s*127\\.0\\.0\\.1\\s+${escaped}\\s*$`, "mi").test(text);
  } catch {
    return false;
  }
}

export async function getHostsInfo(name: string): Promise<{ supported: boolean; entryPresent: boolean; resolvedLocally: boolean | null }> {
  const supported = hostsFile() !== null;
  let resolvedLocally: boolean | null = null;
  if (supported && name) {
    try {
      const result = await dns.lookup(name, { family: 4 });
      resolvedLocally = result.address === "127.0.0.1";
    } catch {
      resolvedLocally = false;
    }
  }
  return { supported, entryPresent: hostsEntryPresent(name), resolvedLocally };
}

function psQuote(value: string): string {
  return value.replace(/'/g, "''");
}

function runPowerShell(command: string, timeoutMs: number): Promise<number | null> {
  return new Promise((resolve) => {
    const child = spawn("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", command], {
      windowsHide: true,
      stdio: "ignore",
    });
    const timer = setTimeout(() => {
      child.kill();
      resolve(null);
    }, timeoutMs);
    child.once("error", () => {
      clearTimeout(timer);
      resolve(-1);
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      resolve(code);
    });
  });
}

export async function applyHostsEntry(name: string): Promise<{ ok: boolean; reason?: string; detail?: string }> {
  const file = hostsFile();
  if (!file) return { ok: false, reason: "unsupported" };
  if (name && !HOSTNAME_RE.test(name)) return { ok: false, reason: "invalid" };

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "atelier-hosts-"));
  const script = path.join(dir, "set-hosts.ps1");
  const resultFile = path.join(dir, "result.txt");
  const ps = [
    "$ErrorActionPreference = 'Stop'",
    `$hostsFile = '${psQuote(file)}'`,
    `$resultFile = '${psQuote(resultFile)}'`,
    "try {",
    "  $lines = @()",
    "  if (Test-Path -LiteralPath $hostsFile) { $lines = @(Get-Content -LiteralPath $hostsFile -Encoding ASCII) }",
    "  $out = New-Object System.Collections.Generic.List[string]",
    "  $skip = $false",
    "  foreach ($line in $lines) {",
    "    if ($line -match '^\\s*#\\s*BEGIN atelier-minecraft') { $skip = $true; continue }",
    "    if ($line -match '^\\s*#\\s*END atelier-minecraft') { $skip = $false; continue }",
    "    if (-not $skip) { $out.Add($line) }",
    "  }",
    `  if ('${psQuote(name)}' -ne '') {`,
    "    $out.Add('# BEGIN atelier-minecraft')",
    `    $out.Add('127.0.0.1 ${psQuote(name)}')`,
    "    $out.Add('# END atelier-minecraft')",
    "  }",
    "  Set-Content -LiteralPath $hostsFile -Value $out -Encoding ASCII",
    "  Set-Content -LiteralPath $resultFile -Value 'ok' -Encoding ASCII",
    "} catch {",
    "  Set-Content -LiteralPath $resultFile -Value ('error: ' + $_.Exception.Message) -Encoding ASCII",
    "  exit 1",
    "}",
  ].join("\r\n");
  try {
    fs.writeFileSync(script, `\uFEFF${ps}\r\n`, "utf8");
    const command = `Start-Process -FilePath 'powershell.exe' -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-WindowStyle','Hidden','-File','${psQuote(script)}' -Verb 'RunAs' -Wait`;
    await runPowerShell(command, 180_000);
    let result = "";
    try {
      result = fs.readFileSync(resultFile, "utf8").trim();
    } catch {
      result = "";
    }
    if (result === "ok") return { ok: true };
    if (result.startsWith("error:")) return { ok: false, reason: "failed", detail: result.slice(6).trim() };
    return { ok: false, reason: "cancelled" };
  } finally {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }
}
