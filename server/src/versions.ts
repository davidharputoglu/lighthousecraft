/**
 * Minecraft version list and file URLs, read from the official Mojang sources.
 */

const MANIFEST_URL = "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json";

export type VersionEntry = {
  id: string;
  type: "release" | "snapshot" | "old_beta" | "old_alpha";
  url: string;
  releaseTime: string;
};

type Manifest = {
  latest: { release: string; snapshot: string };
  versions: VersionEntry[];
};

export type VersionDetails = {
  id: string;
  javaMajor: number;
  serverUrl: string;
  serverSha1: string;
  serverSize: number;
};

let manifestCache: { at: number; data: Manifest } | null = null;
const detailsCache = new Map<string, VersionDetails>();

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`Source officielle indisponible (${res.status}).`);
  return (await res.json()) as T;
}

export async function getManifest(): Promise<Manifest> {
  if (manifestCache && Date.now() - manifestCache.at < 10 * 60_000) return manifestCache.data;
  const data = await fetchJson<Manifest>(MANIFEST_URL);
  manifestCache = { at: Date.now(), data };
  return data;
}

export async function listVersions(includeSnapshots: boolean): Promise<{
  latest: { release: string; snapshot: string };
  versions: VersionEntry[];
}> {
  const manifest = await getManifest();
  const versions = manifest.versions.filter((v) =>
    includeSnapshots ? v.type === "release" || v.type === "snapshot" : v.type === "release",
  );
  return { latest: manifest.latest, versions };
}

function parseNums(id: string): number[] {
  return id
    .split(/[.\-]/)
    .map((p) => Number.parseInt(p, 10))
    .filter((n) => Number.isFinite(n));
}

/**
 * Local fallback rule for the Java version, based on the Minecraft version.
 * The exact value is read from the official version file when possible.
 */
export function guessJavaMajor(versionId: string): number {
  const n = parseNums(versionId);
  if (!n.length) return 21;
  const [a, b = 0, c = 0] = n;
  if (a >= 26) return 25;
  if (a > 1) return 21;
  if (b >= 21) return 21;
  if (b === 20) return c >= 5 ? 21 : 17;
  if (b >= 18) return 17;
  if (b === 17) return 16;
  if (b <= 16) return 8;
  return 21;
}

export async function getVersionDetails(versionId: string): Promise<VersionDetails> {
  const cached = detailsCache.get(versionId);
  if (cached) return cached;

  const manifest = await getManifest();
  const entry = manifest.versions.find((v) => v.id === versionId);
  if (!entry) throw new Error(`Version ${versionId} introuvable dans la liste officielle.`);

  const json = await fetchJson<any>(entry.url);
  const server = json?.downloads?.server;
  if (!server?.url) throw new Error(`La version ${versionId} n'a pas de fichier serveur officiel.`);

  const details: VersionDetails = {
    id: versionId,
    javaMajor: Number(json?.javaVersion?.majorVersion) || guessJavaMajor(versionId),
    serverUrl: server.url,
    serverSha1: server.sha1 ?? "",
    serverSize: Number(server.size) || 0,
  };
  detailsCache.set(versionId, details);
  return details;
}
