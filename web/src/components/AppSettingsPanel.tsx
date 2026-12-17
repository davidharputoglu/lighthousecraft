import { useState } from "react";
import { api } from "../api";
import { LANGUAGES, useI18n, type Lang } from "../i18n";
import type { AppConfigResponse, HostsChangeResponse } from "../types";

type Props = {
  initial: AppConfigResponse;
  onSaved: (next: AppConfigResponse) => void;
  onClose: () => void;
};

const LANG_CODES = ["fr", "en", "it", "pt", "es", "tr", "ar"];

export function AppSettingsPanel({ initial, onSaved, onClose }: Props) {
  const { setLang, t } = useI18n();
  const [data, setData] = useState<AppConfigResponse>(initial);
  const cfg = data.config;
  const rt = data.runtime;

  const [language, setLanguage] = useState<string>(cfg.language);
  const [dataDir, setDataDir] = useState(cfg.dataDir);
  const [port, setPort] = useState(String(cfg.port));
  const [serverPort, setServerPort] = useState(String(cfg.defaultServerPort));
  const [browserName, setBrowserName] = useState(cfg.browserName);

  const [busy, setBusy] = useState(false);
  const [hostsBusy, setHostsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [hostsMessage, setHostsMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const previewHost = browserName.trim().toLowerCase() || "127.0.0.1";
  const previewPortValue = Number(port);
  const previewPort = previewPortValue >= 1 && previewPortValue <= 65535 ? previewPortValue : 8787;
  const previewUrl = `http://${previewHost}:${previewPort}`;

  function chooseLanguage(value: string) {
    setLanguage(value);
    setSuccess(null);
    if (value) {
      setLang(value as Lang);
      return;
    }
    const nav = (navigator.language || "fr").toLowerCase().split("-")[0];
    setLang((LANG_CODES.includes(nav) ? nav : "fr") as Lang);
  }

  async function browse() {
    if (!window.lighthousecraft?.chooseFolder) return;
    const folder = await window.lighthousecraft.chooseFolder(dataDir || rt.dataDir);
    if (folder) {
      setDataDir(folder);
      setSuccess(null);
    }
  }

  async function save() {
    setBusy(true);
    setError(null);
    setSuccess(null);
    setHostsMessage(null);
    try {
      const result = await api<AppConfigResponse>("/config", {
        method: "PUT",
        body: JSON.stringify({
          language,
          dataDir,
          port: Number(port),
          defaultServerPort: Number(serverPort),
          browserName,
        }),
      });
      setData(result);
      onSaved(result);
      setLanguage(result.config.language);
      setDataDir(result.config.dataDir);
      setPort(String(result.config.port));
      setServerPort(String(result.config.defaultServerPort));
      setBrowserName(result.config.browserName);
      setSuccess(t("appSettings.saved"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("appSettings.saveFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function changeHosts(action: "apply" | "remove") {
    setHostsBusy(true);
    setHostsMessage(null);
    try {
      const res = await api<HostsChangeResponse>("/config/hosts", {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      const next: AppConfigResponse = { config: res.config, runtime: res.runtime, restartRequired: res.restartRequired };
      setData(next);
      onSaved(next);
      const result = res.result;
      if (result.ok) {
        setHostsMessage({ ok: true, text: t("appSettings.hostsDone") });
      } else if (result.reason === "noname") {
        setHostsMessage({ ok: false, text: t("appSettings.hostsNoName") });
      } else if (result.reason === "unsupported") {
        setHostsMessage({ ok: false, text: t("appSettings.hostsUnsupported") });
      } else if (result.reason === "cancelled") {
        setHostsMessage({ ok: false, text: t("appSettings.hostsCancelled") });
      } else if (result.reason === "invalid") {
        setHostsMessage({ ok: false, text: t("srv.configBrowserName") });
      } else {
        setHostsMessage({ ok: false, text: t("appSettings.hostsFailed", { detail: result.detail ?? "" }) });
      }
    } catch (err) {
      setHostsMessage({ ok: false, text: err instanceof Error ? err.message : t("common.error") });
    } finally {
      setHostsBusy(false);
    }
  }

  const hosts = rt.hosts;
  const disabled = busy || hostsBusy;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-wide" onClick={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <h2>{t("appSettings.title")}</h2>
          <button className="btn btn-ghost small" onClick={onClose}>
            {t("common.close")}
          </button>
        </div>
        <p className="muted small">{t("appSettings.subtitle")}</p>

        <section className="app-setting-block">
          <h3>{t("appSettings.installTitle")}</h3>
          <label className="field">
            <span className="label">{t("appSettings.installDir")}</span>
            <input type="text" readOnly value={rt.installDir ?? "—"} />
            <span className="hint">{t("appSettings.installHint")}</span>
          </label>
        </section>

        <section className="app-setting-block">
          <h3>{t("appSettings.languageTitle")}</h3>
          <label className="field">
            <span className="label">{t("appSettings.language")}</span>
            <select value={language} onChange={(event) => chooseLanguage(event.target.value)} disabled={disabled}>
              <option value="">{t("appSettings.languageAuto")}</option>
              {LANGUAGES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.label}
                </option>
              ))}
            </select>
            <span className="hint">{t("appSettings.languageHint")}</span>
          </label>
        </section>

        <section className="app-setting-block">
          <h3>{t("appSettings.dataTitle")}</h3>
          <label className="field">
            <span className="label">{t("appSettings.dataDir")}</span>
            <span className="inline-row">
              <input
                type="text"
                value={dataDir}
                placeholder={t("appSettings.dataDirPlaceholder")}
                onChange={(event) => {
                  setDataDir(event.target.value);
                  setSuccess(null);
                }}
                disabled={disabled}
              />
              {window.lighthousecraft?.chooseFolder && (
                <button className="btn" type="button" onClick={() => void browse()} disabled={disabled}>
                  {t("appSettings.dataBrowse")}
                </button>
              )}
            </span>
            <span className="hint">{t("appSettings.dataCurrent", { path: rt.dataDir })}</span>
            <span className="hint">{t("appSettings.dataHint")}</span>
          </label>
        </section>

        <section className="app-setting-block">
          <h3>{t("appSettings.portsTitle")}</h3>
          <div className="form-row">
            <label className="field">
              <span className="label">{t("appSettings.interfacePort")}</span>
              <input
                type="number"
                min={1024}
                max={65535}
                value={port}
                onChange={(event) => {
                  setPort(event.target.value);
                  setSuccess(null);
                }}
                disabled={disabled}
              />
              <span className="hint">{t("appSettings.interfacePortHint", { url: rt.browserUrl })}</span>
            </label>
            <label className="field">
              <span className="label">{t("appSettings.serverPort")}</span>
              <input
                type="number"
                min={1}
                max={65535}
                value={serverPort}
                onChange={(event) => {
                  setServerPort(event.target.value);
                  setSuccess(null);
                }}
                disabled={disabled}
              />
              <span className="hint">{t("appSettings.serverPortHint")}</span>
            </label>
          </div>
        </section>

        <section className="app-setting-block">
          <h3>{t("appSettings.browserTitle")}</h3>
          <label className="field">
            <span className="label">{t("appSettings.browserName")}</span>
            <input
              type="text"
              value={browserName}
              placeholder={t("appSettings.browserNamePlaceholder")}
              onChange={(event) => {
                setBrowserName(event.target.value);
                setSuccess(null);
                setHostsMessage(null);
              }}
              disabled={disabled}
            />
            <span className="hint">{t("appSettings.browserPreview", { url: previewUrl })}</span>
            <span className="hint">{t("appSettings.browserUrlHint")}</span>
          </label>

          <h3>{t("appSettings.hostsTitle")}</h3>
          {hosts.supported ? (
            <>
              {cfg.browserName ? (
                <>
                  <p className="hosts-status">
                    {hosts.entryPresent ? t("appSettings.hostsPresent") : t("appSettings.hostsAbsent")}
                  </p>
                  {hosts.entryPresent && (
                    <p className="hosts-status">
                      {hosts.resolvedLocally ? t("appSettings.hostsResolved") : t("appSettings.hostsNotResolved")}
                    </p>
                  )}
                </>
              ) : (
                <p className="hosts-status">{t("appSettings.hostsNoName")}</p>
              )}
              <div className="hosts-actions">
                <button
                  className="btn small"
                  type="button"
                  onClick={() => void changeHosts("apply")}
                  disabled={disabled || !cfg.browserName}
                >
                  {t("appSettings.hostsApply")}
                </button>
                {hosts.entryPresent && (
                  <button
                    className="btn btn-danger small"
                    type="button"
                    onClick={() => void changeHosts("remove")}
                    disabled={disabled}
                  >
                    {t("appSettings.hostsRemove")}
                  </button>
                )}
                {cfg.browserName && hosts.entryPresent && (
                  <a className="btn small" href={rt.browserUrl} target="_blank" rel="noreferrer">
                    {t("appSettings.openBrowser")}
                  </a>
                )}
              </div>
              {hostsMessage && <p className={hostsMessage.ok ? "ok-text small" : "warn-text small"}>{hostsMessage.text}</p>}
            </>
          ) : (
            <p className="hint">{t("appSettings.hostsUnsupported")}</p>
          )}
        </section>

        {data.restartRequired && (
          <div className="alert alert-warn app-restart">
            <span>{t("appSettings.restartNeeded")}</span>
            {window.lighthousecraft?.restart && (
              <button className="btn btn-primary small" type="button" onClick={() => window.lighthousecraft?.restart()}>
                {t("appSettings.restart")}
              </button>
            )}
          </div>
        )}
        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-ok">{success}</div>}

        <div className="settings-actions">
          <button className="btn btn-primary" type="button" onClick={() => void save()} disabled={disabled}>
            {busy ? t("appSettings.saving") : t("appSettings.save")}
          </button>
          <button className="btn btn-ghost" type="button" onClick={onClose}>
            {t("common.close")}
          </button>
        </div>
      </div>
    </div>
  );
}
