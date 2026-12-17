import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

import { DATA_DIR, JAVA_DIR } from "./paths.js";
import { guessJavaMajor } from "./versions.js";

export type JavaInstall = {
  path: string;
  version: string;
  major: number;
  vendor: string;
  source: "système" | "application" | "JAVA_HOME" | "PATH";
};

const JAVA_EXE = process.platform === "win32" ? "java.exe" : "java";

type DirPattern = { dir: string; depth: 1 | 2 | 3; source: JavaInstall["source"] };

function existingDirs(): DirPattern[] {
  const list: DirPattern[] = [];
  const add = (dir: string, depth: 1 | 2 | 3, source: JavaInstall["source"] = "système") => {
    try {
      if (fs.statSync(dir).isDirectory()) list.push({ dir, depth, source });
    } catch {
      /* folder does not exist: ignore */
    }
  };

  add(JAVA_DIR, 1, "application");
  add(JAVA_DIR, 2, "application");

  if (process.platform === "win32") {
    const bases = [
      "C:\\Program Files\\Java",
      "C:\\Program Files\\Eclipse Adoptium",
      "C:\\Program Files\\Microsoft",
      "C:\\Program Files\\Zulu",
      "C:\\Program Files\\Amazon Corretto",
      "C:\\Program Files\\BellSoft",
      path.join(process.env.LOCALAPPDATA ?? "", "Programs", "Eclipse Adoptium"),
      path.join(process.env.LOCALAPPDATA ?? "", "Programs", "Java"),
    ];
    for (const base of bases) if (base) add(base, 1);
  } else if (process.platform === "darwin") {
    add("/Library/Java/JavaVirtualMachines", 3);
    add("/opt/homebrew/opt", 2);
  } else {
    add("/usr/lib/jvm", 1);
    add("/usr/lib64/jvm", 1);
    add("/usr/java", 1);
    add("/opt/java", 1);
    add("/opt", 1);
  }
  return list;
}

function expand(pattern: DirPattern): string[] {
  const out: string[] = [];
  const walk = (dir: string, depth: number) => {
    const java = path.join(dir, "bin", JAVA_EXE);
    if (fs.existsSync(java)) {
      out.push(java);
      return;
    }
    if (depth === 0) return;
    let entries: fs.Dirent[] = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const child = path.join(dir, entry.name);
      // macOS bundles keep the home folder inside Contents/Home.
      if (fs.existsSync(path.join(child, "Contents", "Home", "bin", JAVA_EXE))) {
        out.push(path.join(child, "Contents", "Home", "bin", JAVA_EXE));
        continue;
      }
      if (fs.existsSync(path.join(child, "bin", JAVA_EXE))) {
        out.push(path.join(child, "bin", JAVA_EXE));
        continue;
      }
      walk(child, depth - 1);
    }
  };
  walk(pattern.dir, pattern.depth);
  return out;
}

function pathJava(): string | null {
  const cmd = process.platform === "win32" ? "where" : "which";
  const res = spawnSync(cmd, ["java"], { encoding: "utf8" });
  if (res.status !== 0 || !res.stdout) return null;
  const first = res.stdout.split(/\r?\n/).map((l) => l.trim()).find(Boolean);
  return first ?? null;
}

function readVersion(javaPath: string): { version: string; major: number; vendor: string } | null {
  const res = spawnSync(javaPath, ["-version"], { encoding: "utf8", timeout: 15_000 });
  if (res.status !== 0 || res.error) return null;
  const text = `${res.stderr ?? ""}${res.stdout ?? ""}`;
  const match = text.match(/version\s+"([^"]+)"/i);
  if (!match) return null;
  const version = match[1];
  const nums = version.split(/[._\-+]/).map((p) => Number.parseInt(p, 10));
  const major = nums[0] === 1 ? (nums[1] || 1) : nums[0] || 0;
  const vendor = /temurin/i.test(text)
    ? "Eclipse Temurin"
    : /zulu/i.test(text)
      ? "Azul Zulu"
      : /corretto/i.test(text)
        ? "Amazon Corretto"
        : /microsoft/i.test(text)
          ? "Microsoft OpenJDK"
          : /graalvm/i.test(text)
            ? "GraalVM"
            : /oracle/i.test(text)
              ? "Oracle"
              : /openjdk/i.test(text)
                ? "OpenJDK"
                : "Java";
  return { version, major, vendor };
}

let cache: { at: number; list: JavaInstall[] } | null = null;

export function detectJava(force = false): JavaInstall[] {
  if (!force && cache && Date.now() - cache.at < 60_000) return cache.list;

  const found = new Map<string, JavaInstall>();
  const addCandidate = (javaPath: string, source: JavaInstall["source"]) => {
    let real = javaPath;
    try {
      real = fs.realpathSync(javaPath);
    } catch {
      return;
    }
    if (found.has(real)) return;
    const info = readVersion(real);
    if (!info) return;
    found.set(real, {
      path: real,
      version: info.version,
      major: info.major,
      vendor: info.vendor,
      source,
    });
  };

  const fromPath = pathJava();
  if (fromPath) addCandidate(fromPath, "PATH");
  if (process.env.JAVA_HOME) addCandidate(path.join(process.env.JAVA_HOME, "bin", JAVA_EXE), "JAVA_HOME");
  for (const pattern of existingDirs()) {
    for (const candidate of expand(pattern)) addCandidate(candidate, pattern.source);
  }

  const list = [...found.values()].sort((a, b) => b.major - a.major);
  cache = { at: Date.now(), list };
  return list;
}

/** Choose a Java for the required major version. Prefers the exact major, then the closest newer one. */
export function pickJava(installs: JavaInstall[], required: number): JavaInstall | null {
  const exact = installs.find((j) => j.major === required);
  if (exact) return exact;
  const newer = installs
    .filter((j) => j.major > required && j.major - required <= 4)
    .sort((a, b) => a.major - b.major);
  return newer[0] ?? null;
}

/** Exact firewall-free command the user can run themselves. */
export function installCommand(major: number) {
  if (process.platform === "win32") {
    return {
      title: "Windows (PowerShell)",
      command: `winget install --exact --id EclipseAdoptium.Temurin.${major}.JDK`,
    };
  }
  if (process.platform === "darwin") {
    return { title: "macOS (Homebrew)", command: `brew install --cask temurin@${major}` };
  }
  return {
    title: "Fedora (terminal)",
    command: `sudo dnf install java-${major}-openjdk-headless`,
    note: "Si Fedora ne propose pas cette version, utilisez l'installation automatique du Java portable.",
  };
}

function adoptiumPlatform() {
  const osName = process.platform === "win32" ? "windows" : process.platform === "darwin" ? "mac" : "linux";
  const arch = process.arch === "arm64" ? "aarch64" : process.arch === "ia32" ? "x32" : "x64";
  return { osName, arch };
}

/** Download a portable Eclipse Temurin JRE inside the app data folder. Never touches the system. */
export async function installPortableJava(major: number): Promise<JavaInstall> {
  const { osName, arch } = adoptiumPlatform();
  const ext = osName === "windows" ? ".zip" : ".tar.gz";
  const url = `https://api.adoptium.net/v3/binary/latest/${major}/ga/${osName}/${arch}/jre/hotspot/normal/eclipse`;
  const archive = path.join(JAVA_DIR, `temurin-${major}-${osName}-${arch}${ext}`);
  const extractDir = path.join(JAVA_DIR, `temurin-${major}`);
  const finalDir = path.join(JAVA_DIR, `temurin-${major}-${osName}-${arch}-portable`);

  fs.mkdirSync(JAVA_DIR, { recursive: true });

  const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(15 * 60_000) });
  if (!res.ok || !res.body) {
    throw new Error(`Téléchargement de Java impossible (${res.status}). Vérifiez votre connexion.`);
  }
  await pipeline(Readable.fromWeb(res.body as any), fs.createWriteStream(archive));

  fs.rmSync(extractDir, { recursive: true, force: true });
  fs.mkdirSync(extractDir, { recursive: true });
  const tarArgs = osName === "windows" ? ["-xf", archive, "-C", extractDir] : ["-xzf", archive, "-C", extractDir];
  const tar = spawnSync("tar", tarArgs, { encoding: "utf8" });
  if (tar.status !== 0) {
    throw new Error(`Extraction de Java impossible : ${tar.stderr || "tar a échoué"}`);
  }

  const javaPath = expand({ dir: extractDir, depth: 2, source: "application" })[0];
  if (!javaPath) throw new Error("Java portable téléchargé mais introuvable après extraction.");

  fs.rmSync(finalDir, { recursive: true, force: true });
  fs.renameSync(path.dirname(path.dirname(javaPath)), finalDir);
  fs.rmSync(archive, { force: true });
  fs.rmSync(extractDir, { recursive: true, force: true });

  const portableJava = path.join(finalDir, "bin", JAVA_EXE);
  const info = readVersion(portableJava);
  if (!info) throw new Error("Java portable installé mais ne démarre pas.");

  cache = null;
  return { path: portableJava, version: info.version, major: info.major, vendor: "Eclipse Temurin", source: "application" };
}

export { guessJavaMajor };
export const javaDataDir = DATA_DIR;
