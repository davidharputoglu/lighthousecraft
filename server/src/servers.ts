/**
 * Server folders, files, Java processes and live console.
 * One folder per server in data/servers/<id>.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import os from "node:os";
import { spawn, type ChildProcess, type ChildProcessWithoutNullStreams } from "node:child_process";
import type { Response } from "express";

import { SERVERS_DIR } from "./paths.js";
import { checkPort, checkPortUdp } from "./port.js";
import { detectJava, pickJava, type JavaInstall } from "./java.js";
import { buildBedrockProperties, buildProperties, type WorldSettings } from "./properties.js";
import {
  HTTP_UA,
  getSoftware,
  isBedrock,
  isInstaller,
  isProxy,
  isSoftwareId,
  javaMajorFor,
  resolveDownload,
  type ResolvedDownload,
} from "./software.js";
import { extractZip } from "./zip.js";

export type ServerStatus = "downloading" | "installing" | "stopped" | "starting" | "running" | "stopping" | "crashed";

export type ServerConfig = {
  name: string;
  type: string;
  version: string;
  memoryMb: number;
  players: number;
  cpus: number | null;
  jvmArgs: string;
  port: number;
  accessMode: "vpn" | "port-forward" | "playitgg";
  world: WorldSettings;
};

type ServerMeta = ServerConfig & {
  id: string;
  createdAt: string;
  javaMajorRequired: number;
  javaPath: string | null;
  eulaAccepted: boolean;
  /** Loader / build version picked at download time (Fabric loader, Forge build, Quilt loader...). */
  softwareVersion: string | null;
  /** False while an installer jar still has to be run once. */
  installed: boolean;
};

export type LogLine = { t: number; line: string };

type DownloadState = { received: number; total: number; done: boolean; error: string | null };

type Runtime = {
  meta: ServerMeta;
  dir: string;
  status: ServerStatus;
  proc: ChildProcessWithoutNullStreams | null;
  download: DownloadState | null;
  lines: LogLine[];
  cause: string | null;
  ready: boolean;
  startedAt: number | null;
  exitCode: number | null;
  clients: Set<Response>;
};

const runtimes = new Map<string, Runtime>();

export class HttpError extends Error {
  status: number;
  extra: Record<string, unknown>;
  constructor(status: number, message: string, extra: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

const MAX_LINES = 4000;

function serverDir(id: string) {
  return path.join(SERVERS_DIR, id);
}

function saveMeta(rt: Runtime) {
  fs.writeFileSync(path.join(rt.dir, "server.json"), JSON.stringify(rt.meta, null, 2));
}

function slug(name: string) {
  const base = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return base || "serveur";
}

function broadcast(rt: Runtime, payload: Record<string, unknown>) {
  const data = `data: ${JSON.stringify(payload)}\n\n`;
  for (const client of rt.clients) {
    try {
      client.write(data);
    } catch {
      rt.clients.delete(client);
    }
  }
}

function pushLine(rt: Runtime, line: string) {
  const entry: LogLine = { t: Date.now(), line };
  rt.lines.push(entry);
  if (rt.lines.length > MAX_LINES) rt.lines.splice(0, rt.lines.length - MAX_LINES);
  broadcast(rt, { type: "log", ...entry });
}

function setStatus(rt: Runtime, status: ServerStatus, cause: string | null = rt.cause) {
  rt.status = status;
  rt.cause = cause;
  broadcast(rt, { type: "status", status, cause });
}

// ---------------------------------------------------------------- persistence

function loadAll() {
  for (const entry of fs.readdirSync(SERVERS_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const metaPath = path.join(SERVERS_DIR, entry.name, "server.json");
    if (!fs.existsSync(metaPath)) continue;
    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, "utf8")) as ServerMeta;
      meta.softwareVersion = meta.softwareVersion ?? null;
      meta.installed = meta.installed ?? !isInstaller(meta.type);
      runtimes.set(meta.id, {
        meta,
        dir: path.join(SERVERS_DIR, meta.id),
        status: "stopped",
        proc: null,
        download: null,
        lines: [],
        cause: null,
        ready: false,
        startedAt: null,
        exitCode: null,
        clients: new Set(),
      });
    } catch {
      /* broken meta file: ignore this folder */
    }
  }
}
loadAll();

function jarPath(rt: Runtime) {
  return path.join(rt.dir, "server.jar");
}

function installerPath(rt: Runtime) {
  return path.join(rt.dir, "installer.jar");
}

function bedrockExePath(rt: Runtime) {
  return path.join(rt.dir, process.platform === "win32" ? "bedrock_server.exe" : "bedrock_server");
}

function bedrockZipPath(rt: Runtime) {
  return path.join(rt.dir, "bedrock-server.zip");
}

function hasArtifact(rt: Runtime) {
  if (isBedrock(rt.meta.type)) return fs.existsSync(bedrockExePath(rt));
  return fs.existsSync(isInstaller(rt.meta.type) ? installerPath(rt) : jarPath(rt));
}

function eulaPath(rt: Runtime) {
  return path.join(rt.dir, "eula.txt");
}

function eulaAccepted(rt: Runtime) {
  if (isProxy(rt.meta.type) || isBedrock(rt.meta.type)) return true;
  try {
    return /^eula\s*=\s*true/m.test(fs.readFileSync(eulaPath(rt), "utf8"));
  } catch {
    return false;
  }
}

function stopWord(rt: Runtime) {
  return isProxy(rt.meta.type) ? "end" : "stop";
}

function publicView(rt: Runtime) {
  return {
    id: rt.meta.id,
    name: rt.meta.name,
    type: rt.meta.type,
    edition: isBedrock(rt.meta.type) ? "bedrock" : "java",
    version: rt.meta.version,
    memoryMb: rt.meta.memoryMb,
    players: rt.meta.players,
    cpus: rt.meta.cpus,
    jvmArgs: rt.meta.jvmArgs,
    port: rt.meta.port,
    accessMode: rt.meta.accessMode,
    world: rt.meta.world,
    createdAt: rt.meta.createdAt,
    javaMajorRequired: rt.meta.javaMajorRequired,
    javaPath: rt.meta.javaPath,
    eulaAccepted: rt.meta.eulaAccepted || eulaAccepted(rt),
    softwareVersion: rt.meta.softwareVersion,
    installed: rt.meta.installed,
    status: rt.status,
    cause: rt.cause,
    startedAt: rt.startedAt,
    exitCode: rt.exitCode,
    download: rt.download,
  };
}

function get(id: string): Runtime {
  const rt = runtimes.get(id);
  if (!rt) throw new HttpError(404, "Serveur introuvable.");
  return rt;
}

/** Read-only server facts for the plugins module. */
export function getServerInfo(id: string) {
  const rt = get(id);
  return { id: rt.meta.id, dir: rt.dir, type: rt.meta.type, version: rt.meta.version, name: rt.meta.name };
}

export function listServers() {
  return [...runtimes.values()]
    .sort((a, b) => a.meta.createdAt.localeCompare(b.meta.createdAt))
    .map((rt) => {
      const view = publicView(rt);
      if (view.status !== "downloading" && !hasArtifact(rt)) view.status = "downloading";
      return view;
    });
}

export function getServer(id: string) {
  return publicView(get(id));
}

// ------------------------------------------------------------------ download

async function downloadBedrock(rt: Runtime, details: ResolvedDownload) {
  rt.download = { received: 0, total: details.size ?? 0, done: false, error: null };
  rt.meta.javaMajorRequired = 0;
  rt.meta.softwareVersion = details.softwareVersion;
  saveMeta(rt);
  broadcast(rt, { type: "status", status: rt.status, cause: null, download: rt.download });

  const zipPath = bedrockZipPath(rt);
  const tmp = `${zipPath}.tmp`;
  try {
    const res = await fetch(details.url, {
      headers: { "User-Agent": HTTP_UA },
      redirect: "follow",
      signal: AbortSignal.timeout(10 * 60_000),
    });
    if (!res.ok || !res.body) throw new Error(`Téléchargement refusé (${res.status}).`);
    if (!rt.download.total) {
      const length = Number(res.headers.get("content-length"));
      if (Number.isFinite(length) && length > 0) rt.download.total = length;
    }
    const out = fs.createWriteStream(tmp);
    for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
      const buf = Buffer.from(chunk);
      if (!out.write(buf)) await new Promise<void>((resolve) => out.once("drain", resolve));
      rt.download.received += buf.length;
      if (rt.download.received % (1024 * 1024) < buf.length) {
        broadcast(rt, { type: "download", download: rt.download });
      }
    }
    await new Promise<void>((resolve) => out.end(() => resolve()));
    fs.renameSync(tmp, zipPath);

    pushLine(rt, "[lighthousecraft] Extraction de Bedrock Dedicated Server…");
    // Keep our server.properties (generated from the wizard answers); take every other file.
    extractZip(zipPath, rt.dir, { skip: (name) => name.toLowerCase() === "server.properties" });
    if (process.platform !== "win32") {
      try {
        fs.chmodSync(bedrockExePath(rt), 0o755);
      } catch {
        /* chmod may fail on some filesystems */
      }
    }
    fs.rmSync(zipPath, { force: true });
    if (!fs.existsSync(bedrockExePath(rt))) {
      throw new Error("Le fichier de lancement de Bedrock est absent après extraction.");
    }
    rt.download.done = true;
    rt.download.received = rt.download.total || rt.download.received;
    rt.meta.installed = true;
    saveMeta(rt);
    const sizeMb = Math.max(1, Math.round((rt.download.total || rt.download.received) / 1048576));
    pushLine(rt, `[lighthousecraft] Bedrock Dedicated Server ${rt.meta.version} téléchargé et installé (${sizeMb} Mo).`);
    if (rt.status === "downloading") setStatus(rt, "stopped");
    else setStatus(rt, rt.status);
    broadcast(rt, { type: "download", download: rt.download });
  } catch (err) {
    fs.rmSync(tmp, { force: true });
    fs.rmSync(zipPath, { force: true });
    const message = err instanceof Error ? err.message : "Téléchargement impossible.";
    if (rt.download) {
      rt.download.error = message;
      rt.download.done = false;
    }
    pushLine(rt, `[lighthousecraft] Erreur : ${message}`);
    broadcast(rt, { type: "download", download: rt.download });
    throw err;
  }
}

async function downloadServer(rt: Runtime) {
  const sw = getSoftware(rt.meta.type);
  const details = await resolveDownload(rt.meta.type as Parameters<typeof resolveDownload>[0], rt.meta.version);
  if (isBedrock(rt.meta.type)) {
    await downloadBedrock(rt, details);
    return;
  }
  rt.download = { received: 0, total: details.size ?? 0, done: false, error: null };
  rt.meta.javaMajorRequired = javaMajorFor(rt.meta.type, rt.meta.version);
  rt.meta.softwareVersion = details.softwareVersion;
  saveMeta(rt);
  broadcast(rt, { type: "status", status: rt.status, cause: null, download: rt.download });

  const installer = isInstaller(rt.meta.type);
  const target = installer ? installerPath(rt) : jarPath(rt);
  const tmp = `${target}.tmp`;
  try {
    const res = await fetch(details.url, {
      headers: { "User-Agent": HTTP_UA },
      redirect: "follow",
      signal: AbortSignal.timeout(10 * 60_000),
    });
    if (!res.ok || !res.body) throw new Error(`Téléchargement refusé (${res.status}).`);
    if (!rt.download.total) {
      const length = Number(res.headers.get("content-length"));
      if (Number.isFinite(length) && length > 0) rt.download.total = length;
    }

    const hash1 = details.sha1 ? crypto.createHash("sha1") : null;
    const hash256 = details.sha256 ? crypto.createHash("sha256") : null;
    const out = fs.createWriteStream(tmp);
    for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
      const buf = Buffer.from(chunk);
      hash1?.update(buf);
      hash256?.update(buf);
      if (!out.write(buf)) await new Promise<void>((resolve) => out.once("drain", resolve));
      rt.download.received += buf.length;
      if (rt.download.received % (1024 * 1024) < buf.length) {
        broadcast(rt, { type: "download", download: rt.download });
      }
    }
    await new Promise<void>((resolve) => out.end(() => resolve()));

    if (details.sha1 && hash1 && hash1.digest("hex") !== details.sha1) {
      throw new Error("Le fichier téléchargé est incomplet ou corrompu. Réessayez.");
    }
    if (details.sha256 && hash256 && hash256.digest("hex") !== details.sha256) {
      throw new Error("Le fichier téléchargé est incomplet ou corrompu. Réessayez.");
    }
    fs.renameSync(tmp, target);
    rt.download.done = true;
    rt.meta.installed = !installer;
    saveMeta(rt);
    const sizeMb = Math.max(1, Math.round((rt.download.total || rt.download.received) / 1048576));
    pushLine(rt, `[lighthousecraft] ${sw?.name ?? rt.meta.type} ${rt.meta.version} téléchargé (${sizeMb} Mo).`);
    if (rt.status === "downloading") setStatus(rt, "stopped");
    else setStatus(rt, rt.status);
    broadcast(rt, { type: "download", download: rt.download });
  } catch (err) {
    fs.rmSync(tmp, { force: true });
    const message = err instanceof Error ? err.message : "Téléchargement impossible.";
    if (rt.download) {
      rt.download.error = message;
      rt.download.done = false;
    }
    pushLine(rt, `[lighthousecraft] Erreur : ${message}`);
    broadcast(rt, { type: "download", download: rt.download });
    throw err;
  }
}

// -------------------------------------------------------------------- create

export async function createServer(input: Partial<ServerConfig>) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new HttpError(400, "Le nom du serveur est obligatoire.");
  const type = String(input.type ?? "vanilla");
  if (!isSoftwareId(type)) {
    throw new HttpError(400, "Ce type de serveur n'est pas disponible.");
  }
  const version = String(input.version ?? "").trim();
  if (!version) throw new HttpError(400, "Choisissez une version de Minecraft.");

  const port = Number(input.port ?? 25565);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new HttpError(400, "Le port doit être un nombre entre 1 et 65535.");
  }

  const memoryMb = Number(input.memoryMb ?? 2048);
  if (!Number.isInteger(memoryMb) || memoryMb < 512) {
    throw new HttpError(400, "La mémoire doit être d'au moins 512 Mo.");
  }

  const bedrock = isBedrock(type);
  const totalRamMb = Math.floor(os.totalmem() / 1048576);
  const warnings: string[] = [];
  if (!bedrock && memoryMb > totalRamMb * 0.8) {
    warnings.push(
      `La mémoire demandée (${(memoryMb / 1024).toFixed(1)} Go) dépasse la RAM de la machine (${(totalRamMb / 1024).toFixed(1)} Go). Le serveur risque de planter.`,
    );
  }
  if ((os.cpus().length || 1) < 2) warnings.push("Le processeur a moins de 2 cœurs : le serveur sera lent.");
  for (const other of runtimes.values()) {
    if (other.meta.port === port && other.status !== "stopped" && other.status !== "crashed") {
      warnings.push(`Le port ${port} est déjà utilisé par le serveur « ${other.meta.name} ».`);
    }
  }

  const world: WorldSettings = {
    name: String(input.world?.name ?? "world").trim() || "world",
    seed: String(input.world?.seed ?? "").trim(),
    type: String(input.world?.type ?? "normal"),
    difficulty: String(input.world?.difficulty ?? "normal"),
    gamemode: String(input.world?.gamemode ?? "survival"),
  };

  const config: ServerConfig = {
    name,
    type,
    version,
    memoryMb,
    players: Number(input.players ?? 10),
    cpus: input.cpus ? Number(input.cpus) : null,
    jvmArgs: String(input.jvmArgs ?? "").trim(),
    port,
    accessMode: input.accessMode ?? "vpn",
    world,
  };

  const proxy = isProxy(type);
  let id = slug(name);
  while (runtimes.has(id) || fs.existsSync(path.join(SERVERS_DIR, id))) {
    id = `${slug(name)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  const dir = serverDir(id);
  fs.mkdirSync(dir, { recursive: true });
  if (bedrock) {
    fs.writeFileSync(
      path.join(dir, "server.properties"),
      buildBedrockProperties({ name, port, world, players: config.players }),
    );
  } else if (!proxy) {
    fs.writeFileSync(path.join(dir, "server.properties"), buildProperties({ name, port, world }));
  }

  const meta: ServerMeta = {
    ...config,
    id,
    createdAt: new Date().toISOString(),
    javaMajorRequired: bedrock ? 0 : javaMajorFor(type, version),
    javaPath: null,
    eulaAccepted: proxy || bedrock,
    softwareVersion: null,
    installed: !isInstaller(type),
  };

  const rt: Runtime = {
    meta,
    dir,
    status: "downloading",
    proc: null,
    download: { received: 0, total: 0, done: false, error: null },
    lines: [],
    cause: null,
    ready: false,
    startedAt: null,
    exitCode: null,
    clients: new Set(),
  };
  runtimes.set(id, rt);
  saveMeta(rt);
  pushLine(rt, `[lighthousecraft] Dossier créé : ${dir}`);
  pushLine(rt, `[lighthousecraft] Téléchargement de ${getSoftware(type)?.name ?? type} ${version}…`);
  downloadServer(rt).catch(() => {
    /* error already reported in download.error */
  });

  return { server: publicView(rt), warnings };
}

// --------------------------------------------------------------------- EULA

export function acceptEula(id: string) {
  const rt = get(id);
  fs.writeFileSync(
    eulaPath(rt),
    `# Accepte dans l'application LighthouseCraft le ${new Date().toISOString()}\neula=true\n`,
  );
  rt.meta.eulaAccepted = true;
  saveMeta(rt);
  pushLine(rt, "[lighthousecraft] EULA de Minecraft acceptée par l'utilisateur.");
  return publicView(rt);
}

// ---------------------------------------------------------------- settings

const PROP_KEY_RE = /^[A-Za-z0-9_.-]+$/;

function propertiesPath(rt: Runtime) {
  return path.join(rt.dir, "server.properties");
}

/** Read server.properties as ordered key/value pairs (comments and blank lines are ignored). */
function readPropertiesFile(rt: Runtime): { key: string; value: string }[] {
  let raw = "";
  try {
    raw = fs.readFileSync(propertiesPath(rt), "utf8");
  } catch {
    return [];
  }
  const entries: { key: string; value: string }[] = [];
  const seen = new Map<string, number>();
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("!")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    if (!key) continue;
    const value = line.slice(eq + 1);
    const index = seen.get(key);
    if (index !== undefined) entries[index].value = value;
    else {
      seen.set(key, entries.length);
      entries.push({ key, value });
    }
  }
  return entries;
}

/** Everything the settings screen needs: EULA, server.properties, memory and Java arguments. */
export function getSettings(id: string) {
  const rt = get(id);
  const proxy = isProxy(rt.meta.type);
  const bedrock = isBedrock(rt.meta.type);
  return {
    proxy,
    bedrock,
    eulaAccepted: rt.meta.eulaAccepted || eulaAccepted(rt),
    started: rt.proc !== null,
    memoryMb: rt.meta.memoryMb,
    jvmArgs: rt.meta.jvmArgs,
    properties: proxy ? [] : readPropertiesFile(rt),
  };
}

function writeEula(rt: Runtime, accept: boolean) {
  fs.writeFileSync(
    eulaPath(rt),
    accept
      ? `# Accepte dans l'application LighthouseCraft le ${new Date().toISOString()}\neula=true\n`
      : `# Refus enregistre dans l'application LighthouseCraft le ${new Date().toISOString()}\neula=false\n`,
  );
  rt.meta.eulaAccepted = accept;
  pushLine(
    rt,
    accept
      ? "[lighthousecraft] EULA de Minecraft acceptée par l'utilisateur."
      : "[lighthousecraft] EULA de Minecraft refusée par l'utilisateur.",
  );
}

export function saveSettings(id: string, input: unknown) {
  const rt = get(id);
  const proxy = isProxy(rt.meta.type);
  const bedrock = isBedrock(rt.meta.type);
  if (rt.proc) throw new HttpError(409, "Arrêtez le serveur avant de modifier ses paramètres.");
  const body = (input ?? {}) as Record<string, unknown>;

  // Application settings: memory and Java arguments.
  if (body.memoryMb !== undefined) {
    const memory = Number(body.memoryMb);
    if (!Number.isInteger(memory) || memory < 512 || memory > 1024 * 1024) {
      throw new HttpError(400, "La mémoire doit être un nombre de Mo, au moins 512.");
    }
    rt.meta.memoryMb = memory;
  }
  if (body.jvmArgs !== undefined) {
    const args = String(body.jvmArgs ?? "").trim();
    if (/[\r\n]/.test(args)) throw new HttpError(400, "Les arguments Java doivent tenir sur une ligne.");
    rt.meta.jvmArgs = args;
  }

  // server.properties
  if (!proxy && (body.properties !== undefined || body.removeProperties !== undefined)) {
    const incoming = new Map<string, string>();
    if (body.properties !== undefined) {
      if (typeof body.properties !== "object" || body.properties === null || Array.isArray(body.properties)) {
        throw new HttpError(400, "Format des propriétés invalide.");
      }
      for (const [rawKey, rawValue] of Object.entries(body.properties as Record<string, unknown>)) {
        const key = String(rawKey).trim();
        if (!PROP_KEY_RE.test(key)) throw new HttpError(400, `Nom de propriété invalide : « ${key} ».`);
        const value = String(rawValue ?? "").replace(/[\r\n]+/g, " ").trim();
        incoming.set(key, value);
      }
      if (incoming.has("server-port")) {
        const port = Number(incoming.get("server-port"));
        if (!Number.isInteger(port) || port < 1 || port > 65535) {
          throw new HttpError(400, "Le port doit être un nombre entre 1 et 65535.");
        }
      }
    }
    const toRemove = new Set<string>();
    if (body.removeProperties !== undefined) {
      if (!Array.isArray(body.removeProperties)) throw new HttpError(400, "Format des propriétés invalide.");
      for (const rawKey of body.removeProperties) {
        const key = String(rawKey).trim();
        if (!PROP_KEY_RE.test(key)) throw new HttpError(400, `Nom de propriété invalide : « ${key} ».`);
        toRemove.add(key);
      }
    }

    const existing = readPropertiesFile(rt);
    const lines: string[] = [];
    const written = new Set<string>();
    for (const entry of existing) {
      if (toRemove.has(entry.key)) continue;
      if (incoming.has(entry.key)) {
        lines.push(`${entry.key}=${incoming.get(entry.key)}`);
        written.add(entry.key);
      } else {
        lines.push(`${entry.key}=${entry.value}`);
        written.add(entry.key);
      }
    }
    for (const [key, value] of incoming) {
      if (!written.has(key) && !toRemove.has(key)) lines.push(`${key}=${value}`);
    }
    fs.writeFileSync(propertiesPath(rt), `# Fichier modifie dans LighthouseCraft\n${lines.join("\n")}\n`);

    // Keep application metadata in sync with the important properties.
    const port = incoming.get("server-port");
    if (port !== undefined) rt.meta.port = Number(port);
    const levelName = incoming.get("level-name");
    if (levelName) rt.meta.world.name = levelName;
    const seed = incoming.get("level-seed");
    if (seed !== undefined) rt.meta.world.seed = seed;
    const levelType = incoming.get("level-type");
    if (levelType) rt.meta.world.type = levelType.replace(/^minecraft:/, "");
    const difficulty = incoming.get("difficulty");
    if (difficulty) rt.meta.world.difficulty = difficulty;
    const gamemode = incoming.get("gamemode");
    if (gamemode) rt.meta.world.gamemode = gamemode;
  }

  // Minecraft EULA (Java only; Bedrock Dedicated Server has no eula.txt)
  if (!proxy && !bedrock && body.eulaAccepted !== undefined) {
    if (typeof body.eulaAccepted !== "boolean") throw new HttpError(400, "Valeur EULA invalide.");
    writeEula(rt, body.eulaAccepted);
  }

  saveMeta(rt);
  pushLine(rt, "[lighthousecraft] Paramètres enregistrés.");
  return { server: publicView(rt), settings: getSettings(id) };
}

// ------------------------------------------------------------------ players

const PLAYER_NAME_RE = /^[A-Za-z0-9_]{3,16}$/;

function readJsonArray(filePath: string): any[] {
  try {
    const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function writeJsonArray(filePath: string, data: unknown[]) {
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, filePath);
}

/** UUID used by Minecraft for offline-mode accounts (MD5 of "OfflinePlayer:<name>"). */
function offlineUuid(name: string) {
  const hash = crypto.createHash("md5").update(`OfflinePlayer:${name}`, "utf8").digest();
  hash[6] = (hash[6] & 0x0f) | 0x30;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function onlineModeOf(rt: Runtime) {
  const props = new Map(readPropertiesFile(rt).map((entry) => [entry.key, entry.value]));
  return (props.get("online-mode") ?? "true").trim().toLowerCase() !== "false";
}

function validatePlayerName(rawName: unknown) {
  const name = String(rawName ?? "").trim();
  if (!PLAYER_NAME_RE.test(name)) {
    throw new HttpError(400, "Pseudo invalide : 3 à 16 caractères (lettres, chiffres, souligné).");
  }
  return name;
}

/** Look up a premium account on Mojang, or compute the offline UUID. */
async function resolvePlayer(name: string, onlineMode: boolean): Promise<{ uuid: string; name: string }> {
  if (!onlineMode) return { uuid: offlineUuid(name), name };
  let res: globalThis.Response;
  try {
    res = await fetch(`https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(name)}`, {
      headers: { "User-Agent": HTTP_UA, Accept: "application/json" },
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new HttpError(502, "Impossible de joindre Mojang pour vérifier le compte. Réessayez plus tard.");
  }
  if (res.status === 404 || res.status === 204) {
    throw new HttpError(404, `Le compte Minecraft « ${name} » est introuvable. Vérifiez le pseudo (compte premium).`);
  }
  if (!res.ok) throw new HttpError(502, `Mojang a refusé la recherche du compte (${res.status}). Réessayez plus tard.`);
  const data = (await res.json().catch(() => null)) as { id?: string; name?: string } | null;
  if (!data?.id || !/^[0-9a-f]{32}$/i.test(data.id)) {
    throw new HttpError(502, "Réponse de Mojang invalide. Réessayez plus tard.");
  }
  const id = data.id.toLowerCase();
  return {
    uuid: `${id.slice(0, 8)}-${id.slice(8, 12)}-${id.slice(12, 16)}-${id.slice(16, 20)}-${id.slice(20)}`,
    name: data.name ? String(data.name) : name,
  };
}

function assertPlayersEditable(rt: Runtime) {
  if (isProxy(rt.meta.type)) {
    throw new HttpError(400, "Les proxys n'utilisent pas la liste blanche ni les opérateurs Minecraft.");
  }
  if (isBedrock(rt.meta.type)) {
    throw new HttpError(
      400,
      "Bedrock n'utilise pas la liste blanche ni les opérateurs de Java. Gérez-les dans le jeu ou dans allowlist.json et permissions.json.",
    );
  }
  if (rt.proc) throw new HttpError(409, "Arrêtez le serveur avant de modifier les joueurs autorisés.");
}

/** Whitelist, operators and connection addresses for the players screen. */
export function getPlayers(id: string) {
  const rt = get(id);
  const proxy = isProxy(rt.meta.type);
  const bedrock = isBedrock(rt.meta.type);
  const props = new Map(readPropertiesFile(rt).map((entry) => [entry.key, entry.value]));
  const whitelistEnabled = bedrock
    ? (props.get("allow-list") ?? "false").trim().toLowerCase() === "true"
    : (props.get("white-list") ?? "false").trim().toLowerCase() === "true";
  const whitelist = bedrock
    ? []
    : readJsonArray(path.join(rt.dir, "whitelist.json"))
        .map((entry) => ({ uuid: String(entry.uuid ?? ""), name: String(entry.name ?? "") }))
        .filter((entry) => entry.name);
  const ops = bedrock
    ? []
    : readJsonArray(path.join(rt.dir, "ops.json"))
        .map((entry) => ({
          uuid: String(entry.uuid ?? ""),
          name: String(entry.name ?? ""),
          level: Number(entry.level ?? 4),
          bypassesPlayerLimit: Boolean(entry.bypassesPlayerLimit),
        }))
        .filter((entry) => entry.name);

  const addresses: { label: string; address: string }[] = [{ label: "Cette machine", address: `127.0.0.1:${rt.meta.port}` }];
  if (!proxy) {
    for (const [label, list] of Object.entries(os.networkInterfaces())) {
      for (const item of list ?? []) {
        if (item.family === "IPv4" && !item.internal) {
          addresses.push({ label, address: `${item.address}:${rt.meta.port}` });
        }
      }
    }
  }

  return {
    proxy,
    bedrock,
    started: rt.proc !== null,
    onlineMode: onlineModeOf(rt),
    whitelistEnabled,
    whitelist,
    ops,
    port: rt.meta.port,
    addresses,
  };
}

export async function addWhitelistPlayer(id: string, rawName: unknown) {
  const rt = get(id);
  assertPlayersEditable(rt);
  const name = validatePlayerName(rawName);
  const file = path.join(rt.dir, "whitelist.json");
  const entries = readJsonArray(file).filter((entry) => String(entry.name ?? "").toLowerCase() !== name.toLowerCase());
  const existing = readJsonArray(file).some((entry) => String(entry.name ?? "").toLowerCase() === name.toLowerCase());
  if (existing) throw new HttpError(409, `« ${name} » est déjà dans la liste blanche.`);
  const player = await resolvePlayer(name, onlineModeOf(rt));
  entries.push({ uuid: player.uuid, name: player.name });
  entries.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  writeJsonArray(file, entries);
  pushLine(rt, `[lighthousecraft] ${player.name} ajouté à la liste blanche.`);
  return getPlayers(id);
}

export function removeWhitelistPlayer(id: string, rawName: string) {
  const rt = get(id);
  assertPlayersEditable(rt);
  const name = String(rawName ?? "").trim();
  const file = path.join(rt.dir, "whitelist.json");
  const before = readJsonArray(file);
  const entries = before.filter((entry) => String(entry.name ?? "").toLowerCase() !== name.toLowerCase());
  if (entries.length === before.length) throw new HttpError(404, `« ${name} » n'est pas dans la liste blanche.`);
  writeJsonArray(file, entries);
  pushLine(rt, `[lighthousecraft] ${name} retiré de la liste blanche.`);
  return getPlayers(id);
}

export async function addOp(id: string, rawName: unknown, rawLevel: unknown) {
  const rt = get(id);
  assertPlayersEditable(rt);
  const name = validatePlayerName(rawName);
  const level = rawLevel === undefined ? 4 : Number(rawLevel);
  if (!Number.isInteger(level) || level < 1 || level > 4) {
    throw new HttpError(400, "Le niveau d'opérateur doit être compris entre 1 et 4.");
  }
  const file = path.join(rt.dir, "ops.json");
  const before = readJsonArray(file);
  if (before.some((entry) => String(entry.name ?? "").toLowerCase() === name.toLowerCase())) {
    throw new HttpError(409, `« ${name} » est déjà opérateur.`);
  }
  const player = await resolvePlayer(name, onlineModeOf(rt));
  const entries = [...before, { uuid: player.uuid, name: player.name, level, bypassesPlayerLimit: false }];
  entries.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  writeJsonArray(file, entries);
  pushLine(rt, `[lighthousecraft] ${player.name} nommé opérateur (niveau ${level}).`);
  return getPlayers(id);
}

export function removeOp(id: string, rawName: string) {
  const rt = get(id);
  assertPlayersEditable(rt);
  const name = String(rawName ?? "").trim();
  const file = path.join(rt.dir, "ops.json");
  const before = readJsonArray(file);
  const entries = before.filter((entry) => String(entry.name ?? "").toLowerCase() !== name.toLowerCase());
  if (entries.length === before.length) throw new HttpError(404, `« ${name} » n'est pas opérateur.`);
  writeJsonArray(file, entries);
  pushLine(rt, `[lighthousecraft] ${name} n'est plus opérateur.`);
  return getPlayers(id);
}

// ------------------------------------------------------------------- crashes

const CRASH_CAUSES: { pattern: RegExp; cause: string }[] = [
  {
    pattern: /UnsupportedClassVersionError|class file version \d+/i,
    cause: "Java est trop ancien pour cette version de Minecraft. Installez le Java demandé.",
  },
  {
    pattern: /OutOfMemoryError|Could not reserve enough space|insufficient memory/i,
    cause: "Pas assez de mémoire pour le serveur. Réduisez la mémoire demandée ou libérez de la RAM.",
  },
  {
    pattern: /Address already in use|FAILED TO BIND TO PORT|Perhaps a server is already running/i,
    cause: "Le port est déjà utilisé par un autre programme. Choisissez un autre port.",
  },
  {
    pattern: /Missing or unsupported mandatory dependencies|Incompatible mod set|Mod resolution failed/i,
    cause: "Un mod est incompatible avec ce serveur. Retirez-le du dossier mods.",
  },
  {
    pattern: /You need to agree to the EULA|eula=false/i,
    cause: "L'EULA n'est pas acceptée. Ouvrez le serveur et acceptez le contrat.",
  },
  {
    pattern: /Unrecognized VM option|Could not create the Java Virtual Machine/i,
    cause: "Les arguments Java avancés ne sont pas valides pour ce Java.",
  },
  {
    pattern: /Permission denied|java\.io\.FileNotFoundException|Read-only file system|EACCES/i,
    cause: "Le dossier du serveur n'est pas accessible en écriture.",
  },
  {
    pattern: /VCRUNTIME\d+\.dll|MSVCP\d+\.dll/i,
    cause: "Il manque le paquet Visual C++ Redistributable pour lancer Bedrock Dedicated Server.",
  },
];

function detectCause(rt: Runtime): string | null {
  if (!hasArtifact(rt)) return "Le fichier du serveur est absent. Créez un nouveau serveur.";
  const text = rt.lines.map((l) => l.line).join("\n");
  for (const rule of CRASH_CAUSES) if (rule.pattern.test(text)) return rule.cause;
  if (/Exception|ERROR/i.test(text)) {
    return "Le serveur s'est arrêté sur une erreur. Regardez les dernières lignes de la console.";
  }
  return null;
}

// --------------------------------------------------------------------- start

function attachOutput(rt: Runtime, proc: ChildProcess) {
  const handle = (chunk: Buffer) => {
    for (const rawLine of chunk.toString("utf8").split(/\r?\n/)) {
      const line = rawLine.replace(/\s+$/, "");
      if (!line) continue;
      pushLine(rt, line);
      if (rt.ready) continue;
      const done = isBedrock(rt.meta.type)
        ? /Server started\.?/i.test(line)
        : isProxy(rt.meta.type)
          ? /Done \([0-9.]+s\)!|Listening on/i.test(line)
          : /Done \([0-9.]+s\)!/.test(line);
      if (done) {
        rt.ready = true;
        if (rt.status === "starting") setStatus(rt, "running", null);
      }
    }
  };
  proc.stdout?.on("data", handle);
  proc.stderr?.on("data", handle);
}

/** Environment for Java processes: the chosen Java first on PATH (Forge run.sh/run.bat call "java"). */
function javaEnv(java: JavaInstall): NodeJS.ProcessEnv {
  const binDir = path.dirname(java.path);
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    JAVA_HOME: path.dirname(binDir),
    JAVA_TOOL_OPTIONS: "",
  };
  const pathKey = Object.keys(env).find((key) => key.toUpperCase() === "PATH") ?? "PATH";
  env[pathKey] = `${binDir}${path.delimiter}${env[pathKey] ?? ""}`;
  return env;
}

function installerArgs(rt: Runtime): string[] {
  if (rt.meta.type === "quilt") {
    const args = ["-jar", "installer.jar", "install", "server", rt.meta.version];
    if (rt.meta.softwareVersion) args.push(rt.meta.softwareVersion);
    // The Quilt installer parses its own quotes: keep them inside the argument.
    args.push(`--install-dir="${rt.dir}"`, "--download-server");
    return args;
  }
  return ["-jar", "installer.jar", "--installServer"];
}

/** Quilt may install into a "server" sub-folder depending on its version; move files up. */
function promoteSubfolder(rt: Runtime) {
  const sub = path.join(rt.dir, "server");
  if (!fs.existsSync(path.join(sub, "quilt-server-launch.jar"))) return;
  for (const entry of fs.readdirSync(sub)) {
    const from = path.join(sub, entry);
    const to = path.join(rt.dir, entry);
    fs.rmSync(to, { recursive: true, force: true });
    fs.renameSync(from, to);
  }
  fs.rmSync(sub, { recursive: true, force: true });
}

async function runInstaller(rt: Runtime, java: JavaInstall): Promise<void> {
  const sw = getSoftware(rt.meta.type);
  setStatus(rt, "installing", null);
  pushLine(rt, `[lighthousecraft] Installation de ${sw?.name ?? rt.meta.type} ${rt.meta.version} (une seule fois)…`);
  const args = installerArgs(rt);
  pushLine(rt, `[lighthousecraft] Commande : "${java.path}" ${args.join(" ")}`);

  const code = await new Promise<number | null>((resolve) => {
    let settled = false;
    const finish = (value: number | null) => {
      if (settled) return;
      settled = true;
      rt.proc = null;
      resolve(value);
    };
    const proc = spawn(java.path, args, {
      cwd: rt.dir,
      windowsHide: true,
      env: javaEnv(java),
    });
    rt.proc = proc;
    attachOutput(rt, proc);
    proc.on("error", (err) => {
      pushLine(rt, `[lighthousecraft] Impossible de lancer Java : ${err.message}`);
      finish(-1);
    });
    proc.on("close", (exitCode) => finish(exitCode));
  });

  if (code !== 0) {
    rt.cause = "L'installation du serveur a échoué. Regardez la console pour voir pourquoi.";
    setStatus(rt, "crashed", rt.cause);
    throw new HttpError(500, rt.cause, { log: rt.lines.slice(-30) });
  }

  promoteSubfolder(rt);
  rt.meta.installed = true;
  saveMeta(rt);
  pushLine(rt, "[lighthousecraft] Installation terminée.");
}

/**
 * -Xmx is the maximum memory. Following the Minecraft Wiki tutorial, -Xms is kept smaller
 * (a quarter of the maximum) so Java can give memory back to the system running other programs.
 */
function initialMemoryMb(maxMb: number) {
  return Math.max(256, Math.round(maxMb / 4));
}

function memoryArgs(rt: Runtime) {
  return [
    `-Xms${initialMemoryMb(rt.meta.memoryMb)}M`,
    `-Xmx${rt.meta.memoryMb}M`,
    ...(rt.meta.jvmArgs ? rt.meta.jvmArgs.split(/\s+/).filter(Boolean) : []),
  ];
}

function writeJvmArgs(rt: Runtime) {
  fs.writeFileSync(
    path.join(rt.dir, "user_jvm_args.txt"),
    `# Genere par LighthouseCraft\n${memoryArgs(rt).join("\n")}\n`,
  );
}

type Launch = { command: string; args: string[] };

function bedrockEnv(rt: Runtime): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  if (process.platform !== "win32") {
    // The Bedrock server looks for its shared libraries in the current folder.
    env.LD_LIBRARY_PATH = `${rt.dir}${path.delimiter}${env.LD_LIBRARY_PATH ?? ""}`;
  }
  return env;
}

function buildLaunch(rt: Runtime, java: JavaInstall | null): Launch {
  const type = rt.meta.type;
  if (isBedrock(type)) {
    const exe = bedrockExePath(rt);
    if (!fs.existsSync(exe)) {
      throw new HttpError(409, "Le fichier de lancement de Bedrock est absent. Recréez le serveur.");
    }
    return { command: exe, args: [] };
  }
  if (!java) throw new HttpError(500, "Java est introuvable.");
  const mem = memoryArgs(rt);

  if (type === "forge" || type === "neoforge") {
    writeJvmArgs(rt);
    const runBat = path.join(rt.dir, "run.bat");
    const runSh = path.join(rt.dir, "run.sh");
    if (process.platform === "win32" && fs.existsSync(runBat)) {
      return { command: process.env.ComSpec || "cmd.exe", args: ["/d", "/s", "/c", "run.bat", "nogui"] };
    }
    if (fs.existsSync(runSh)) {
      return { command: process.platform === "win32" ? "bash" : "/bin/sh", args: ["run.sh", "nogui"] };
    }
    // Old Forge versions produce a runnable forge-*.jar instead of run scripts.
    const jar = fs
      .readdirSync(rt.dir)
      .find((file) => /^(forge|neoforge)-.+\.jar$/i.test(file) && !/installer|sources|shim/i.test(file));
    if (jar) return { command: java.path, args: [...mem, "-jar", jar, "nogui"] };
    throw new HttpError(500, "Les fichiers de lancement de Forge sont introuvables.");
  }

  const jar = type === "quilt" ? "quilt-server-launch.jar" : "server.jar";
  if (!fs.existsSync(path.join(rt.dir, jar))) {
    throw new HttpError(409, "Le fichier de lancement du serveur est absent. Recréez le serveur.");
  }
  return { command: java.path, args: [...mem, "-jar", jar, ...(isProxy(type) ? [] : ["--nogui"])] };
}

export async function startServer(id: string, options: { javaPath?: string } = {}) {
  const rt = get(id);
  if (rt.proc) throw new HttpError(409, "Le serveur est déjà démarré.");
  const sw = getSoftware(rt.meta.type);
  if (!sw) throw new HttpError(400, "Type de serveur inconnu.");
  if (!hasArtifact(rt)) throw new HttpError(409, "Le fichier du serveur est encore en téléchargement.");
  const proxy = sw.kind === "proxy";
  const bedrock = isBedrock(rt.meta.type);
  if (!proxy && !bedrock && !eulaAccepted(rt)) {
    throw new HttpError(409, "Vous devez accepter l'EULA de Minecraft avant de démarrer le serveur.");
  }

  const portState = bedrock ? await checkPortUdp(rt.meta.port) : await checkPort(rt.meta.port);
  if (!portState.free) throw new HttpError(409, portState.message);

  const required = rt.meta.javaMajorRequired;
  let java: JavaInstall | null = null;
  if (!bedrock) {
    if (options.javaPath) {
      const installs = detectJava();
      java = installs.find((j) => j.path === options.javaPath) ?? null;
      if (!java) throw new HttpError(400, "Ce Java n'est plus disponible sur la machine.");
    } else if (rt.meta.javaPath) {
      const installs = detectJava(true);
      java = installs.find((j) => j.path === rt.meta.javaPath) ?? null;
    }
    if (!java) java = pickJava(detectJava(true), required);

    if (!java) {
      const installs = detectJava(true);
      throw new HttpError(409, `Java ${required} est nécessaire pour ${sw.name} ${rt.meta.version}.`, {
        needJava: required,
        installs,
      });
    }
    if (java.major < required) {
      throw new HttpError(409, `Java ${required} est nécessaire, mais ce Java est plus ancien.`, {
        needJava: required,
        installs: detectJava(),
      });
    }

    rt.meta.javaPath = java.path;
    saveMeta(rt);
  }

  rt.lines = [];
  rt.cause = null;
  rt.ready = false;
  rt.exitCode = null;
  rt.startedAt = Date.now();

  if (!bedrock && isInstaller(rt.meta.type) && !rt.meta.installed && java) {
    await runInstaller(rt, java);
    if (rt.status === "stopping") {
      setStatus(rt, "stopped", null);
      throw new HttpError(409, "Démarrage annulé.");
    }
  }

  const launch = buildLaunch(rt, java);
  setStatus(rt, "starting");
  if (bedrock) {
    pushLine(rt, `[lighthousecraft] Bedrock Dedicated Server ${rt.meta.version}`);
  } else if (java) {
    pushLine(rt, `[lighthousecraft] Java ${java.version} (${java.path})`);
  }
  pushLine(rt, `[lighthousecraft] Commande : "${launch.command}" ${launch.args.join(" ")}`);

  const proc = spawn(launch.command, launch.args, {
    cwd: rt.dir,
    windowsHide: true,
    env: bedrock ? bedrockEnv(rt) : javaEnv(java as JavaInstall),
  });
  rt.proc = proc;
  attachOutput(rt, proc);

  proc.on("error", (err) => {
    pushLine(rt, `[lighthousecraft] Impossible de lancer ${bedrock ? "Bedrock Dedicated Server" : "Java"} : ${err.message}`);
    rt.cause = bedrock
      ? "Bedrock Dedicated Server n'a pas pu démarrer. Vérifiez le paquet Visual C++ Redistributable (Windows) et les droits du dossier."
      : "Java n'a pas pu démarrer. Vérifiez le chemin de Java.";
    rt.proc = null;
    setStatus(rt, "crashed", rt.cause);
  });

  proc.on("close", (code) => {
    const wasStopping = rt.status === "stopping";
    rt.proc = null;
    rt.exitCode = code ?? null;
    if (wasStopping) {
      pushLine(rt, "[lighthousecraft] Serveur arrêté.");
      setStatus(rt, "stopped", null);
      return;
    }
    const cause = detectCause(rt);
    pushLine(rt, `[lighthousecraft] Le serveur s'est arrêté (code ${code ?? "inconnu"}).`);
    setStatus(rt, "crashed", cause ?? "Arrêt inattendu du serveur.");
  });

  return publicView(rt);
}

export async function stopServer(id: string) {
  const rt = get(id);
  if (!rt.proc) return publicView(rt);
  setStatus(rt, "stopping", null);
  pushLine(rt, "[lighthousecraft] Arrêt demandé…");
  try {
    rt.proc.stdin.write(`${stopWord(rt)}\n`);
  } catch {
    /* process may already be gone */
  }
  const proc = rt.proc;
  setTimeout(() => {
    if (rt.proc === proc) {
      pushLine(rt, "[lighthousecraft] Le serveur ne répond pas, arrêt forcé.");
      proc.kill("SIGKILL");
    }
  }, 30_000);
  return publicView(rt);
}

/** Ask every running server to stop, then force-kill after the timeout. */
export async function shutdownAll(timeoutMs = 18_000): Promise<void> {
  const running = [...runtimes.values()].filter((rt) => rt.proc);
  await Promise.all(
    running.map((rt) => {
      const proc = rt.proc;
      if (!proc) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          if (rt.proc === proc) {
            pushLine(rt, "[lighthousecraft] Le serveur ne répond pas, arrêt forcé.");
            proc.kill("SIGKILL");
          }
        }, timeoutMs);
        timer.unref();
        proc.once("close", () => {
          clearTimeout(timer);
          resolve();
        });
        try {
          proc.stdin.write(`${stopWord(rt)}\n`);
        } catch {
          /* process may already be gone */
        }
      });
    }),
  );
}

export function sendCommand(id: string, command: string) {
  const rt = get(id);
  if (!rt.proc) throw new HttpError(409, "Le serveur n'est pas démarré.");
  const cmd = command.trim();
  if (!cmd) throw new HttpError(400, "La commande est vide.");
  rt.proc.stdin.write(`${cmd}\n`);
  pushLine(rt, `> ${cmd}`);
  broadcast(rt, { type: "input", line: cmd });
  return { ok: true };
}

// ---------------------------------------------------------------- live stream

export function subscribe(id: string, res: Response) {
  const rt = get(id);
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.write(
    `data: ${JSON.stringify({
      type: "snapshot",
      status: rt.status,
      cause: rt.cause,
      download: rt.download,
      lines: rt.lines.slice(-500),
    })}\n\n`,
  );
  rt.clients.add(res);
  const ping = setInterval(() => res.write(": ping\n\n"), 20_000);
  res.on("close", () => {
    clearInterval(ping);
    rt.clients.delete(res);
  });
}
