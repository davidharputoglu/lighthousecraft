/**
 * Desktop window for LighthouseCraft.
 * Starts the local server (bundled in one file), then shows the interface in a native window.
 */
import { app, BrowserWindow, dialog, ipcMain, shell } from "electron";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { pathToFileURL } from "node:url";

const APP_NAME = "LighthouseCraft";
const SMOKE = process.env.LIGHTHOUSECRAFT_SMOKE_TEST === "1";
const LANGUAGES = ["", "fr", "en", "it", "pt", "es", "tr", "ar"];

app.setName(APP_NAME);

type ServerApi = { shutdown?: (signal: string) => Promise<void> };

type DesktopConfig = {
  language: string;
  dataDir: string;
  port: number;
  defaultServerPort: number;
  browserName: string;
};

const DEFAULT_CONFIG: DesktopConfig = {
  language: "",
  dataDir: "",
  port: 8787,
  defaultServerPort: 25565,
  browserName: "",
};

let mainWindow: BrowserWindow | null = null;
let serverApi: ServerApi | null = null;
let quitting = false;

function configDir(): string {
  return process.env.LIGHTHOUSECRAFT_CONFIG_DIR ? path.resolve(process.env.LIGHTHOUSECRAFT_CONFIG_DIR) : app.getPath("userData");
}

function readInstallerIni(file: string): Partial<Record<keyof DesktopConfig, unknown>> | null {
  let buf: Buffer;
  try {
    buf = fs.readFileSync(file);
  } catch {
    return null;
  }
  const text =
    buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe
      ? buf.subarray(2).toString("utf16le")
      : buf.toString("utf8").replace(/^\uFEFF/, "");
  const values: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("[")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) value = value.slice(1, -1);
    values[key] = value;
  }
  const data: Partial<Record<keyof DesktopConfig, unknown>> = {};
  if ("language" in values) data.language = values.language;
  if ("dataDir" in values) data.dataDir = values.dataDir;
  if ("port" in values) data.port = Number(values.port);
  if ("defaultServerPort" in values) data.defaultServerPort = Number(values.defaultServerPort);
  if ("browserName" in values) data.browserName = values.browserName;
  return Object.keys(data).length ? data : null;
}

function sanitizeConfig(raw: Partial<Record<keyof DesktopConfig, unknown>>): DesktopConfig {
  const language = typeof raw.language === "string" && LANGUAGES.includes(raw.language) ? raw.language : "";
  const rawDir = typeof raw.dataDir === "string" ? raw.dataDir.trim() : "";
  const dataDir = rawDir && path.isAbsolute(rawDir) ? rawDir : "";
  const port = Number(raw.port);
  const serverPort = Number(raw.defaultServerPort);
  const rawHost = typeof raw.browserName === "string" ? raw.browserName.trim().toLowerCase() : "";
  const browserName = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/.test(rawHost) ? rawHost : "";
  return {
    language,
    dataDir,
    port: Number.isInteger(port) && port >= 1024 && port <= 65535 ? port : DEFAULT_CONFIG.port,
    defaultServerPort: Number.isInteger(serverPort) && serverPort >= 1 && serverPort <= 65535 ? serverPort : DEFAULT_CONFIG.defaultServerPort,
    browserName,
  };
}

/** Reads settings.json, or imports the choices made in the Windows installer (installer.ini). */
function loadDesktopConfig(dir: string): DesktopConfig {
  const file = path.join(dir, "settings.json");
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<Record<keyof DesktopConfig, unknown>>;
    return sanitizeConfig(parsed ?? {});
  } catch {
    /* no settings file yet */
  }
  const iniFile = path.join(dir, "installer.ini");
  const ini = readInstallerIni(iniFile);
  if (ini) {
    const config = sanitizeConfig(ini);
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(file, JSON.stringify(config, null, 2));
      fs.rmSync(iniFile, { force: true });
    } catch {
      /* keep installer.ini for the next start */
    }
    return config;
  }
  return { ...DEFAULT_CONFIG };
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const address = srv.address();
      if (typeof address === "string" || !address) {
        srv.close();
        reject(new Error("Port local introuvable."));
        return;
      }
      const { port } = address;
      srv.close(() => resolve(port));
    });
  });
}

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.unref();
    srv.once("error", () => resolve(false));
    srv.listen(port, "127.0.0.1", () => {
      srv.close(() => resolve(true));
    });
  });
}

async function waitForServer(url: string, timeoutMs = 20_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* not ready yet */
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error("Le serveur local de l'application n'a pas démarré.");
}

function resolveFiles() {
  if (app.isPackaged) {
    return {
      serverEntry: path.join(process.resourcesPath, "server.mjs"),
      webDist: path.join(process.resourcesPath, "web"),
    };
  }
  return {
    serverEntry: path.join(__dirname, "..", "build", "server.mjs"),
    webDist: path.join(__dirname, "..", "..", "web", "dist"),
  };
}

function resolveIcon(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, "icon.png")
    : path.join(__dirname, "..", "resources", "icon.png");
}

async function startServer(): Promise<string> {
  const { serverEntry, webDist } = resolveFiles();
  const dir = configDir();
  fs.mkdirSync(dir, { recursive: true });
  const config = loadDesktopConfig(dir);
  const dataDir = config.dataDir ? path.resolve(config.dataDir) : path.join(dir, "data");
  fs.mkdirSync(dataDir, { recursive: true });

  // Preferred interface port (installer or in-app settings). If busy, use a free port.
  let port = config.port;
  if (!(await isPortAvailable(port))) port = await freePort();

  process.env.MC_CONFIG_DIR = dir;
  process.env.MC_INSTALL_DIR = path.dirname(app.getPath("exe"));
  process.env.MC_HOST = "127.0.0.1";
  process.env.MC_PORT = String(port);
  process.env.MC_DATA_DIR = dataDir;
  process.env.MC_WEB_DIST = webDist;

  serverApi = (await import(pathToFileURL(serverEntry).href)) as ServerApi;

  const url = `http://127.0.0.1:${port}/`;
  await waitForServer(`${url}api/health`);
  return url;
}

function createWindow(url: string) {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 880,
    minWidth: 980,
    minHeight: 640,
    icon: resolveIcon(),
    show: false,
    backgroundColor: "#0d1117",
    title: APP_NAME,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.once("ready-to-show", () => {
    if (!SMOKE) mainWindow?.show();
  });

  // External links open in the user's browser, never in the app window.
  mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
    if (/^https?:\/\//i.test(target)) void shell.openExternal(target);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, target) => {
    if (!target.startsWith(url)) {
      event.preventDefault();
      if (/^https?:\/\//i.test(target)) void shell.openExternal(target);
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  void mainWindow.loadURL(url);
}

function registerIpc() {
  ipcMain.handle("lighthousecraft:choose-folder", async (_event, current: string) => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      title: "Dossier des serveurs Minecraft",
      defaultPath: typeof current === "string" && current ? current : undefined,
      properties: ["openDirectory", "createDirectory"],
    });
    return result.canceled || !result.filePaths.length ? null : result.filePaths[0];
  });

  ipcMain.on("lighthousecraft:restart", () => {
    void stopServer()
      .catch(() => undefined)
      .finally(() => {
        quitting = true;
        app.relaunch();
        app.exit(0);
      });
  });
}

async function smokeTest(url: string) {
  const win = mainWindow;
  if (!win) throw new Error("Fenêtre absente.");
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Chargement trop long.")), 20_000);
    win.webContents.once("did-finish-load", () => {
      clearTimeout(timer);
      resolve();
    });
    win.webContents.once("did-fail-load", (_event, code, description) => {
      clearTimeout(timer);
      reject(new Error(`Échec du chargement (${code}) : ${description}`));
    });
  });
  await new Promise((resolve) => setTimeout(resolve, 1500));
  const result = (await win.webContents.executeJavaScript(
    `(() => ({
      title: document.title,
      heading: document.querySelector("h1")?.textContent ?? null,
      footer: document.querySelector("footer")?.textContent?.replace(/\\s+/g, " ").trim() ?? null,
      hasError: document.querySelector(".alert-error") !== null,
    }))()`,
  )) as Record<string, unknown>;
  const payload = JSON.stringify({ url, ...result }, null, 2);
  console.log(`SMOKE_RESULT=${payload}`);
  if (process.env.LIGHTHOUSECRAFT_SMOKE_OUT) fs.writeFileSync(process.env.LIGHTHOUSECRAFT_SMOKE_OUT, payload);
}

async function stopServer() {
  if (serverApi?.shutdown) await serverApi.shutdown("application");
}

app.on("before-quit", (event) => {
  if (quitting) {
    event.preventDefault();
    return;
  }
  quitting = true;
  event.preventDefault();
  void stopServer()
    .catch(() => undefined)
    .finally(() => app.exit(0));
});

app.on("window-all-closed", () => {
  app.quit();
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  void app.whenReady().then(async () => {
    try {
      registerIpc();
      const url = await startServer();
      createWindow(url);
      if (SMOKE) {
        let exitCode = 0;
        try {
          await smokeTest(url);
        } catch (err) {
          exitCode = 1;
          const message = err instanceof Error ? err.message : String(err);
          console.error("SMOKE_FAILED", message);
          if (process.env.LIGHTHOUSECRAFT_SMOKE_OUT) fs.writeFileSync(process.env.LIGHTHOUSECRAFT_SMOKE_OUT, JSON.stringify({ error: message }));
        } finally {
          quitting = true;
          await stopServer().catch(() => undefined);
          app.exit(exitCode);
        }
      }
    } catch (err) {
      console.error("LighthouseCraft n'a pas pu démarrer :", err instanceof Error ? err.message : String(err));
      quitting = true;
      app.exit(1);
    }
  });
}
