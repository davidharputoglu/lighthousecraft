import os from "node:os";

export type SystemInfo = {
  totalRamMb: number;
  freeRamMb: number;
  cores: number;
  platform: string;
  arch: string;
  hostname: string;
};

export type RamTierId = "min" | "medium" | "optimal" | "max";

export type RamTier = {
  id: RamTierId;
  memoryMb: number;
  /** Rough number of players this amount of RAM can host (Vanilla/Paper, no heavy mods). */
  players: number;
};

export type MemoryPlan = {
  totalRamMb: number;
  cores: number;
  maxRamMb: number;
  tiers: RamTier[];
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

function roundToStep(mb: number, step = 512): number {
  return Math.max(step, Math.round(mb / step) * step);
}

/** Rough player estimate for Vanilla/Paper: about 128 MB per player after a 768 MB base. */
export function estimatePlayers(memoryMb: number, cores: number): number {
  if (memoryMb <= 768) return 1;
  const ramPlayers = Math.floor((memoryMb - 768) / 128);
  const coreCap = Math.max(4, cores * 25);
  return Math.max(1, Math.min(ramPlayers, coreCap));
}

/**
 * Memory tiers for this machine: minimum, medium, optimal and maximum allocatable RAM,
 * with the estimated player count each tier can host.
 */
export function buildMemoryPlan(info: SystemInfo): MemoryPlan {
  const total = info.totalRamMb;
  const cores = Math.max(1, info.cores);
  // Keep a reserve for the OS, the app and other programs.
  const reserve = Math.min(4096, Math.max(1024, Math.round(total * 0.25)));
  const maxRamMb = Math.max(512, Math.floor((total - reserve) / 512) * 512);
  const minMb = Math.min(maxRamMb, total >= 4096 ? 1024 : 512);
  const mediumMb = Math.min(maxRamMb, Math.max(minMb, Math.min(4096, roundToStep(maxRamMb * 0.4))));
  const optimalRaw = Math.min(12288, roundToStep(maxRamMb * 0.66));
  const optimalMb = Math.min(maxRamMb, Math.max(mediumMb, optimalRaw));
  const ramFor = (level: RamTierId, memoryMb: number): RamTier => ({
    id: level,
    memoryMb,
    players: estimatePlayers(memoryMb, cores),
  });
  return {
    totalRamMb: total,
    cores,
    maxRamMb,
    tiers: [
      ramFor("min", minMb),
      ramFor("medium", mediumMb),
      ramFor("optimal", optimalMb),
      ramFor("max", maxRamMb),
    ],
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
