import { useCallback, useEffect, useState } from "react";
import { api, statusLabel, typeLabel } from "./api";
import { formatGb, LANGUAGES, useI18n, type Lang } from "./i18n";
import { localizeServerMessage } from "./serverMessages";
import type { AppConfigResponse, JavaInstall, Server, SystemInfo } from "./types";
import { Wizard } from "./components/Wizard";
import { ConsoleView } from "./components/ConsoleView";
import { JavaPanel } from "./components/JavaPanel";
import { AppSettingsPanel } from "./components/AppSettingsPanel";
import { ThemePanel } from "./components/ThemePanel";

type View = { name: "list" } | { name: "wizard" } | { name: "console"; id: string };

export default function App() {
  const { lang, setLang, t } = useI18n();
  const [view, setView] = useState<View>({ name: "list" });
  const [servers, setServers] = useState<Server[]>([]);
  const [system, setSystem] = useState<SystemInfo | null>(null);
  const [javas, setJavas] = useState<JavaInstall[]>([]);
  const [javaOpen, setJavaOpen] = useState(false);
  const [appConfig, setAppConfig] = useState<AppConfigResponse | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [list, sys] = await Promise.all([api<Server[]>("/servers"), api<SystemInfo>("/system")]);
      setServers(list);
      setSystem(sys);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : t("common.connectionError"));
    }
  }, [t]);

  const loadJava = useCallback(async () => {
    try {
      const data = await api<{ installs: JavaInstall[] }>("/java");
      setJavas(data.installs);
    } catch {
      setJavas([]);
    }
  }, []);

  const loadConfig = useCallback(async () => {
    try {
      setAppConfig(await api<AppConfigResponse>("/config"));
    } catch {
      /* settings unavailable */
    }
  }, []);

  useEffect(() => {
    void load();
    void loadJava();
    void loadConfig();
  }, [load, loadJava, loadConfig]);

  useEffect(() => {
    if (view.name !== "list") return;
    const timer = setInterval(() => void load(), 3000);
    return () => clearInterval(timer);
  }, [view.name, load]);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand" onClick={() => setView({ name: "list" })} role="button" tabIndex={0}>
          <img className="brand-mark" src="/logo.png" alt="" aria-hidden="true" />
          <div>
            <div className="brand-title">LighthouseCraft</div>
            <div className="brand-sub">{t("app.tagline")}</div>
          </div>
        </div>
        <div className="topbar-right">
          {system && (
            <div className="machine">
              <span className="chip">{t("common.ram", { amount: formatGb(system.totalRamMb, lang, t("common.gb")) })}</span>
              <span className="chip">{t("common.cores", { count: system.cores })}</span>
              <span className="chip">
                {system.platform} · {system.arch}
              </span>
            </div>
          )}
          <button className="btn btn-ghost" onClick={() => setThemeOpen(true)}>
            <span className="theme-dot" aria-hidden="true" />
            {t("app.theme")}
          </button>
          <select
            className="lang-select"
            aria-label={t("app.language")}
            title={t("app.language")}
            value={lang}
            onChange={(event) => setLang(event.target.value as Lang)}
          >
            {LANGUAGES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.label}
              </option>
            ))}
          </select>
          {appConfig?.runtime.desktop && (
            <button className="btn btn-ghost" onClick={() => setSettingsOpen(true)}>
              {t("appSettings.open")}
            </button>
          )}
          <button className="btn btn-ghost" onClick={() => setJavaOpen(true)}>
            {t("app.java", { value: javas.length ? `v${javas[0].major}` : t("app.javaNone") })}
          </button>
        </div>
      </header>

      <main className="content">
        {loadError && <div className="alert alert-error">{loadError}</div>}

        {view.name === "list" && (
          <>
            <div className="page-head">
              <div>
                <h1>{t("list.title")}</h1>
                <p className="muted">{t("list.subtitle")}</p>
              </div>
              <button className="btn btn-primary" onClick={() => setView({ name: "wizard" })}>
                {t("list.create")}
              </button>
            </div>

            {servers.length === 0 ? (
              <div className="empty">
                <div className="empty-icon">🌱</div>
                <h2>{t("list.emptyTitle")}</h2>
                <p className="muted">{t("list.emptyBody")}</p>
                <button className="btn btn-primary" onClick={() => setView({ name: "wizard" })}>
                  {t("list.emptyCta")}
                </button>
              </div>
            ) : (
              <div className="server-grid">
                {servers.map((server) => (
                  <article key={server.id} className="card server-card">
                    <div className="server-card-head">
                      <h2>{server.name}</h2>
                      <span className={`pill pill-${server.status}`}>{statusLabel(server.status, t)}</span>
                    </div>
                    <div className="server-meta">
                      <span className="tag">{server.edition === "bedrock" ? "Bedrock" : "Java"}</span>
                      <span>{typeLabel(server.type)}</span>
                      <span>{server.version}</span>
                      <span>port {server.port}</span>
                      {server.edition !== "bedrock" && <span>{formatGb(server.memoryMb, lang, t("common.gb"))}</span>}
                    </div>
                    {server.status === "downloading" && server.download && (
                      <div className="progress">
                        <div
                          className="progress-bar"
                          style={{
                            width: `${
                              server.download.total
                                ? Math.min(100, Math.round((server.download.received / server.download.total) * 100))
                                : 5
                            }%`,
                          }}
                        />
                        <span className="progress-text">
                          {t("list.downloading")}
                          {server.download.total
                            ? ` — ${Math.round((server.download.received / server.download.total) * 100)} %`
                            : "…"}
                        </span>
                      </div>
                    )}
                    {server.status === "crashed" && server.cause && (
                      <div className="alert alert-warn">{localizeServerMessage(server.cause)}</div>
                    )}
                    <div className="server-card-foot">
                      <button className="btn" onClick={() => setView({ name: "console", id: server.id })}>
                        {t("list.openConsole")}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        {view.name === "wizard" && (
          <Wizard
            system={system}
            defaultServerPort={appConfig?.config.defaultServerPort ?? 25565}
            onCancel={() => setView({ name: "list" })}
            onCreated={(id) => {
              void load();
              setView({ name: "console", id });
            }}
          />
        )}

        {view.name === "console" && (
          <ConsoleView
            id={view.id}
            onBack={() => {
              void load();
              setView({ name: "list" });
            }}
            onJavaChanged={() => void loadJava()}
          />
        )}
      </main>

      <footer className="footer">
        <span>
          {t("app.footerBefore")} <strong>{t("app.footerAuthor")}</strong>
          {t("app.footerAfter")}
        </span>
        <a href="mailto:kasparof57@gmail.com">kasparof57@gmail.com</a>
      </footer>

      {themeOpen && <ThemePanel onClose={() => setThemeOpen(false)} />}

      {javaOpen && (
        <JavaPanel
          installs={javas}
          onClose={() => setJavaOpen(false)}
          onRefresh={() => {
            void loadJava();
          }}
        />
      )}

      {settingsOpen && appConfig && (
        <AppSettingsPanel
          initial={appConfig}
          onSaved={(next) => {
            setAppConfig(next);
            void loadConfig();
          }}
          onClose={() => {
            setSettingsOpen(false);
            void loadConfig();
          }}
        />
      )}
    </div>
  );
}
