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
    "# Fichier genere par Atelier Minecraft",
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
