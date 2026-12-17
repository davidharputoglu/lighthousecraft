import fs from "node:fs";
import path from "node:path";
import express from "express";

import { WEB_DIST } from "./paths.js";
import { buildMemoryPlan, getSystemInfo, recommendMemory } from "./system.js";
import { detectJava, installPortableJava, installCommand, pickJava } from "./java.js";
import { getVersionDetails, guessJavaMajor } from "./versions.js";
import { checkPort, checkPortUdp } from "./port.js";
import * as servers from "./servers.js";
import { SOFTWARE, isSoftwareId, javaMajorFor, listTypeVersions } from "./software.js";
import * as plugins from "./plugins.js";
import * as appConfig from "./appConfig.js";

const app = express();
app.use(express.json({ limit: "256kb" }));

const HOST = process.env.MC_HOST ?? "127.0.0.1";
const PORT = Number(process.env.MC_PORT ?? 8787);

app.get("/api/system", (_req, res) => {
  const info = getSystemInfo();
  res.json({
    ...info,
    recommendedMemoryMb: recommendMemory(info.totalRamMb, 10),
    memoryPlan: buildMemoryPlan(info),
  });
});

async function configResponse() {
  const config = appConfig.getConfig();
  const runtime = appConfig.getRuntimeInfo();
  runtime.hosts = await appConfig.getHostsInfo(config.browserName);
  return { config, runtime, restartRequired: appConfig.isRestartRequired(config) };
}

app.get("/api/config", async (_req, res, next) => {
  try {
    res.json(await configResponse());
  } catch (err) {
    next(err);
  }
});

app.put("/api/config", async (req, res, next) => {
  try {
    appConfig.saveConfig(req.body ?? {});
    res.json(await configResponse());
  } catch (err) {
    next(err);
  }
});

app.post("/api/config/hosts", async (req, res, next) => {
  try {
    const action = req.body?.action === "remove" ? "remove" : "apply";
    const config = appConfig.getConfig();
    if (action === "apply" && !config.browserName) {
      res.json({ result: { ok: false, reason: "noname" }, ...(await configResponse()) });
      return;
    }
    const result = await appConfig.applyHostsEntry(action === "remove" ? "" : config.browserName);
    res.json({ result, ...(await configResponse()) });
  } catch (err) {
    next(err);
  }
});

app.get("/api/java", (_req, res) => {
  res.json({ installs: detectJava(true) });
});

app.get("/api/java/command", (req, res) => {
  const major = Number(req.query.major ?? 21);
  res.json(installCommand(Number.isFinite(major) ? major : 21));
});

app.post("/api/java/portable", async (req, res, next) => {
  try {
    const major = Number(req.body?.major ?? 21);
    if (!Number.isInteger(major) || major < 8 || major > 30) {
      res.status(400).json({ error: "Version de Java invalide." });
      return;
    }
    const install = await installPortableJava(major);
    res.json({ install, installs: detectJava(true) });
  } catch (err) {
    next(err);
  }
});

app.get("/api/types", (_req, res) => {
  res.json({ types: SOFTWARE });
});

app.get("/api/versions", async (req, res, next) => {
  try {
    const type = String(req.query.type ?? "vanilla");
    if (!isSoftwareId(type)) {
      res.status(400).json({ error: "Type de serveur inconnu." });
      return;
    }
    const includeSnapshots = req.query.all === "1";
    const versions = await listTypeVersions(type, includeSnapshots);
    res.json({ latest: versions[0]?.id ?? null, versions });
  } catch (err) {
    next(err);
  }
});

app.get("/api/versions/:id/java", async (req, res, next) => {
  try {
    const type = String(req.query.type ?? "vanilla");
    if (!isSoftwareId(type)) {
      res.status(400).json({ error: "Type de serveur inconnu." });
      return;
    }
    const version = req.params.id;
    if (type === "bedrock") {
      res.json({ version, type, javaMajor: 0, available: true, install: null, installs: [] });
      return;
    }
    const javaMajor =
      type === "vanilla" ? (await getVersionDetails(version)).javaMajor : javaMajorFor(type, version);
    const installs = detectJava(true);
    const chosen = pickJava(installs, javaMajor);
    res.json({
      version,
      type,
      javaMajor,
      available: Boolean(chosen),
      install: chosen,
      installs,
    });
  } catch (err) {
    next(err);
  }
});

app.post("/api/advice", (req, res) => {
  const system = getSystemInfo();
  const players = Number(req.body?.players ?? 10);
  const playersSafe = Number.isFinite(players) && players > 0 ? Math.min(players, 200) : 10;
  const memoryMb = recommendMemory(system.totalRamMb, playersSafe);
  const warnings: string[] = [];
  if (system.cores < 2) warnings.push("Le processeur a moins de 2 cœurs : les joueurs sentiront des ralentissements.");
  if (system.totalRamMb < 4096) warnings.push("Moins de 4 Go de RAM : un petit serveur seulement est possible.");
  res.json({ memoryMb, warnings, system: { ...system, memoryPlan: buildMemoryPlan(system) } });
});

app.post("/api/port/check", async (req, res, next) => {
  try {
    const port = Number(req.body?.port);
    if (!Number.isInteger(port)) {
      res.status(400).json({ error: "Port invalide." });
      return;
    }
    const protocol = req.body?.protocol === "udp" ? "udp" : "tcp";
    res.json(protocol === "udp" ? await checkPortUdp(port) : await checkPort(port));
  } catch (err) {
    next(err);
  }
});

app.get("/api/servers", (_req, res) => {
  res.json(servers.listServers());
});

app.post("/api/servers", async (req, res, next) => {
  try {
    res.status(201).json(await servers.createServer(req.body));
  } catch (err) {
    next(err);
  }
});

app.get("/api/servers/:id", (req, res, next) => {
  try {
    res.json(servers.getServer(req.params.id));
  } catch (err) {
    next(err);
  }
});

app.get("/api/servers/:id/settings", (req, res, next) => {
  try {
    res.json(servers.getSettings(req.params.id));
  } catch (err) {
    next(err);
  }
});

app.put("/api/servers/:id/settings", (req, res, next) => {
  try {
    res.json(servers.saveSettings(req.params.id, req.body));
  } catch (err) {
    next(err);
  }
});

app.get("/api/servers/:id/players", (req, res, next) => {
  try {
    res.json(servers.getPlayers(req.params.id));
  } catch (err) {
    next(err);
  }
});

app.post("/api/servers/:id/players/whitelist", async (req, res, next) => {
  try {
    res.json(await servers.addWhitelistPlayer(req.params.id, req.body?.name));
  } catch (err) {
    next(err);
  }
});

app.delete("/api/servers/:id/players/whitelist/:name", (req, res, next) => {
  try {
    res.json(servers.removeWhitelistPlayer(req.params.id, req.params.name));
  } catch (err) {
    next(err);
  }
});

app.post("/api/servers/:id/players/ops", async (req, res, next) => {
  try {
    res.json(await servers.addOp(req.params.id, req.body?.name, req.body?.level));
  } catch (err) {
    next(err);
  }
});

app.delete("/api/servers/:id/players/ops/:name", (req, res, next) => {
  try {
    res.json(servers.removeOp(req.params.id, req.params.name));
  } catch (err) {
    next(err);
  }
});

app.post("/api/servers/:id/eula", (req, res, next) => {
  try {
    if (req.body?.accept !== true) {
      res.status(400).json({ error: "L'acceptation explicite de l'EULA est obligatoire." });
      return;
    }
    res.json(servers.acceptEula(req.params.id));
  } catch (err) {
    next(err);
  }
});

app.post("/api/servers/:id/start", async (req, res, next) => {
  try {
    res.json(await servers.startServer(req.params.id, { javaPath: req.body?.javaPath }));
  } catch (err) {
    next(err);
  }
});

app.post("/api/servers/:id/stop", async (req, res, next) => {
  try {
    res.json(await servers.stopServer(req.params.id));
  } catch (err) {
    next(err);
  }
});

app.post("/api/servers/:id/command", (req, res, next) => {
  try {
    res.json(servers.sendCommand(req.params.id, String(req.body?.command ?? "")));
  } catch (err) {
    next(err);
  }
});

app.get("/api/servers/:id/plugins", (req, res, next) => {
  try {
    res.json(plugins.listPlugins(req.params.id));
  } catch (err) {
    next(err);
  }
});

app.get("/api/servers/:id/plugins/search", async (req, res, next) => {
  try {
    res.json(await plugins.searchPlugins(req.params.id, String(req.query.q ?? "")));
  } catch (err) {
    next(err);
  }
});

app.post("/api/servers/:id/plugins/install", async (req, res, next) => {
  try {
    res.json(await plugins.installPlugin(req.params.id, String(req.body?.projectId ?? "")));
  } catch (err) {
    next(err);
  }
});

app.get("/api/servers/:id/logs", (req, res, next) => {
  try {
    servers.subscribe(req.params.id, res);
  } catch (err) {
    next(err);
  }
});

app.get("/api/health", (_req, res) => res.json({ ok: true, version: "0.1.8", javaFallback: guessJavaMajor("1.21") }));

// Production: serve the built React app.
if (fs.existsSync(WEB_DIST)) {
  app.use(express.static(WEB_DIST));
  app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(WEB_DIST, "index.html")));
}

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof appConfig.ConfigError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (err instanceof servers.HttpError) {
    res.status(err.status).json({ error: err.message, ...err.extra });
    return;
  }
  const message = err instanceof Error ? err.message : "Erreur inconnue.";
  console.error(err);
  res.status(500).json({ error: message });
});

const server = app.listen(PORT, HOST, () => {
  console.log(`LighthouseCraft : http://${HOST}:${PORT}`);
});

// Graceful shutdown (docker stop, Ctrl+C, desktop window close): stop Minecraft servers first.
let shuttingDown = false;

/** Stops the HTTP server and every running Minecraft server. Also used by the desktop app. */
export async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`LighthouseCraft : arrêt demandé (${signal}).`);
  const force = setTimeout(() => process.exit(1), 25_000);
  force.unref();
  server.close();
  await servers.shutdownAll(18_000);
  clearTimeout(force);
}

function onSignal(signal: string) {
  void shutdown(signal).then(() => process.exit(0));
}
process.on("SIGTERM", () => onSignal("SIGTERM"));
process.on("SIGINT", () => onSignal("SIGINT"));
