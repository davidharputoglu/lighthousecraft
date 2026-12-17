import path from "node:path";
import fs from "node:fs";

/** Project root (folder that contains server/ and web/). */
export const APP_ROOT = path.resolve(import.meta.dirname, "../..");

/** All user data (servers, downloaded Java) lives here. */
export const DATA_DIR = process.env.MC_DATA_DIR
  ? path.resolve(process.env.MC_DATA_DIR)
  : path.join(APP_ROOT, "data");

export const SERVERS_DIR = path.join(DATA_DIR, "servers");
export const JAVA_DIR = path.join(DATA_DIR, "java");
export const WEB_DIST = process.env.MC_WEB_DIST
  ? path.resolve(process.env.MC_WEB_DIST)
  : path.join(APP_ROOT, "web", "dist");

export function ensureDir(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
}

ensureDir(SERVERS_DIR);
ensureDir(JAVA_DIR);
