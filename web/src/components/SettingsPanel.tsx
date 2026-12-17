import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { formatGb, useI18n } from "../i18n";
import type { MessageKey } from "../locales/fr";
import type { Server, ServerSettingsData, SettingProperty, SettingsSaveResult, SystemInfo } from "../types";
import { RamPlan } from "./RamPlan";

type Field = {
  key: string;
  kind: "bool" | "number" | "text" | "password" | "select";
  fallback: string;
  min?: number;
  max?: number;
  options?: string[];
};

type Section = { titleKey: MessageKey; fields: Field[] };

const GAMEMODES = ["survival", "creative", "adventure", "spectator"];
const DIFFICULTIES = ["peaceful", "easy", "normal", "hard"];
const LEVEL_TYPES = ["minecraft:normal", "minecraft:flat", "minecraft:large_biomes", "minecraft:amplified"];
const PERMISSION_LEVELS = ["1", "2", "3", "4"];

const SECTIONS: Section[] = [
  {
    titleKey: "settings.section.general",
    fields: [
      { key: "motd", kind: "text", fallback: "A Minecraft Server" },
      { key: "server-port", kind: "number", min: 1, max: 65535, fallback: "25565" },
      { key: "max-players", kind: "number", min: 1, max: 10000, fallback: "20" },
      { key: "online-mode", kind: "bool", fallback: "true" },
      { key: "enable-status", kind: "bool", fallback: "true" },
      { key: "hide-online-players", kind: "bool", fallback: "false" },
      { key: "enable-command-block", kind: "bool", fallback: "false" },
      { key: "player-idle-timeout", kind: "number", min: 0, fallback: "0" },
    ],
  },
  {
    titleKey: "settings.section.game",
    fields: [
      { key: "pvp", kind: "bool", fallback: "true" },
      { key: "allow-flight", kind: "bool", fallback: "false" },
      { key: "gamemode", kind: "select", fallback: "survival", options: GAMEMODES },
      { key: "force-gamemode", kind: "bool", fallback: "false" },
      { key: "difficulty", kind: "select", fallback: "easy", options: DIFFICULTIES },
      { key: "hardcore", kind: "bool", fallback: "false" },
      { key: "allow-nether", kind: "bool", fallback: "true" },
      { key: "spawn-monsters", kind: "bool", fallback: "true" },
      { key: "spawn-animals", kind: "bool", fallback: "true" },
      { key: "spawn-npcs", kind: "bool", fallback: "true" },
    ],
  },
  {
    titleKey: "settings.section.world",
    fields: [
      { key: "level-name", kind: "text", fallback: "world" },
      { key: "level-seed", kind: "text", fallback: "" },
      { key: "level-type", kind: "select", fallback: "minecraft:normal", options: LEVEL_TYPES },
      { key: "generate-structures", kind: "bool", fallback: "true" },
      { key: "spawn-protection", kind: "number", min: 0, fallback: "16" },
      { key: "view-distance", kind: "number", min: 2, max: 32, fallback: "10" },
      { key: "simulation-distance", kind: "number", min: 2, max: 32, fallback: "10" },
      { key: "max-world-size", kind: "number", min: 1, fallback: "29999984" },
    ],
  },
  {
    titleKey: "settings.section.access",
    fields: [
      { key: "white-list", kind: "bool", fallback: "false" },
      { key: "enforce-whitelist", kind: "bool", fallback: "false" },
      { key: "enforce-secure-profile", kind: "bool", fallback: "true" },
      { key: "prevent-proxy-connections", kind: "bool", fallback: "false" },
    ],
  },
  {
    titleKey: "settings.section.network",
    fields: [
      { key: "server-ip", kind: "text", fallback: "" },
      { key: "network-compression-threshold", kind: "number", fallback: "256" },
      { key: "enable-query", kind: "bool", fallback: "false" },
      { key: "query.port", kind: "number", min: 1, max: 65535, fallback: "25565" },
      { key: "enable-rcon", kind: "bool", fallback: "false" },
      { key: "rcon.port", kind: "number", min: 1, max: 65535, fallback: "25575" },
      { key: "rcon.password", kind: "password", fallback: "" },
      { key: "max-tick-time", kind: "number", min: -1, fallback: "60000" },
      { key: "op-permission-level", kind: "select", fallback: "4", options: PERMISSION_LEVELS },
      { key: "function-permission-level", kind: "select", fallback: "2", options: PERMISSION_LEVELS },
      { key: "broadcast-console-to-ops", kind: "bool", fallback: "true" },
      { key: "broadcast-rcon-to-ops", kind: "bool", fallback: "true" },
    ],
  },
];

const BEDROCK_SECTIONS: Section[] = [
  {
    titleKey: "settings.section.general",
    fields: [
      { key: "server-name", kind: "text", fallback: "Dedicated Server" },
      { key: "server-port", kind: "number", min: 1, max: 65535, fallback: "19132" },
      { key: "server-portv6", kind: "number", min: 1, max: 65535, fallback: "19133" },
      { key: "max-players", kind: "number", min: 1, max: 500, fallback: "10" },
      { key: "online-mode", kind: "bool", fallback: "true" },
      { key: "allow-list", kind: "bool", fallback: "false" },
      { key: "enable-lan-visibility", kind: "bool", fallback: "true" },
    ],
  },
  {
    titleKey: "settings.section.game",
    fields: [
      { key: "gamemode", kind: "select", fallback: "survival", options: ["survival", "creative", "adventure"] },
      { key: "difficulty", kind: "select", fallback: "normal", options: DIFFICULTIES },
      { key: "allow-cheats", kind: "bool", fallback: "false" },
      { key: "default-player-permission-level", kind: "select", fallback: "member", options: ["visitor", "member", "operator"] },
      { key: "player-idle-timeout", kind: "number", min: 0, fallback: "30" },
    ],
  },
  {
    titleKey: "settings.section.world",
    fields: [
      { key: "level-name", kind: "text", fallback: "Bedrock level" },
      { key: "level-seed", kind: "text", fallback: "" },
      { key: "view-distance", kind: "number", min: 4, max: 32, fallback: "32" },
      { key: "tick-distance", kind: "number", min: 4, max: 12, fallback: "4" },
      { key: "texturepack-required", kind: "bool", fallback: "false" },
      { key: "compression-threshold", kind: "number", min: 0, max: 65535, fallback: "1" },
    ],
  },
];

const JAVA_CATALOG_KEYS = new Set(SECTIONS.flatMap((section) => section.fields.map((field) => field.key)));
const BEDROCK_CATALOG_KEYS = new Set(BEDROCK_SECTIONS.flatMap((section) => section.fields.map((field) => field.key)));
const CATALOG_KEYS = new Set([...JAVA_CATALOG_KEYS, ...BEDROCK_CATALOG_KEYS]);
const HINT_KEYS = new Set([
  "motd", "server-port", "max-players", "online-mode", "enable-status", "hide-online-players", "enable-command-block", "player-idle-timeout",
  "pvp", "allow-flight", "force-gamemode", "hardcore", "allow-nether", "spawn-monsters", "spawn-animals", "spawn-npcs",
  "level-name", "level-seed", "level-type", "generate-structures", "spawn-protection", "view-distance", "simulation-distance", "max-world-size",
  "white-list", "enforce-whitelist", "enforce-secure-profile", "prevent-proxy-connections",
  "server-ip", "network-compression-threshold", "enable-query", "enable-rcon", "max-tick-time",
  "server-portv6", "allow-list", "allow-cheats", "default-player-permission-level", "tick-distance",
]);
const PROP_KEY_RE = /^[A-Za-z0-9_.-]+$/;

type Baseline = {
  values: Record<string, string>;
  custom: SettingProperty[];
  eula: boolean;
  memoryMb: number;
  jvmArgs: string;
};

function snapshot(data: ServerSettingsData): Baseline {
  const map = new Map(data.properties.map((entry) => [entry.key, entry.value]));
  const values: Record<string, string> = {};
  for (const section of data.bedrock ? BEDROCK_SECTIONS : SECTIONS) {
    for (const field of section.fields) values[field.key] = map.get(field.key) ?? field.fallback;
  }
  return {
    values,
    custom: data.properties.filter((entry) => !CATALOG_KEYS.has(entry.key)),
    eula: data.eulaAccepted,
    memoryMb: data.memoryMb,
    jvmArgs: data.jvmArgs,
  };
}

type Props = {
  id: string;
  onSaved: (server: Server) => void;
};

export function SettingsPanel({ id, onSaved }: Props) {
  const { lang, t } = useI18n();
  const [data, setData] = useState<ServerSettingsData | null>(null);
  const [baseline, setBaseline] = useState<Baseline | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [custom, setCustom] = useState<SettingProperty[]>([]);
  const [eula, setEula] = useState(false);
  const [memoryText, setMemoryText] = useState("2048");
  const [system, setSystem] = useState<SystemInfo | null>(null);
  const [jvmArgs, setJvmArgs] = useState("");
  const [newKey, setNewKey] = useState("");
  const [newValue, setNewValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  function apply(dataNext: ServerSettingsData) {
    const base = snapshot(dataNext);
    setData(dataNext);
    setBaseline(base);
    setValues({ ...base.values });
    setCustom(base.custom.map((entry) => ({ ...entry })));
    setEula(base.eula);
    setMemoryText(String(base.memoryMb));
    setJvmArgs(base.jvmArgs);
  }

  async function load() {
    setLoadError(null);
    setError(null);
    try {
      apply(await api<ServerSettingsData>(`/servers/${id}/settings`));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : t("settings.loadFailed"));
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    let alive = true;
    api<SystemInfo>("/system")
      .then((info) => {
        if (alive) setSystem(info);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const dirty = useMemo(() => {
    if (!baseline || !data) return false;
    if (eula !== baseline.eula) return true;
    if (jvmArgs.trim() !== baseline.jvmArgs.trim()) return true;
    if (Number(memoryText) !== baseline.memoryMb) return true;
    for (const key of data.bedrock ? BEDROCK_CATALOG_KEYS : JAVA_CATALOG_KEYS) {
      if (values[key] !== baseline.values[key]) return true;
    }
    if (custom.length !== baseline.custom.length) return true;
    for (const entry of custom) {
      const old = baseline.custom.find((item) => item.key === entry.key);
      if (!old || old.value !== entry.value) return true;
    }
    return false;
  }, [baseline, data, eula, jvmArgs, memoryText, values, custom]);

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

  if (!data || !baseline) {
    return (
      <div className="card settings-card">
        <p className="muted">{t("settings.loading")}</p>
      </div>
    );
  }

  const memory = Number(memoryText);
  const memoryValid = Number.isInteger(memory) && memory >= 512;
  const locked = data.started;

  function update(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setSuccess(null);
  }

  function updateCustom(index: number, value: string) {
    setCustom((current) => current.map((entry, i) => (i === index ? { ...entry, value } : entry)));
    setSuccess(null);
  }

  function removeCustom(key: string) {
    setCustom((current) => current.filter((entry) => entry.key !== key));
    setSuccess(null);
  }

  function addCustom() {
    const key = newKey.trim();
    if (!PROP_KEY_RE.test(key)) {
      setError(t("settings.invalidKey"));
      return;
    }
    if (CATALOG_KEYS.has(key) || custom.some((entry) => entry.key === key)) {
      setError(t("settings.duplicateKey", { key }));
      return;
    }
    setError(null);
    setCustom((current) => [...current, { key, value: newValue }]);
    setNewKey("");
    setNewValue("");
    setSuccess(null);
  }

  function discard() {
    if (!baseline) return;
    setValues({ ...baseline.values });
    setCustom(baseline.custom.map((entry) => ({ ...entry })));
    setEula(baseline.eula);
    setMemoryText(String(baseline.memoryMb));
    setJvmArgs(baseline.jvmArgs);
    setNewKey("");
    setNewValue("");
    setError(null);
    setSuccess(null);
  }

  async function save() {
    if (!baseline || !data) return;
    if (!memoryValid) {
      setError(t("settings.memoryError"));
      return;
    }
    setBusy(true);
    setError(null);
    setSuccess(null);
    const properties: Record<string, string> = {};
    if (!data.proxy) {
      for (const key of CATALOG_KEYS) {
        if (values[key] !== baseline.values[key]) properties[key] = values[key];
      }
      for (const entry of custom) {
        const old = baseline.custom.find((item) => item.key === entry.key);
        if (!old || old.value !== entry.value) properties[entry.key] = entry.value;
      }
    }
    const removeProperties = baseline.custom
      .filter((item) => !custom.some((entry) => entry.key === item.key))
      .map((item) => item.key);

    const payload: Record<string, unknown> = { memoryMb: memory, jvmArgs };
    if (!data.proxy) {
      payload.properties = properties;
      payload.removeProperties = removeProperties;
      payload.eulaAccepted = eula;
    }
    try {
      const result = await api<SettingsSaveResult>(`/servers/${id}/settings`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      apply(result.settings);
      onSaved(result.server);
      setSuccess(t("settings.saved"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("settings.saveFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="card settings-card">
        <h2 className="section-title">{t("settings.eulaTitle")}</h2>
        {data.proxy ? (
          <p className="muted">{t("settings.proxyNoEula")}</p>
        ) : data.bedrock ? (
          <p className="muted">{t("settings.bedrockEulaNote")}</p>
        ) : (
          <>
            <p className="muted">
              {t("settings.eulaBody")}{" "}
              <a href="https://www.minecraft.net/en-us/eula" target="_blank" rel="noreferrer">
                https://www.minecraft.net/en-us/eula
              </a>
              .
            </p>
            <label className="check">
              <input type="checkbox" checked={eula} onChange={(event) => { setEula(event.target.checked); setSuccess(null); }} />
              <span>{t("settings.eulaCheck")}</span>
            </label>
            <p className="hint">
              {t("settings.eulaStatusBefore", { status: data.eulaAccepted ? t("settings.eulaAccepted") : t("settings.eulaNotAccepted") })}{" "}
              <code>eula.txt</code> {t("settings.eulaStatusAfter")}
            </p>
          </>
        )}
      </div>

      <div className="card settings-card">
        <h2 className="section-title">{t("settings.resourcesTitle")}</h2>
        {data.bedrock ? (
          <div className="info-box">{t("settings.bedrockResourcesNote")}</div>
        ) : (
        <>
        <div className="settings-grid">
          <label className="setting">
            <span className="setting-label">{t("settings.memory")}</span>
            <input
              type="number"
              min={512}
              step={512}
              value={memoryText}
              onChange={(event) => { setMemoryText(event.target.value); setSuccess(null); }}
            />
            <span className="hint">
              {memoryValid
                ? t("settings.memoryUsed", { size: formatGb(memory, lang, t("common.gb")) })
                : t("settings.memoryInvalid")}
            </span>
          </label>
          <label className="setting">
            <span className="setting-label">{t("settings.jvmArgs")}</span>
            <input
              type="text"
              placeholder="-XX:+UseG1GC"
              value={jvmArgs}
              onChange={(event) => { setJvmArgs(event.target.value); setSuccess(null); }}
            />
            <span className="hint">{t("settings.jvmArgsHint")}</span>
          </label>
        </div>
        <RamPlan
          system={system}
          memoryMb={memoryValid ? memory : 0}
          onPick={(mb) => {
            setMemoryText(String(mb));
            setSuccess(null);
          }}
        />
        </>
        )}
      </div>

      {!data.proxy && (
        <div className="card settings-card">
          <h2 className="section-title">{t("settings.propsTitle")}</h2>
          <p className="muted">{t("settings.propsSubtitle")}</p>
          {values["white-list"] === "true" && values["online-mode"] === "false" && (
            <div className="alert alert-warn">{t("settings.whitelistOfflineWarn")}</div>
          )}
          {(data.bedrock ? BEDROCK_SECTIONS : SECTIONS).map((section) => (
            <section key={section.titleKey} className="settings-section">
              <h3>{t(section.titleKey)}</h3>
              <div className="settings-grid">
                {section.fields.map((field) => (
                  <SettingField
                    key={field.key}
                    field={field}
                    value={values[field.key]}
                    bedrock={data.bedrock}
                    onChange={(value) => update(field.key, value)}
                  />
                ))}
              </div>
            </section>
          ))}

          <section className="settings-section">
            <h3>{t("settings.otherTitle")}</h3>
            <p className="hint">{t("settings.otherHint")}</p>
            {custom.length > 0 && (
              <div className="settings-list">
                {custom.map((entry, index) => (
                  <div key={entry.key} className="custom-prop">
                    <code>{entry.key}</code>
                    <input
                      type="text"
                      value={entry.value}
                      onChange={(event) => updateCustom(index, event.target.value)}
                    />
                    <button className="btn btn-danger small" onClick={() => removeCustom(entry.key)}>
                      {t("settings.remove")}
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="custom-prop add-prop">
              <input
                type="text"
                placeholder={t("settings.keyPlaceholder")}
                value={newKey}
                onChange={(event) => setNewKey(event.target.value)}
              />
              <input
                type="text"
                placeholder={t("settings.valuePlaceholder")}
                value={newValue}
                onChange={(event) => setNewValue(event.target.value)}
              />
              <button className="btn small" onClick={addCustom}>
                {t("settings.add")}
              </button>
            </div>
          </section>
        </div>
      )}

      {locked && <div className="alert alert-warn">{t("settings.locked")}</div>}
      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-ok">{success}</div>}

      <div className="settings-actions">
        <button className="btn btn-primary" onClick={() => void save()} disabled={busy || locked || !dirty}>
          {busy ? t("settings.saving") : t("settings.save")}
        </button>
        <button className="btn" onClick={discard} disabled={busy || !dirty}>
          {t("settings.discard")}
        </button>
        <button className="btn btn-ghost" onClick={() => void load()} disabled={busy}>
          {t("settings.reload")}
        </button>
      </div>
    </>
  );
}

function optionLabel(fieldKey: string, value: string, translate: (key: MessageKey) => string): string {
  if (fieldKey === "gamemode") return translate(`wizard.mode.${value}` as MessageKey);
  if (fieldKey === "difficulty") return translate(`wizard.diff.${value}` as MessageKey);
  if (fieldKey === "level-type") return translate(`wizard.world.${value.replace("minecraft:", "")}` as MessageKey);
  if (fieldKey === "default-player-permission-level") return translate(`settings.bedrockPerm.${value}` as MessageKey);
  if (fieldKey === "op-permission-level" || fieldKey === "function-permission-level") {
    return translate(`settings.perm.${value}` as MessageKey);
  }
  return value;
}

function SettingField({
  field,
  value,
  bedrock,
  onChange,
}: {
  field: Field;
  value: string;
  bedrock: boolean;
  onChange: (value: string) => void;
}) {
  const { t } = useI18n();
  const options = field.options ? [...field.options] : [];
  if (field.kind === "select" && !options.includes(value)) {
    options.unshift(value);
  }

  return (
    <div className="setting">
      <div className="setting-head">
        <span className="setting-label">{t(`field.${field.key}.label` as MessageKey)}</span>
        <code className="setting-key">{field.key}</code>
      </div>
      {field.kind === "bool" ? (
        <label className="setting-toggle">
          <input
            type="checkbox"
            checked={value === "true"}
            onChange={(event) => onChange(event.target.checked ? "true" : "false")}
          />
          <span>{value === "true" ? t("settings.on") : t("settings.off")}</span>
        </label>
      ) : field.kind === "select" ? (
        <select value={value} onChange={(event) => onChange(event.target.value)}>
          {options.map((option) => (
            <option key={option} value={option}>
              {optionLabel(field.key, option, (key) => t(key))}
            </option>
          ))}
        </select>
      ) : (
        <input
          type={field.kind === "number" ? "number" : field.kind === "password" ? "password" : "text"}
          min={field.min}
          max={field.max}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {HINT_KEYS.has(field.key) && (
        <span className="hint">
          {bedrock && field.key === "server-port"
            ? t("field.server-port.bedrockHint")
            : t(`field.${field.key}.hint` as MessageKey)}
        </span>
      )}
    </div>
  );
}
