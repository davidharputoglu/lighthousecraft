/** Build the server.properties file from the wizard answers. */
export type WorldSettings = {
  name: string;
  seed: string;
  type: string;
  difficulty: string;
  gamemode: string;
};

export type ServerSettings = {
  name: string;
  port: number;
  world: WorldSettings;
};

export function buildProperties(settings: ServerSettings): string {
  const { name, port, world } = settings;
  const seed = world.seed.trim();
  const lines = [
    "# Fichier genere par LighthouseCraft",
    `motd=${name}`,
    `server-port=${port}`,
    "server-ip=",
    "online-mode=true",
    "enforce-secure-profile=true",
    "max-players=20",
    `gamemode=${world.gamemode}`,
    `difficulty=${world.difficulty}`,
    "force-gamemode=false",
    "hardcore=false",
    "pvp=true",
    "allow-flight=false",
    "allow-nether=true",
    `level-name=${world.name}`,
    `level-type=minecraft:${world.type}`,
    `level-seed=${seed}`,
    "generate-structures=true",
    "spawn-protection=16",
    "view-distance=10",
    "simulation-distance=10",
    "max-tick-time=60000",
    "network-compression-threshold=256",
    "white-list=false",
    "enforce-whitelist=false",
    "enable-command-block=false",
    "enable-status=true",
    "enable-query=false",
    "enable-rcon=false",
    "",
  ];
  return lines.join("\n");
}

/** Build the Bedrock Dedicated Server server.properties file (keys differ from Java). */
export function buildBedrockProperties(settings: ServerSettings & { players: number }): string {
  const { name, port, world, players } = settings;
  const gamemode = ["survival", "creative", "adventure"].includes(world.gamemode) ? world.gamemode : "survival";
  const difficulty = ["peaceful", "easy", "normal", "hard"].includes(world.difficulty) ? world.difficulty : "normal";
  const maxPlayers = Number.isFinite(players) && players >= 1 ? Math.min(500, Math.floor(players)) : 10;
  const lines = [
    "# Fichier genere par LighthouseCraft (Bedrock Dedicated Server)",
    `server-name=${name}`,
    `gamemode=${gamemode}`,
    `difficulty=${difficulty}`,
    "allow-cheats=false",
    `max-players=${maxPlayers}`,
    "online-mode=true",
    "allow-list=false",
    `server-port=${port}`,
    `server-portv6=${Math.min(65535, port + 1)}`,
    "enable-lan-visibility=true",
    "enable-latency-telemetry=false",
    `level-name=${world.name || "Bedrock level"}`,
    `level-seed=${world.seed.trim()}`,
    "default-player-permission-level=member",
    "texturepack-required=false",
    "view-distance=32",
    "tick-distance=4",
    "player-idle-timeout=30",
    "compression-threshold=1",
    "compression-algorithm=zlib",
    "",
  ];
  return lines.join("\n");
}
