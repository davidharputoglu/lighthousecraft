import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { useI18n } from "../i18n";
import type { PluginHit, PluginList } from "../types";

export function PluginsPanel({ id }: { id: string }) {
  const { t } = useI18n();
  const [list, setList] = useState<PluginList | null>(null);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<PluginHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    api<PluginList>(`/servers/${id}/plugins`)
      .then(setList)
      .catch(() => undefined);
  }, [id]);

  const runSearch = useCallback(
    async (text: string) => {
      setSearching(true);
      setError(null);
      try {
        const data = await api<{ hits: PluginHit[] }>(`/servers/${id}/plugins/search?q=${encodeURIComponent(text)}`);
        setHits(data.hits);
      } catch (err) {
        setHits([]);
        setError(err instanceof Error ? err.message : t("plugins.searchFailed"));
      } finally {
        setSearching(false);
      }
    },
    [id, t],
  );

  useEffect(() => {
    refresh();
    void runSearch("");
  }, [refresh, runSearch]);

  async function install(hit: PluginHit) {
    setBusyId(hit.projectId);
    setMessage(null);
    setError(null);
    try {
      const result = await api<{ installed: string; title: string; versionNumber: string }>(
        `/servers/${id}/plugins/install`,
        { method: "POST", body: JSON.stringify({ projectId: hit.projectId }) },
      );
      setMessage(t("plugins.installedMessage", { title: hit.title, file: result.installed }));
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("plugins.installFailed"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="card plugins-card">
      <h2 className="section-title">{t("plugins.title")}</h2>
      <p className="muted small">{t("plugins.subtitle")}</p>
      {list && list.plugins.length > 0 && (
        <div className="plugin-installed">
          <span className="label">{t("plugins.installed")}</span>
          <div className="plugin-chips">
            {list.plugins.map((plugin) => (
              <span key={plugin.fileName} className="tag">
                {plugin.fileName}
              </span>
            ))}
          </div>
        </div>
      )}
      <form
        className="plugin-search"
        onSubmit={(event) => {
          event.preventDefault();
          void runSearch(query);
        }}
      >
        <input
          type="text"
          placeholder={t("plugins.searchPlaceholder")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button className="btn" type="submit" disabled={searching}>
          {searching ? t("common.searching") : t("common.search")}
        </button>
      </form>
      {error && <div className="alert alert-error">{error}</div>}
      {message && <p className="ok-text small">{message}</p>}
      <div className="plugin-list">
        {hits.map((hit) => (
          <div key={hit.projectId} className="plugin-row">
            <div className="plugin-info">
              <strong>{hit.title}</strong> <span className="muted small">{t("plugins.by", { author: hit.author })}</span>
              <div className="muted small">{hit.description}</div>
            </div>
            <button className="btn small" disabled={busyId !== null} onClick={() => void install(hit)}>
              {busyId === hit.projectId ? t("common.downloading") : t("common.install")}
            </button>
          </div>
        ))}
        {!searching && hits.length === 0 && <p className="muted small">{t("plugins.notFound")}</p>}
      </div>
    </div>
  );
}
