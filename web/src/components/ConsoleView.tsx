import { useEffect, useRef, useState } from "react";
import { api, ApiError, statusLabel, typeLabel } from "../api";
import { formatGb, useI18n } from "../i18n";
import { localizeServerMessage } from "../serverMessages";
import type { JavaInstall, LogLine, Server } from "../types";
import { PluginsPanel } from "./PluginsPanel";
import { SettingsPanel } from "./SettingsPanel";
import { PlayersPanel } from "./PlayersPanel";

const PLUGIN_TYPES = ["paper", "purpur", "folia"];
const INSTALLER_TYPES = ["quilt", "forge", "neoforge"];
const PROXY_TYPES = ["velocity", "waterfall", "bungeecord"];

type Props = {
  id: string;
  onBack: () => void;
  onJavaChanged: () => void;
};

type JavaHelp = { needJava: number; installs: JavaInstall[] };

export function ConsoleView({ id, onBack, onJavaChanged }: Props) {
  const { lang, t } = useI18n();
  const gb = (mb: number) => formatGb(mb, lang, t("common.gb"));
  const [server, setServer] = useState<Server | null>(null);
  const [logs, setLogs] = useState<LogLine[]>([]);
  const [command, setCommand] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [eulaChecked, setEulaChecked] = useState(false);
  const [javaHelp, setJavaHelp] = useState<JavaHelp | null>(null);
  const [watchBottom, setWatchBottom] = useState(true);
  const [tab, setTab] = useState<"console" | "settings" | "players">("console");
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    const tick = () =>
      api<Server>(`/servers/${id}`)
        .then((data) => alive && setServer(data))
        .catch((err) => alive && setError(err.message));
    void tick();
    const timer = setInterval(tick, 2000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [id]);

  useEffect(() => {
    const source = new EventSource(`/api/servers/${id}/logs`);
    source.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === "snapshot") {
        setLogs(data.lines);
        setServer((current) =>
          current ? { ...current, status: data.status, cause: data.cause, download: data.download ?? current.download } : current,
        );
      } else if (data.type === "log") {
        setLogs((current) => [...current.slice(-2500), { t: data.t, line: data.line }]);
      } else if (data.type === "status") {
        setServer((current) => (current ? { ...current, status: data.status, cause: data.cause } : current));
      } else if (data.type === "download") {
        setServer((current) => (current ? { ...current, download: data.download } : current));
      }
    };
    return () => source.close();
  }, [id]);

  useEffect(() => {
    if (!watchBottom || !logRef.current) return;
    logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [logs, watchBottom]);

  async function start(javaPath?: string) {
    setBusy(true);
    setError(null);
    setJavaHelp(null);
    try {
      const updated = await api<Server>(`/servers/${id}/start`, {
        method: "POST",
        body: JSON.stringify({ javaPath }),
      });
      setServer(updated);
    } catch (err) {
      if (err instanceof ApiError && typeof err.data.needJava === "number") {
        setJavaHelp({ needJava: err.data.needJava, installs: (err.data.installs as JavaInstall[]) ?? [] });
      }
      setError(err instanceof Error ? err.message : t("console.startFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function acceptAndStart() {
    setBusy(true);
    setError(null);
    try {
      await api<Server>(`/servers/${id}/eula`, { method: "POST", body: JSON.stringify({ accept: true }) });
      const updated = await api<Server>(`/servers/${id}/start`, { method: "POST", body: JSON.stringify({}) });
      setServer(updated);
    } catch (err) {
      if (err instanceof ApiError && typeof err.data.needJava === "number") {
        setJavaHelp({ needJava: err.data.needJava, installs: (err.data.installs as JavaInstall[]) ?? [] });
      }
      setError(err instanceof Error ? err.message : t("console.startFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function stop() {
    setBusy(true);
    try {
      setServer(await api<Server>(`/servers/${id}/stop`, { method: "POST", body: "{}" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("console.stopFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!command.trim()) return;
    try {
      await api(`/servers/${id}/command`, { method: "POST", body: JSON.stringify({ command }) });
      setCommand("");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("console.sendFailed"));
    }
  }

  const download = server?.download;
  const downloadPercent = download?.total ? Math.round((download.received / download.total) * 100) : 0;
  const downloading = !server || (server.status === "downloading" && !download?.done);

  return (
    <div className="console-page">
      <div className="page-head">
        <div>
          <button className="btn btn-ghost small" onClick={onBack}>
            {t("console.back")}
          </button>
          <h1>{server?.name ?? t("console.server")}</h1>
          {server && (
            <p className="muted">
              {server.edition === "bedrock"
                ? t("console.metaBedrock", {
                    type: typeLabel(server.type),
                    version: server.version,
                    port: server.port,
                  })
                : t("console.meta", {
                    type: typeLabel(server.type),
                    version: server.version,
                    port: server.port,
                    memory: gb(server.memoryMb),
                    java: server.javaMajorRequired,
                  })}
            </p>
          )}
        </div>
        <div className="console-actions">
          {server && <span className={`pill pill-${server.status}`}>{statusLabel(server.status, t)}</span>}
          {server && (server.status === "running" || server.status === "starting") && (
            <button className="btn btn-danger" onClick={() => void stop()} disabled={busy}>
              {t("console.stop")}
            </button>
          )}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {server && !downloading && (
        <div className="tabs" role="tablist">
          <button
            role="tab"
            aria-selected={tab === "console"}
            className={tab === "console" ? "tab active" : "tab"}
            onClick={() => setTab("console")}
          >
            {t("console.tab.console")}
          </button>
          <button
            role="tab"
            aria-selected={tab === "settings"}
            className={tab === "settings" ? "tab active" : "tab"}
            onClick={() => setTab("settings")}
          >
            {t("console.tab.settings")}
          </button>
          {!PROXY_TYPES.includes(server.type) && (
            <button
              role="tab"
              aria-selected={tab === "players"}
              className={tab === "players" ? "tab active" : "tab"}
              onClick={() => setTab("players")}
            >
              {t("console.tab.players")}
            </button>
          )}
        </div>
      )}

      {server && !downloading && tab === "settings" && (
        <SettingsPanel id={id} onSaved={(updated) => setServer(updated)} />
      )}

      {server && !downloading && tab === "players" && <PlayersPanel id={id} />}

      {tab === "console" && (
        <>
      {downloading && (
        <div className="card">
          <h2 className="section-title">{t("console.downloadTitle")}</h2>
          <p className="muted">
            {t("console.downloadBody", {
              type: server ? typeLabel(server.type) : t("console.server"),
              version: server?.version ?? "",
            })}
            {server && INSTALLER_TYPES.includes(server.type) ? t("console.downloadInstaller") : ""}
          </p>
          <div className="progress large">
            <div className="progress-bar" style={{ width: `${Math.max(4, downloadPercent)}%` }} />
            <span className="progress-text">
              {download?.total
                ? t("console.downloadProgress", {
                    percent: downloadPercent,
                    received: Math.round(download.received / 1048576),
                    total: Math.round(download.total / 1048576),
                  })
                : `${downloadPercent} %`}
            </span>
          </div>
          {download?.error && <div className="alert alert-error">{localizeServerMessage(download.error)}</div>}
        </div>
      )}

      {server && !downloading && !server.eulaAccepted && (
        <div className="card eula">
          <h2 className="section-title">{t("console.eulaTitle")}</h2>
          <p>
            {t("console.eulaBody")}{" "}
            <a href="https://www.minecraft.net/en-us/eula" target="_blank" rel="noreferrer">
              https://www.minecraft.net/en-us/eula
            </a>
            .
          </p>
          <p className="muted">
            {t("console.eulaMutedBefore")} <code>eula.txt</code> {t("console.eulaMutedAfter")}
          </p>
          <label className="check">
            <input type="checkbox" checked={eulaChecked} onChange={(event) => setEulaChecked(event.target.checked)} />
            <span>{t("console.eulaCheck")}</span>
          </label>
          <button className="btn btn-primary" disabled={!eulaChecked || busy} onClick={() => void acceptAndStart()}>
            {t("console.eulaAcceptStart")}
          </button>
        </div>
      )}

      {server?.cause && server.status === "crashed" && (
        <div className="alert alert-error">
          <strong>{t("console.cause")}</strong> {localizeServerMessage(server.cause)}
        </div>
      )}

      {javaHelp && (
        <div className="card">
          <h2 className="section-title">{t("console.javaMissingTitle", { major: javaHelp.needJava })}</h2>
          <p className="muted">
            {t("console.javaMissingBody", { version: server?.version ?? "", major: javaHelp.needJava })}
          </p>
          <PortableInstall major={javaHelp.needJava} onInstalled={() => { onJavaChanged(); void start(); }} />
          {javaHelp.installs.length > 0 && (
            <div className="java-list">
              {javaHelp.installs.map((item) => (
                <div key={item.path} className="java-row">
                  <div>
                    <strong>Java {item.major}</strong> — {item.vendor} {item.version}
                    <div className="muted small mono">{item.path}</div>
                  </div>
                  <button className="btn small" onClick={() => void start(item.path)} disabled={busy}>
                    {t("console.useJava")}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {server && !downloading && PLUGIN_TYPES.includes(server.type) && <PluginsPanel id={id} />}

      {server && !downloading && server.eulaAccepted && (
        <div className="card console">
          <div className="console-head">
            <h2 className="section-title">{t("console.live")}</h2>
            <label className="check small">
              <input type="checkbox" checked={watchBottom} onChange={(event) => setWatchBottom(event.target.checked)} />
              <span>{t("console.followEnd")}</span>
            </label>
          </div>
          <div className="log" ref={logRef}>
            {logs.length === 0 ? (
              <div className="muted">{t("console.noOutput")}</div>
            ) : (
              logs.map((entry, index) => (
                <div key={`${entry.t}-${index}`} className={entry.line.startsWith("[lighthousecraft]") ? "log-line own" : "log-line"}>
                  {entry.line}
                </div>
              ))
            )}
          </div>
          <form className="command-bar" onSubmit={(event) => void send(event)}>
            <input
              type="text"
              placeholder={t("console.commandPlaceholder")}
              value={command}
              onChange={(event) => setCommand(event.target.value)}
              disabled={server.status !== "running"}
            />
            <button className="btn btn-primary" type="submit" disabled={server.status !== "running"}>
              {t("console.send")}
            </button>
          </form>
          {server.status === "stopped" && (
            <button className="btn btn-primary" onClick={() => void start()} disabled={busy}>
              {t("console.start")}
            </button>
          )}
          {server.status === "crashed" && (
            <button className="btn btn-primary" onClick={() => void start()} disabled={busy}>
              {t("console.retryStart")}
            </button>
          )}
          <p className="hint">{t("console.hint")}</p>
        </div>
      )}
        </>
      )}
    </div>
  );
}

function PortableInstall({ major, onInstalled }: { major: number; onInstalled: () => void }) {
  const { t } = useI18n();
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [systemCommand, setSystemCommand] = useState<{ title: string; command: string; note?: string } | null>(null);

  useEffect(() => {
    api<{ title: string; command: string; note?: string }>(`/java/command?major=${major}`)
      .then(setSystemCommand)
      .catch(() => undefined);
  }, [major]);

  async function install() {
    setState("busy");
    setMessage(null);
    try {
      await api(`/java/portable`, { method: "POST", body: JSON.stringify({ major }) });
      setState("done");
      setMessage(t("console.javaChoice1Done"));
      onInstalled();
    } catch (err) {
      setState("error");
      setMessage(err instanceof Error ? err.message : t("common.installFailed"));
    }
  }

  return (
    <div className="java-choices">
      <div className="java-choice">
        <div className="java-choice-head">
          <strong>{t("console.javaChoice1Title")}</strong>
          <span className="tag ok">{t("console.javaChoice1Tag")}</span>
        </div>
        <p className="muted small">{t("console.javaChoice1Desc", { major })}</p>
        <button className="btn btn-primary" onClick={() => void install()} disabled={state === "busy"}>
          {state === "busy" ? t("common.downloading") : t("console.javaChoice1Button", { major })}
        </button>
        {message && <p className={state === "error" ? "warn-text" : "ok-text"}>{message}</p>}
      </div>
      <div className="java-choice">
        <div className="java-choice-head">
          <strong>{t("console.javaChoice2Title")}</strong>
        </div>
        <p className="muted small">{t("console.javaChoice2Desc")}</p>
        {systemCommand ? (
          <>
            <div className="command-box mono">{systemCommand.command}</div>
            <p className="hint">
              {systemCommand.title}
              {systemCommand.note ? ` — ${systemCommand.note}` : ""}
            </p>
          </>
        ) : (
          <p className="hint">{t("console.javaChoice2Unavailable")}</p>
        )}
      </div>
    </div>
  );
}
