import { useState } from "react";
import { api } from "../api";
import { useI18n } from "../i18n";
import type { JavaInstall } from "../types";

type Props = {
  installs: JavaInstall[];
  onClose: () => void;
  onRefresh: () => void;
};

export function JavaPanel({ installs, onClose, onRefresh }: Props) {
  const { t } = useI18n();
  const [major, setMajor] = useState(21);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  async function install() {
    setBusy(true);
    setMessage(null);
    setFailed(false);
    try {
      const result = await api<{ install: JavaInstall }>("/java/portable", {
        method: "POST",
        body: JSON.stringify({ major }),
      });
      setMessage(t("java.installedMessage", { major: result.install.major, path: result.install.path }));
      onRefresh();
    } catch (err) {
      setFailed(true);
      setMessage(err instanceof Error ? err.message : t("java.installFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <h2>{t("java.title")}</h2>
          <button className="btn btn-ghost small" onClick={onClose}>
            {t("common.close")}
          </button>
        </div>

        {installs.length === 0 ? (
          <p className="muted">{t("java.none")}</p>
        ) : (
          <div className="java-list">
            {installs.map((item) => (
              <div key={item.path} className="java-row">
                <div>
                  <strong>Java {item.major}</strong> — {item.vendor} {item.version}
                  <span className="tag">{t(item.source === "system" ? "java.source.system" : "java.source.application")}</span>
                  <div className="muted small mono">{item.path}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="java-install-row">
          <label className="field">
            <span className="label">{t("java.installPortable")}</span>
            <select value={major} onChange={(event) => setMajor(Number(event.target.value))}>
              {[8, 11, 17, 21, 25].map((value) => (
                <option key={value} value={value}>
                  Java {value}
                </option>
              ))}
            </select>
            <span className="hint">{t("java.installHint")}</span>
          </label>
          <button className="btn btn-primary" onClick={() => void install()} disabled={busy}>
            {busy ? t("common.downloading") : t("common.install")}
          </button>
        </div>
        {message && <p className={failed ? "warn-text" : "ok-text"}>{message}</p>}
      </div>
    </div>
  );
}
