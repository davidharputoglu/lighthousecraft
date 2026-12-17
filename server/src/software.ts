/**
 * Catalogue of the server software (and proxies) the app can download and install.
 * Mods and modpacks are not handled here on purpose.
 */
import { getVersionDetails, guessJavaMajor, listVersions } from "./versions.js";

export const HTTP_UA = "LighthouseCraft/0.1.7 (self-hosted Minecraft server manager)";

export type SoftwareId =
  | "vanilla"
  | "paper"
  | "purpur"
  | "folia"
  | "fabric"
  | "quilt"
  | "forge"
  | "neoforge"
  | "velocity"
  | "waterfall"
  | "bungeecord"
  | "bedrock";

export type Software = {
  id: SoftwareId;
  name: string;
  kind: "server" | "proxy";
  description: string;
  /** "bedrock" = Minecraft Bedrock Dedicated Server (no Java, runs on Windows and Linux). */
  edition?: "java" | "bedrock";
  /** The software accepts Bukkit/Spigot/Paper style plugins. */
  plugins: boolean;
  /** The software loads mods. */
  mods: boolean;
  /** "installer": an installer jar must be run once before the first start. "bedrock": official zip archive. */
  install: "jar" | "installer" | "bedrock";
};

export const SOFTWARE: Software[] = [
  {
    id: "vanilla",
    name: "Vanilla",
    kind: "server",
    description: "Le serveur officiel de Mojang. Ni mod, ni plugin.",
    plugins: false,
    mods: false,
    install: "jar",
  },
  {
    id: "paper",
    name: "Paper",
    kind: "server",
    description: "Rapide, accepte les plugins Spigot et Bukkit.",
    plugins: true,
    mods: false,
    install: "jar",
  },
  {
    id: "purpur",
    name: "Purpur",
    kind: "server",
    description: "Paper avec beaucoup d'options de jeu en plus.",
    plugins: true,
    mods: false,
    install: "jar",
  },
  {
    id: "folia",
    name: "Folia",
    kind: "server",
    description: "Paper multithread pour de gros serveurs. Plugins compatibles Folia.",
    plugins: true,
    mods: false,
    install: "jar",
  },
  {
    id: "fabric",
    name: "Fabric",
    kind: "server",
    description: "Chargeur de mods léger, à jour rapidement.",
    plugins: false,
    mods: true,
    install: "jar",
  },
  {
    id: "quilt",
    name: "Quilt",
    kind: "server",
    description: "Proche de Fabric. Accepte aussi la plupart des mods Fabric.",
    plugins: false,
    mods: true,
    install: "installer",
  },
  {
    id: "forge",
    name: "Forge",
    kind: "server",
    description: "Le chargeur de mods classique.",
    plugins: false,
    mods: true,
    install: "installer",
  },
  {
    id: "neoforge",
    name: "NeoForge",
    kind: "server",
    description: "Le successeur de Forge pour les versions récentes.",
    plugins: false,
    mods: true,
    install: "installer",
  },
  {
    id: "velocity",
    name: "Velocity",
    kind: "proxy",
    description: "Proxy moderne et rapide pour relier plusieurs serveurs.",
    plugins: false,
    mods: false,
    install: "jar",
  },
  {
    id: "waterfall",
    name: "Waterfall",
    kind: "proxy",
    description: "Proxy basé sur BungeeCord, maintenu par PaperMC.",
    plugins: false,
    mods: false,
    install: "jar",
  },
  {
    id: "bungeecord",
    name: "BungeeCord",
    kind: "proxy",
    description: "Le proxy historique pour relier plusieurs serveurs.",
    plugins: false,
    mods: false,
    install: "jar",
  },
  {
    id: "bedrock",
    name: "Bedrock Dedicated Server",
    kind: "server",
    edition: "bedrock",
    description: "Le serveur officiel Minecraft Bedrock. Windows et Linux, sans Java.",
    plugins: false,
    mods: false,
    install: "bedrock",
  },
];

const byId = new Map<string, Software>(SOFTWARE.map((s) => [s.id, s]));

export function isSoftwareId(id: string): id is SoftwareId {
  return byId.has(id);
}

export function getSoftware(id: string): Software | undefined {
  return byId.get(id);
}

export function isProxy(type: string): boolean {
  return getSoftware(type)?.kind === "proxy";
}

export function isInstaller(type: string): boolean {
  return getSoftware(type)?.install === "installer";
}

export function isBedrock(type: string): boolean {
  return getSoftware(type)?.edition === "bedrock";
}

// ------------------------------------------------------------------- helpers

export type TypeVersion = { id: string; type: "release" | "snapshot"; releaseTime: string };

export type ResolvedDownload = {
  url: string;
  /** File name given by the source (the app saves installers as installer.jar). */
  fileName: string;
  size?: number;
  sha1?: string;
  sha256?: string;
  /** Loader / build version actually picked. */
  softwareVersion: string;
};

function sourceName(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

async function fetchText(url: string, timeoutMs = 30_000): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": HTTP_UA, Accept: "*/*" },
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`Source indisponible (${res.status}) : ${sourceName(url)}.`);
  return res.text();
}

async function fetchJson<T>(url: string, timeoutMs = 30_000): Promise<T> {
  const text = await fetchText(url, timeoutMs);
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`Réponse illisible de ${sourceName(url)}.`);
  }
}

const cache = new Map<string, { at: number; data: unknown }>();

async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.data as T;
  const data = await load();
  cache.set(key, { at: Date.now(), data });
  return data;
}

function compareVersions(a: string, b: string): number {
  const pa = a.split(/[.\-+_]/);
  const pb = b.split(/[.\-+_]/);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const xa = pa[i];
    const xb = pb[i];
    if (xa === undefined) return -1;
    if (xb === undefined) return 1;
    const na = /^\d+$/.test(xa) ? Number(xa) : NaN;
    const nb = /^\d+$/.test(xb) ? Number(xb) : NaN;
    if (!Number.isNaN(na) && !Number.isNaN(nb)) {
      if (na !== nb) return na - nb;
    } else if (xa !== xb) {
      return xa < xb ? -1 : 1;
    }
  }
  return 0;
}

function maxVersion(list: string[]): string {
  return list.reduce((best, v) => (compareVersions(v, best) > 0 ? v : best), list[0]);
}

// ------------------------------------------------------------- PaperMC (Fill)

type FillBuild = {
  id: number;
  channel?: string;
  downloads?: Record<string, { name?: string; size?: number; url?: string; checksums?: { sha256?: string } }>;
};

type FillProject = { project: { id: string }; versions: Record<string, string[]> };

async function fillProject(project: string): Promise<FillProject> {
  return cached(`fill:${project}`, 10 * 60_000, () =>
    fetchJson<FillProject>(`https://fill.papermc.io/v3/projects/${project}`),
  );
}

async function fillLatestBuild(project: string, version: string): Promise<FillBuild> {
  const base = `https://fill.papermc.io/v3/projects/${project}/versions/${encodeURIComponent(version)}/builds`;
  try {
    return await fetchJson<FillBuild>(`${base}/latest`);
  } catch {
    const builds = await fetchJson<FillBuild[]>(base);
    const found = builds.find((b) => b.downloads?.["server:default"]?.url);
    if (!found) throw new Error(`${project} n'a pas de version disponible pour Minecraft ${version}.`);
    return found;
  }
}

// --------------------------------------------------------------------- Forge

function forgeMcVersion(v: string): string | null {
  const match = /^(\d+(?:\.\d+)+)-/.exec(v);
  return match ? match[1] : null;
}

async function forgeVersions(): Promise<string[]> {
  const xml = await cached("forge:metadata", 30 * 60_000, () =>
    fetchText("https://maven.minecraftforge.net/net/minecraftforge/forge/maven-metadata.xml"),
  );
  const out: string[] = [];
  for (const match of xml.matchAll(/<version>([^<]+)<\/version>/g)) out.push(match[1].trim());
  return out;
}

// ------------------------------------------------------------------ NeoForge

async function neoforgeVersions(artifact: "neoforge" | "forge"): Promise<string[]> {
  const data = await cached(`neoforge:${artifact}`, 30 * 60_000, () =>
    fetchJson<{ versions: string[] }>(
      `https://maven.neoforged.net/api/maven/versions/releases/net/neoforged/${artifact}`,
    ),
  );
  return data.versions ?? [];
}

function neoforgeMcVersion(v: string): string | null {
  // Legacy artifact (1.20.1): versions look like "1.20.1-47.1.106".
  if (/^1\.\d+\.\d+-/.test(v)) return v.slice(0, v.indexOf("-"));
  // Modern numbers: 21.1.x -> 1.21.1, 26.3.x -> 26.3. Ignore stray builds (e.g. "47.1.82").
  const match = /^(\d+)\.(\d+)\.\d+/.exec(v);
  if (!match) return null;
  const major = Number(match[1]);
  const minor = match[2];
  if (major >= 26 && major < 40) return `${major}.${minor}`;
  if (major >= 20 && major < 26) return `1.${major}.${minor}`;
  return null;
}

// ------------------------------------------------------------ public helpers

export function javaMajorFor(type: string, version: string): number {
  if (type === "bedrock") return 0;
  if (type === "bungeecord") return 17;
  if (type === "velocity") return /^3\./.test(version) ? 17 : 21;
  if (type === "waterfall") return Math.max(17, guessJavaMajor(version));
  return guessJavaMajor(version);
}

type BedrockLink = { downloadType?: string; downloadUrl?: string };

async function bedrockLinks(): Promise<Record<string, string | undefined>> {
  const data = await cached("bedrock:links", 10 * 60_000, () =>
    fetchJson<{ result?: { links?: BedrockLink[] } }>(
      "https://net-secondary.web.minecraft-services.net/api/v1.0/download/links",
    ),
  );
  const links = data.result?.links ?? [];
  const pick = (type: string) => links.find((link) => link.downloadType === type)?.downloadUrl;
  return {
    windows: pick("serverBedrockWindows"),
    linux: pick("serverBedrockLinux"),
    previewWindows: pick("serverBedrockPreviewWindows"),
    previewLinux: pick("serverBedrockPreviewLinux"),
  };
}

function bedrockVersionFromUrl(url?: string): string | null {
  const match = /bedrock-server-([0-9.]+)\.zip/.exec(url ?? "");
  return match ? match[1] : null;
}

export async function listTypeVersions(type: SoftwareId, includeSnapshots: boolean): Promise<TypeVersion[]> {
  switch (type) {
    case "bedrock": {
      const links = await bedrockLinks();
      const release = bedrockVersionFromUrl(links.windows ?? links.linux);
      if (!release) throw new Error("La liste officielle de Bedrock est indisponible.");
      const out: TypeVersion[] = [{ id: release, type: "release", releaseTime: "" }];
      if (includeSnapshots) {
        const preview = bedrockVersionFromUrl(links.previewWindows ?? links.previewLinux);
        if (preview && preview !== release) out.push({ id: preview, type: "snapshot", releaseTime: "" });
      }
      return out;
    }
    case "vanilla": {
      const data = await listVersions(includeSnapshots);
      return data.versions
        .filter((v) => includeSnapshots || v.type === "release")
        .map((v) => ({ id: v.id, type: v.type === "release" ? "release" : "snapshot", releaseTime: v.releaseTime }));
    }
    case "paper":
    case "folia":
    case "velocity":
    case "waterfall": {
      const data = await fillProject(type);
      const seen = new Set<string>();
      const out: TypeVersion[] = [];
      for (const group of Object.values(data.versions)) {
        for (const id of group) {
          if (seen.has(id)) continue;
          seen.add(id);
          const snapshot = /-|SNAPSHOT|snapshot|rc|pre/i.test(id);
          if (snapshot && !includeSnapshots) continue;
          out.push({ id, type: snapshot ? "snapshot" : "release", releaseTime: "" });
        }
      }
      return out;
    }
    case "purpur": {
      const data = await cached("purpur:versions", 10 * 60_000, () =>
        fetchJson<{ versions: string[] }>("https://api.purpurmc.org/v2/purpur"),
      );
      return [...(data.versions ?? [])].reverse().map((id) => ({ id, type: "release", releaseTime: "" }));
    }
    case "fabric": {
      const data = await cached("fabric:game", 10 * 60_000, () =>
        fetchJson<{ version: string; stable: boolean }[]>("https://meta.fabricmc.net/v2/versions/game"),
      );
      return data
        .filter((g) => includeSnapshots || g.stable)
        .map((g) => ({ id: g.version, type: g.stable ? "release" : "snapshot", releaseTime: "" }));
    }
    case "quilt": {
      const data = await cached("quilt:game", 10 * 60_000, () =>
        fetchJson<{ version: string; stable: boolean }[]>("https://meta.quiltmc.org/v3/versions/game"),
      );
      return data
        .filter((g) => includeSnapshots || g.stable)
        .map((g) => ({ id: g.version, type: g.stable ? "release" : "snapshot", releaseTime: "" }));
    }
    case "forge": {
      const versions = await forgeVersions();
      const mc = new Set<string>();
      for (const v of versions) {
        const m = forgeMcVersion(v);
        if (m) mc.add(m);
      }
      return [...mc].sort((a, b) => compareVersions(b, a)).map((id) => ({ id, type: "release", releaseTime: "" }));
    }
    case "neoforge": {
      const legacy = await neoforgeVersions("forge");
      const modern = await neoforgeVersions("neoforge");
      const mc = new Set<string>();
      for (const v of [...legacy, ...modern]) {
        const m = neoforgeMcVersion(v);
        if (m) mc.add(m);
      }
      return [...mc].sort((a, b) => compareVersions(b, a)).map((id) => ({ id, type: "release", releaseTime: "" }));
    }
    case "bungeecord":
      return [{ id: "latest", type: "release", releaseTime: "" }];
  }
}

export async function resolveDownload(type: SoftwareId, version: string): Promise<ResolvedDownload> {
  switch (type) {
    case "bedrock": {
      const links = await bedrockLinks();
      const isWindows = process.platform === "win32";
      const isLinux = process.platform === "linux";
      const releaseUrl = isWindows ? links.windows : isLinux ? links.linux : undefined;
      const previewUrl = isWindows ? links.previewWindows : isLinux ? links.previewLinux : undefined;
      if (!releaseUrl && !previewUrl) {
        throw new Error("Bedrock Dedicated Server est disponible seulement sur Windows et Linux.");
      }
      const releaseVersion = bedrockVersionFromUrl(releaseUrl);
      const previewVersion = bedrockVersionFromUrl(previewUrl);
      let url: string | undefined;
      if (version === releaseVersion) url = releaseUrl;
      else if (version === previewVersion) url = previewUrl;
      if (!url) {
        throw new Error(`La version ${version} de Bedrock n'est plus proposée au téléchargement officiel.`);
      }
      return {
        url,
        fileName: `bedrock-server-${version}.zip`,
        softwareVersion: version,
      };
    }
    case "vanilla": {
      const details = await getVersionDetails(version);
      return {
        url: details.serverUrl,
        fileName: `server-${version}.jar`,
        size: details.serverSize || undefined,
        sha1: details.serverSha1 || undefined,
        softwareVersion: version,
      };
    }
    case "paper":
    case "folia":
    case "velocity":
    case "waterfall": {
      const build = await fillLatestBuild(type, version);
      const file = build.downloads?.["server:default"];
      if (!file?.url) throw new Error(`Aucun fichier ${type} disponible pour Minecraft ${version}.`);
      return {
        url: file.url,
        fileName: file.name ?? `${type}-${version}.jar`,
        size: file.size,
        sha256: file.checksums?.sha256,
        softwareVersion: `${version}-${build.id}`,
      };
    }
    case "purpur": {
      const data = await fetchJson<{ builds?: { latest?: string | number } }>(
        `https://api.purpurmc.org/v2/purpur/${encodeURIComponent(version)}`,
      );
      const build = data.builds?.latest;
      if (build === undefined) throw new Error(`Purpur n'a pas de version pour Minecraft ${version}.`);
      return {
        url: `https://api.purpurmc.org/v2/purpur/${encodeURIComponent(version)}/${encodeURIComponent(String(build))}/download`,
        fileName: `purpur-${version}-${build}.jar`,
        softwareVersion: String(build),
      };
    }
    case "fabric": {
      const loaders = await cached(`fabric:loader:${version}`, 10 * 60_000, () =>
        fetchJson<{ loader?: { version?: string; stable?: boolean } }[]>(
          `https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(version)}`,
        ),
      );
      const loader = loaders.find((l) => l.loader?.stable) ?? loaders[0];
      if (!loader?.loader?.version) throw new Error(`Fabric n'est pas disponible pour Minecraft ${version}.`);
      const installers = await cached("fabric:installer", 10 * 60_000, () =>
        fetchJson<{ version: string; stable?: boolean }[]>("https://meta.fabricmc.net/v2/versions/installer"),
      );
      const installer = installers.find((i) => i.stable) ?? installers[0];
      if (!installer?.version) throw new Error("Installateur Fabric introuvable.");
      return {
        url: `https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(version)}/${encodeURIComponent(
          loader.loader.version,
        )}/${encodeURIComponent(installer.version)}/server/jar`,
        fileName: `fabric-${version}-${loader.loader.version}.jar`,
        softwareVersion: loader.loader.version,
      };
    }
    case "quilt": {
      const loaders = await cached(`quilt:loader:${version}`, 10 * 60_000, () =>
        fetchJson<{ loader?: { version?: string; stable?: boolean } }[]>(
          `https://meta.quiltmc.org/v3/versions/loader/${encodeURIComponent(version)}`,
        ),
      );
      const loader = loaders.find((l) => l.loader?.stable) ?? loaders[0];
      if (!loader?.loader?.version) throw new Error(`Quilt n'est pas disponible pour Minecraft ${version}.`);
      const installers = await cached("quilt:installer", 10 * 60_000, () =>
        fetchJson<{ version: string; url: string }[]>("https://meta.quiltmc.org/v3/versions/installer"),
      );
      const installer = installers[0];
      if (!installer?.url) throw new Error("Installateur Quilt introuvable.");
      return {
        url: installer.url,
        fileName: `quilt-installer-${installer.version}.jar`,
        softwareVersion: loader.loader.version,
      };
    }
    case "forge": {
      const all = await forgeVersions();
      const candidates = all.filter((v) => forgeMcVersion(v) === version);
      if (!candidates.length) throw new Error(`Forge n'a pas de version pour Minecraft ${version}.`);
      const stable = candidates.filter((v) => !/beta/i.test(v));
      const pick = maxVersion(stable.length ? stable : candidates);
      return {
        url: `https://maven.minecraftforge.net/net/minecraftforge/forge/${encodeURIComponent(pick)}/forge-${encodeURIComponent(pick)}-installer.jar`,
        fileName: `forge-${pick}-installer.jar`,
        softwareVersion: pick,
      };
    }
    case "neoforge": {
      const legacy = version === "1.20.1";
      const artifact = legacy ? "forge" : "neoforge";
      const all = await neoforgeVersions(artifact);
      const candidates = all.filter((v) => neoforgeMcVersion(v) === version);
      if (!candidates.length) throw new Error(`NeoForge n'a pas de version pour Minecraft ${version}.`);
      const stable = candidates.filter((v) => !/beta|alpha/i.test(v));
      const pick = maxVersion(stable.length ? stable : candidates);
      return {
        url: `https://maven.neoforged.net/releases/net/neoforged/${artifact}/${encodeURIComponent(pick)}/${artifact}-${encodeURIComponent(pick)}-installer.jar`,
        fileName: `${artifact}-${pick}-installer.jar`,
        softwareVersion: pick,
      };
    }
    case "bungeecord":
      return {
        url: "https://hub.spigotmc.org/jenkins/job/BungeeCord/lastSuccessfulBuild/artifact/bootstrap/target/BungeeCord.jar",
        fileName: "BungeeCord.jar",
        softwareVersion: "latest",
      };
  }
}
