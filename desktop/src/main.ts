/**
 * Desktop window for LighthouseCraft.
 * Starts the local server (bundled in one file), then shows the interface in a native window.
 */
import { app, BrowserWindow, dialog, ipcMain, shell } from "electron";
import { autoUpdater } from "electron-updater";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { pathToFileURL } from "node:url";

const APP_NAME = "LighthouseCraft";
const SMOKE = process.env.LIGHTHOUSECRAFT_SMOKE_TEST === "1";
const LANGUAGES = ["", "fr", "en", "it", "pt", "es", "tr", "ar"];

type UiLang = "fr" | "en" | "it" | "pt" | "es" | "tr" | "ar";

const UPDATE_TEXT: Record<UiLang, { ready: (version: string) => string; detail: string; restart: string; later: string }> = {
  fr: {
    ready: (version) => `LighthouseCraft ${version} est prêt à être installé.`,
    detail: "L'application va redémarrer pour installer la mise à jour. Tes serveurs seront arrêtés.",
    restart: "Redémarrer maintenant",
    later: "Plus tard",
  },
  en: {
    ready: (version) => `LighthouseCraft ${version} is ready to install.`,
    detail: "The application will restart to install the update. Your servers will be stopped.",
    restart: "Restart now",
    later: "Later",
  },
  it: {
    ready: (version) => `LighthouseCraft ${version} è pronto per l'installazione.`,
    detail: "L'applicazione si riavvierà per installare l'aggiornamento. I tuoi server verranno arrestati.",
    restart: "Riavvia ora",
    later: "Più tardi",
  },
  pt: {
    ready: (version) => `LighthouseCraft ${version} está pronto para instalar.`,
    detail: "A aplicação vai reiniciar para instalar a atualização. Os seus servidores serão parados.",
    restart: "Reiniciar agora",
    later: "Mais tarde",
  },
  es: {
    ready: (version) => `LighthouseCraft ${version} está listo para instalarse.`,
    detail: "La aplicación se reiniciará para instalar la actualización. Tus servidores se detendrán.",
    restart: "Reiniciar ahora",
    later: "Más tarde",
  },
  tr: {
    ready: (version) => `LighthouseCraft ${version} yüklenmeye hazır.`,
    detail: "Uygulama güncellemeyi yüklemek için yeniden başlatılacak. Sunucularınız durdurulacak.",
    restart: "Şimdi yeniden başlat",
    later: "Daha sonra",
  },
  ar: {
    ready: (version) => `LighthouseCraft ${version} جاهز للتثبيت.`,
    detail: "ستُعاد تهيئة التطبيق لتثبيت التحديث. سيتم إيقاف خوادمك.",
    restart: "إعادة التشغيل الآن",
    later: "لاحقاً",
  },
};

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
let installingUpdate = false;
let promptedUpdateVersion: string | null = null;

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

function updateLanguage(): UiLang {
  const configured = loadDesktopConfig(configDir()).language.toLowerCase();
  const candidate = configured || app.getLocale().toLowerCase().split("-")[0];
  return candidate in UPDATE_TEXT ? (candidate as UiLang) : "fr";
}

/** Windows NSIS, Linux AppImage and Linux deb/rpm/pacman packages can update automatically. */
function canAutoUpdate(): boolean {
  if (!app.isPackaged) return false;
  if (process.platform === "win32") return !process.env.PORTABLE_EXECUTABLE_DIR;
  if (process.platform === "linux") {
    if (process.env.APPIMAGE) return true;
    try {
      const type = fs.readFileSync(path.join(process.resourcesPath, "package-type"), "utf8").trim();
      return type === "deb" || type === "rpm" || type === "pacman";
    } catch {
      return false;
    }
  }
  return false;
}

async function installUpdate(): Promise<void> {
  installingUpdate = true;
  try {
    await stopServer();
  } catch {
    /* install the update even if the local server did not stop cleanly */
  }
  quitting = true;
  autoUpdater.quitAndInstall(false, true);
  const timer = setTimeout(() => {
    installingUpdate = false;
  }, 120_000);
  timer.unref();
}

async function promptInstallUpdate(version: string): Promise<void> {
  if (!mainWindow || promptedUpdateVersion === version) return;
  promptedUpdateVersion = version;
  const text = UPDATE_TEXT[updateLanguage()];
  const result = await dialog.showMessageBox(mainWindow, {
    type: "info",
    title: APP_NAME,
    message: text.ready(version),
    detail: text.detail,
    buttons: [text.restart, text.later],
    defaultId: 0,
    cancelId: 1,
    noLink: true,
  });
  if (result.response === 0) void installUpdate();
}

function setupAutoUpdater(): void {
  if (SMOKE || !canAutoUpdate()) return;
  autoUpdater.logger = {
    info: (message?: unknown) => console.log("[maj]", message),
    warn: (message?: unknown) => console.warn("[maj]", message),
    error: (message?: unknown) => console.error("[maj]", message),
    debug: (message?: unknown) => console.log("[maj]", message),
  };
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.allowPrerelease = false;
  autoUpdater.on("error", (error) => {
    console.warn("[maj] Erreur :", error instanceof Error ? error.message : String(error));
  });
  autoUpdater.on("update-available", (info) => {
    console.log(`[maj] Version ${info.version} trouvée, téléchargement.`);
  });
  autoUpdater.on("update-not-available", () => {
    console.log("[maj] L'application est à jour.");
  });
  autoUpdater.on("update-downloaded", (info) => {
    console.log(`[maj] Version ${info.version} téléchargée.`);
    void promptInstallUpdate(info.version);
  });
  const check = () => {
    void autoUpdater.checkForUpdates().catch((error: unknown) => {
      console.warn("[maj] Vérification impossible :", error instanceof Error ? error.message : String(error));
    });
  };
  setTimeout(check, 10_000);
  setInterval(check, 6 * 60 * 60 * 1000);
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
  if (installingUpdate) return;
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
      setupAutoUpdater();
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
