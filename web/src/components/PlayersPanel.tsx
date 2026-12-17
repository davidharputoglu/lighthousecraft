import { useEffect, useState } from "react";
import { api } from "../api";
import { useI18n } from "../i18n";
import type { PlayersData, SettingsSaveResult } from "../types";

const OP_LEVELS = [4, 3, 2, 1] as const;

type Props = { id: string };

export function PlayersPanel({ id }: Props) {
  const { t } = useI18n();
  const [data, setData] = useState<PlayersData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [playerName, setPlayerName] = useState("");
  const [opName, setOpName] = useState("");
  const [opLevel, setOpLevel] = useState(4);

  async function load() {
    setLoadError(null);
    try {
      setData(await api<PlayersData>(`/servers/${id}/players`));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : t("players.loadFailed"));
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loadError) {
    return (
      <div className="card settings-card">
        <div className="alert alert-error">{loadError}</div>
        <button className="btn" onClick={() => void load()}>
          {t("common.retry")}
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="card settings-card">
        <p className="muted">{t("players.loading")}</p>
      </div>
    );
  }

  if (data.proxy) {
    return (
      <div className="card settings-card">
        <p className="muted">{t("players.proxyNote")}</p>
      </div>
    );
  }

  if (data.bedrock) {
    return (
      <>
        <div className="card settings-card">
          <h2 className="section-title">{t("players.connectTitle")}</h2>
          <div className="addresses">
            {data.addresses.map((item) => (
              <div key={`${item.label}-${item.address}`} className="address-row">
                <span className="muted small">{item.label === "Cette machine" ? t("players.thisMachine") : item.label}</span>
                <code>{item.address}</code>
              </div>
            ))}
          </div>
          <p className="hint">{t("players.connectHint", { port: data.port })}</p>
          <p className="hint">{t("players.bedrockFirewallHint", { port: data.port })}</p>
        </div>
        <div className="card settings-card">
          <h2 className="section-title">{t("players.bedrockTitle")}</h2>
          <p className="muted">{t("players.bedrockNote")}</p>
        </div>
      </>
    );
  }

  const locked = data.started;

  async function mutate(action: () => Promise<PlayersData>, message: string) {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      setData(await action());
      setSuccess(message);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.actionFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function addWhitelist(event: React.FormEvent) {
    event.preventDefault();
    if (!playerName.trim()) return;
    const name = playerName.trim();
    await mutate(
      () =>
        api<PlayersData>(`/servers/${id}/players/whitelist`, {
          method: "POST",
          body: JSON.stringify({ name }),
        }),
      t("players.whitelistAdded", { name }),
    );
    setPlayerName("");
  }

  async function removeWhitelist(name: string) {
    await mutate(
      () =>
        api<PlayersData>(`/servers/${id}/players/whitelist/${encodeURIComponent(name)}`, {
          method: "DELETE",
        }),
      t("players.whitelistRemoved", { name }),
    );
  }

  async function addOp(event: React.FormEvent) {
    event.preventDefault();
    if (!opName.trim()) return;
    const name = opName.trim();
    await mutate(
      () =>
        api<PlayersData>(`/servers/${id}/players/ops`, {
          method: "POST",
          body: JSON.stringify({ name, level: opLevel }),
        }),
      t("players.opAdded", { name, level: opLevel }),
    );
    setOpName("");
  }

  async function removeOp(name: string) {
    await mutate(
      () =>
        api<PlayersData>(`/servers/${id}/players/ops/${encodeURIComponent(name)}`, {
          method: "DELETE",
        }),
      t("players.opRemoved", { name }),
    );
  }

  async function toggleWhitelist() {
    const current = data;
    if (!current) return;
    const next = !current.whitelistEnabled;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await api<SettingsSaveResult>(`/servers/${id}/settings`, {
        method: "PUT",
        body: JSON.stringify({ properties: { "white-list": next ? "true" : "false" } }),
      });
      setData(await api<PlayersData>(`/servers/${id}/players`));
      setSuccess(next ? t("players.whitelistOn") : t("players.whitelistOff"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.actionFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="card settings-card">
        <h2 className="section-title">{t("players.connectTitle")}</h2>
        <div className="addresses">
          {data.addresses.map((item) => (
            <div key={`${item.label}-${item.address}`} className="address-row">
              <span className="muted small">{item.label === "Cette machine" ? t("players.thisMachine") : item.label}</span>
              <code>{item.address}</code>
            </div>
          ))}
        </div>
        <p className="hint">{t("players.connectHint", { port: data.port })}</p>
        <p className="hint">
          {t("players.firewallHint", { port: data.port })}{" "}
          <a
            href="https://minecraft.wiki/w/Tutorial:Setting_up_a_Java_Edition_server"
            target="_blank"
            rel="noreferrer"
          >
            {t("players.wikiLink")}
          </a>
          .
        </p>
        {data.port === 25565 && <p className="hint">{t("players.portDefaultHint")}</p>}
      </div>

      {!data.onlineMode && (
        <div className="alert alert-warn">
          {t("players.offlineWarn")
            .split("online-mode=false")
            .flatMap((part, index) =>
              index === 0
                ? [part]
                : [
                    <code key={index}>online-mode=false</code>,
                    part,
                  ],
            )}
        </div>
      )}
      {!data.whitelistEnabled && <div className="alert alert-warn">{t("players.whitelistOffWarn")}</div>}

      <div className="card settings-card">
        <div className="console-head">
          <h2 className="section-title">{t("players.whitelistTitle")}</h2>
          <div className="console-actions">
            <span className="tag">{data.whitelistEnabled ? t("players.enabled") : t("players.disabled")}</span>
            <button className="btn small" onClick={() => void toggleWhitelist()} disabled={busy || locked}>
              {data.whitelistEnabled ? t("players.whitelistDisable") : t("players.whitelistEnable")}
            </button>
          </div>
        </div>
        <p className="muted small">{t("players.whitelistDesc")}</p>
        {data.whitelist.length === 0 ? (
          <p className="hint">{t("players.whitelistEmpty")}</p>
        ) : (
          <div className="settings-list">
            {data.whitelist.map((player) => (
              <div key={player.uuid || player.name} className="player-row">
                <div>
                  <strong>{player.name}</strong>
                  <div className="player-id">{player.uuid}</div>
                </div>
                <button
                  className="btn btn-danger small"
                  onClick={() => void removeWhitelist(player.name)}
                  disabled={busy || locked}
                >
                  {t("settings.remove")}
                </button>
              </div>
            ))}
          </div>
        )}
        <form className="player-form" onSubmit={(event) => void addWhitelist(event)}>
          <input
            type="text"
            placeholder={t("players.namePlaceholder")}
            value={playerName}
            onChange={(event) => setPlayerName(event.target.value)}
            disabled={locked}
          />
          <button className="btn btn-primary" type="submit" disabled={busy || locked || !playerName.trim()}>
            {t("players.whitelistAdd")}
          </button>
        </form>
      </div>

      <div className="card settings-card">
        <h2 className="section-title">{t("players.opsTitle")}</h2>
        <p className="muted small">{t("players.opsDesc")}</p>
        {data.ops.length === 0 ? (
          <p className="hint">{t("players.opsEmpty")}</p>
        ) : (
          <div className="settings-list">
            {data.ops.map((player) => (
              <div key={player.uuid || player.name} className="player-row">
                <div>
                  <strong>{player.name}</strong> <span className="tag">{t("players.opLevel", { level: player.level })}</span>
                  <div className="player-id">{player.uuid}</div>
                </div>
                <button
                  className="btn btn-danger small"
                  onClick={() => void removeOp(player.name)}
                  disabled={busy || locked}
                >
                  {t("settings.remove")}
                </button>
              </div>
            ))}
          </div>
        )}
        <form className="player-form" onSubmit={(event) => void addOp(event)}>
          <input
            type="text"
            placeholder={t("players.namePlaceholder")}
            value={opName}
            onChange={(event) => setOpName(event.target.value)}
            disabled={locked}
          />
          <select value={opLevel} onChange={(event) => setOpLevel(Number(event.target.value))} disabled={locked}>
            {OP_LEVELS.map((value) => (
              <option key={value} value={value}>
                {t(`settings.perm.${value}` as "settings.perm.1")}
              </option>
            ))}
          </select>
          <button className="btn btn-primary" type="submit" disabled={busy || locked || !opName.trim()}>
            {t("players.opAdd")}
          </button>
        </form>
      </div>

      {locked && <div className="alert alert-warn">{t("players.locked")}</div>}
      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-ok">{success}</div>}
    </>
  );
}
