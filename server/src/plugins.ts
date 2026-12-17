/**
 * Plugin downloads for plugin-capable servers (Paper, Purpur, Folia).
 * Mods and modpacks are excluded on purpose: only Modrinth "plugin" projects.
 */
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

import { HttpError, getServerInfo } from "./servers.js";
import { HTTP_UA } from "./software.js";

/** Modrinth loader names accepted by each server type. */
const LOADERS: Record<string, string[]> = {
  paper: ["paper", "spigot", "bukkit"],
  purpur: ["purpur", "paper", "spigot", "bukkit"],
  folia: ["folia", "paper", "spigot", "bukkit"],
};

function loadersFor(type: string): string[] | null {
  return LOADERS[type] ?? null;
}

async function modrinth<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { "User-Agent": HTTP_UA, Accept: "application/json" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new HttpError(502, `Modrinth est indisponible (${res.status}).`);
  return (await res.json()) as T;
}

function pluginsDir(serverDir: string) {
  return path.join(serverDir, "plugins");
}

export function listPlugins(id: string) {
  const info = getServerInfo(id);
  const loaders = loadersFor(info.type);
  const dir = pluginsDir(info.dir);
  let files: { fileName: string; size: number }[] = [];
  if (fs.existsSync(dir)) {
    files = fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && /\.jar$/i.test(entry.name) && !entry.name.endsWith(".tmp"))
      .map((entry) => ({
        fileName: entry.name,
        size: fs.statSync(path.join(dir, entry.name)).size,
      }))
      .sort((a, b) => a.fileName.localeCompare(b.fileName));
  }
  return { supported: Boolean(loaders), loaders: loaders ?? [], plugins: files };
}

export async function searchPlugins(id: string, query: string) {
  const info = getServerInfo(id);
  const loaders = loadersFor(info.type);
  if (!loaders) throw new HttpError(400, "Ce type de serveur n'utilise pas de plugins.");

  const facets = [
    ["project_type:plugin"],
    [`versions:${info.version}`],
    loaders.map((loader) => `categories:${loader}`),
  ];
  const url =
    `https://api.modrinth.com/v2/search?limit=15&index=relevance` +
    `&query=${encodeURIComponent(query)}&facets=${encodeURIComponent(JSON.stringify(facets))}`;
  const data = await modrinth<{ hits: any[] }>(url);
  const hits = (data.hits ?? [])
    .filter((hit) => !Array.isArray(hit.all_project_types) || hit.all_project_types.includes("plugin"))
    .map((hit) => ({
      projectId: String(hit.project_id ?? ""),
      slug: String(hit.slug ?? ""),
      title: String(hit.title ?? ""),
      description: String(hit.description ?? ""),
      author: String(hit.author ?? ""),
      downloads: Number(hit.downloads ?? 0),
      iconUrl: hit.icon_url ? String(hit.icon_url) : null,
    }));
  return { hits };
}

export async function installPlugin(id: string, projectId: string) {
  const info = getServerInfo(id);
  const loaders = loadersFor(info.type);
  if (!loaders) throw new HttpError(400, "Ce type de serveur n'utilise pas de plugins.");
  if (!/^[A-Za-z0-9_-]+$/.test(projectId)) throw new HttpError(400, "Projet de plugin invalide.");

  const params = new URLSearchParams({
    loaders: JSON.stringify(loaders),
    game_versions: JSON.stringify([info.version]),
  });
  const versions = await modrinth<any[]>(
    `https://api.modrinth.com/v2/project/${encodeURIComponent(projectId)}/version?${params.toString()}`,
  );
  if (!Array.isArray(versions) || versions.length === 0) {
    throw new HttpError(404, "Aucune version de ce plugin ne convient à ce serveur.");
  }
  const version = versions.find((v) => v.version_type === "release") ?? versions[0];
  const files: any[] = Array.isArray(version.files) ? version.files : [];
  const file = files.find((f) => f.primary) ?? files[0];
  if (!file?.url) throw new HttpError(404, "Fichier du plugin introuvable.");

  const rawName = path.basename(String(file.filename ?? "plugin.jar"));
  const fileName = rawName.replace(/[^\w.\-+() ]/g, "_");
  if (!fileName.toLowerCase().endsWith(".jar")) throw new HttpError(400, "Le fichier du plugin n'est pas un fichier .jar.");

  const dir = pluginsDir(info.dir);
  fs.mkdirSync(dir, { recursive: true });
  const res = await fetch(String(file.url), {
    headers: { "User-Agent": HTTP_UA },
    redirect: "follow",
    signal: AbortSignal.timeout(5 * 60_000),
  });
  if (!res.ok || !res.body) throw new HttpError(502, `Téléchargement du plugin impossible (${res.status}).`);

  const target = path.join(dir, fileName);
  const tmp = `${target}.tmp`;
  try {
    await pipeline(Readable.fromWeb(res.body as any), fs.createWriteStream(tmp));
    fs.renameSync(tmp, target);
  } catch (err) {
    fs.rmSync(tmp, { force: true });
    throw err;
  }

  return {
    installed: fileName,
    projectId,
    title: String(version.name || projectId),
    versionNumber: String(version.version_number ?? ""),
  };
}
