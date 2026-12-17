import os from "node:os";

export type SystemInfo = {
  totalRamMb: number;
  freeRamMb: number;
  cores: number;
  platform: string;
  arch: string;
  hostname: string;
};

export function getSystemInfo(): SystemInfo {
  const totalRamMb = Math.floor(os.totalmem() / 1048576);
  const freeRamMb = Math.floor(os.freemem() / 1048576);
  const platform =
    process.platform === "win32"
      ? "Windows"
      : process.platform === "darwin"
        ? "macOS"
        : "Linux";
  return {
    totalRamMb,
    freeRamMb,
    cores: os.cpus().length || 1,
    platform,
    arch: os.arch(),
    hostname: os.hostname(),
  };
}

/**
 * Simple memory advice: more players need more memory, but never
 * more than roughly half of the machine RAM.
 */
export function recommendMemory(totalRamMb: number, players: number): number {
  const base = players <= 5 ? 2048 : players <= 10 ? 3072 : players <= 20 ? 4096 : 6144;
  const cap = Math.max(1024, Math.floor((totalRamMb * 0.5) / 512) * 512);
  return Math.max(1024, Math.min(base, cap));
}
