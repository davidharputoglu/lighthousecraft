import { useEffect, useMemo, useState } from "react";
import { api, ApiError } from "../api";
import { formatGb, useI18n } from "../i18n";
import { localizeServerMessage } from "../serverMessages";
import { RamPlan } from "./RamPlan";
import type { JavaInstall, PortCheck, Server, SystemInfo, VersionEntry } from "../types";

const TYPES = [
  { id: "vanilla", label: "Vanilla", tag: "" },
  { id: "paper", label: "Paper", tag: "wizard.tag.plugins" },
  { id: "purpur", label: "Purpur", tag: "wizard.tag.plugins" },
  { id: "folia", label: "Folia", tag: "wizard.tag.plugins" },
  { id: "fabric", label: "Fabric", tag: "wizard.tag.mods" },
  { id: "quilt", label: "Quilt", tag: "wizard.tag.mods" },
  { id: "forge", label: "Forge", tag: "wizard.tag.mods" },
  { id: "neoforge", label: "NeoForge", tag: "wizard.tag.mods" },
  { id: "velocity", label: "Velocity", tag: "wizard.tag.proxy" },
  { id: "waterfall", label: "Waterfall", tag: "wizard.tag.proxy" },
  { id: "bungeecord", label: "BungeeCord", tag: "wizard.tag.proxy" },
  { id: "bedrock", label: "Bedrock Dedicated Server", tag: "wizard.tag.bedrock" },
] as const;

const JAVA_TYPES = TYPES.filter((item) => item.id !== "bedrock");
const EDITIONS = [
  { id: "java", title: "wizard.edition.java", desc: "wizard.edition.javaDesc" },
  { id: "bedrock", title: "wizard.edition.bedrock", desc: "wizard.edition.bedrockDesc" },
] as const;
const BEDROCK_PORT = 19132;

const PROXY_TYPES = new Set(["velocity", "waterfall", "bungeecord"]);
const INSTALLER_TYPES = new Set(["quilt", "forge", "neoforge"]);

const WORLD_TYPES = ["normal", "flat", "large_biomes", "amplified"] as const;
const DIFFICULTIES = ["peaceful", "easy", "normal", "hard"] as const;
const GAMEMODES = ["survival", "creative", "adventure", "spectator"] as const;
const BEDROCK_GAMEMODES = GAMEMODES.filter((mode) => mode !== "spectator");

const ACCESS = [
  { id: "vpn", key: "vpn" },
  { id: "port-forward", key: "forward" },
  { id: "playitgg", key: "playit" },
] as const;

const STEPS = ["wizard.step.type", "wizard.step.version", "wizard.step.resources", "wizard.step.world", "wizard.step.network"] as const;

type Props = {
  system: SystemInfo | null;
  defaultServerPort: number;
  onCancel: () => void;
  onCreated: (id: string) => void;
};

export function Wizard({ system, defaultServerPort, onCancel, onCreated }: Props) {
  const { lang, t } = useI18n();
  const gb = (mb: number) => formatGb(mb, lang, t("common.gb"));
  const [step, setStep] = useState(0);
  const [edition, setEdition] = useState<"java" | "bedrock">("java");
  const [type, setType] = useState("vanilla");
  const [version, setVersion] = useState("");
  const [versions, setVersions] = useState<VersionEntry[]>([]);
  const [showSnapshots, setShowSnapshots] = useState(false);
  const [versionsError, setVersionsError] = useState<string | null>(null);
  const [javaRequired, setJavaRequired] = useState<number | null>(null);
  const [javaInstall, setJavaInstall] = useState<JavaInstall | null>(null);

  const [players, setPlayers] = useState(10);
  const [memoryMb, setMemoryMb] = useState(2048);
  const [cpus, setCpus] = useState<number>(0);
  const [jvmArgs, setJvmArgs] = useState("");

  const [worldName, setWorldName] = useState("world");
  const [seed, setSeed] = useState("");
  const [worldType, setWorldType] = useState("normal");
  const [difficulty, setDifficulty] = useState("normal");
  const [gamemode, setGamemode] = useState("survival");

  const [port, setPort] = useState(defaultServerPort);
  const [portCheck, setPortCheck] = useState<PortCheck | null>(null);
  const [accessMode, setAccessMode] = useState("vpn");

  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  const isProxy = PROXY_TYPES.has(type);
  const isBedrock = edition === "bedrock";
  const needsInstaller = INSTALLER_TYPES.has(type);
  const typeInfo = TYPES.find((item) => item.id === type) ?? TYPES[0];

  const maxMemoryMb = useMemo(() => {
    if (system?.memoryPlan) return system.memoryPlan.maxRamMb;
    const total = system?.totalRamMb ?? 8192;
    return Math.max(1024, Math.min(total - 1024, 16384));
  }, [system]);

  function chooseType(next: string) {
    setType(next);
    setVersion("");
    setJavaRequired(null);
    setJavaInstall(null);
    setPortCheck(null);
    setPort(PROXY_TYPES.has(next) ? 25577 : defaultServerPort);
  }

  function chooseEdition(next: "java" | "bedrock") {
    if (next === edition) return;
    setEdition(next);
    chooseType(next === "bedrock" ? "bedrock" : "vanilla");
    setPort(next === "bedrock" ? BEDROCK_PORT : defaultServerPort);
  }

  // Version list from the source of the selected software.
  useEffect(() => {
    let alive = true;
    setVersionsError(null);
    setVersions([]);
    setVersion("");
    api<{ versions: VersionEntry[] }>(`/versions?type=${encodeURIComponent(type)}${showSnapshots ? "&all=1" : ""}`)
      .then((data) => {
        if (!alive) return;
        setVersions(data.versions);
        setVersion(data.versions[0]?.id ?? "");
      })
      .catch((err) => {
        if (!alive) return;
        setVersionsError(err instanceof Error ? err.message : t("common.error"));
      });
    return () => {
      alive = false;
    };
  }, [type, showSnapshots, t]);

  // Java needed by the selected software + version (never for Bedrock).
  useEffect(() => {
    if (!version || type === "bedrock") {
      setJavaRequired(null);
      setJavaInstall(null);
      return;
    }
    let alive = true;
    api<{ javaMajor: number; install: JavaInstall | null }>(
      `/versions/${encodeURIComponent(version)}/java?type=${encodeURIComponent(type)}`,
    )
      .then((data) => {
        if (!alive) return;
        setJavaRequired(data.javaMajor);
        setJavaInstall(data.install);
      })
      .catch(() => {
        if (!alive) return;
        setJavaRequired(null);
        setJavaInstall(null);
      });
    return () => {
      alive = false;
    };
  }, [type, version]);

  useEffect(() => {
    if (isBedrock) {
      setWarnings([]);
      return;
    }
    let alive = true;
    api<{ memoryMb: number; warnings: string[] }>("/advice", {
      method: "POST",
      body: JSON.stringify({ players }),
    })
      .then((data) => {
        if (!alive) return;
        setMemoryMb(data.memoryMb);
        setWarnings(data.warnings);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [players, isBedrock]);

  // Port check when the user reaches the network step or edits the port.
  useEffect(() => {
    if (step !== 4) return;
    setPortCheck(null);
    const timer = setTimeout(() => {
      api<PortCheck>("/port/check", {
        method: "POST",
        body: JSON.stringify({ port, protocol: isBedrock ? "udp" : "tcp" }),
      })
        .then(setPortCheck)
        .catch(() => setPortCheck({ port, free: false, message: "Vérification impossible." }));
    }, 350);
    return () => clearTimeout(timer);
  }, [port, step, isBedrock]);

  const suggestedName = `${typeInfo.label} ${version}`.trim();
  const finalName = name.trim() || suggestedName;

  const canContinue =
    step === 0
      ? true
      : step === 1
        ? Boolean(version)
        : step === 2
          ? isBedrock || memoryMb >= 512
          : step === 3
            ? isProxy || worldName.trim().length > 0
            : portCheck?.free === true;

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ server: Server; warnings: string[] }>("/servers", {
        method: "POST",
        body: JSON.stringify({
          name: finalName,
          type,
          version,
          players,
          memoryMb,
          cpus: cpus || null,
          jvmArgs,
          port,
          accessMode,
          world: {
            name: worldName.trim() || "world",
            seed: seed.trim(),
            type: worldType,
            difficulty,
            gamemode,
          },
        }),
      });
      if (result.warnings.length) {
        console.warn(result.warnings);
      }
      onCreated(result.server.id);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : t("wizard.createFailed");
      setError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="wizard">
      <div className="page-head">
        <div>
          <h1>{t("wizard.title")}</h1>
          <p className="muted">{t("wizard.subtitle")}</p>
        </div>
        <button className="btn btn-ghost" onClick={onCancel}>
          {t("common.cancel")}
        </button>
      </div>

      <ol className="steps">
        {STEPS.map((key, index) => (
          <li key={key} className={index === step ? "step active" : index < step ? "step done" : "step"}>
            <span className="step-num">{index < step ? "✓" : index + 1}</span>
            <span>{t(key)}</span>
          </li>
        ))}
      </ol>

      <div className="card wizard-card">
        {step === 0 && (
          <section>
            <h2 className="section-title">{t("wizard.editionLabel")}</h2>
            <p className="muted">{t("wizard.editionSubtitle")}</p>
            <div className="edition-grid">
              {EDITIONS.map((item) => {
                const unsupported = item.id === "bedrock" && system?.platform === "macOS";
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`edition-card ${edition === item.id ? "selected" : ""}`}
                    disabled={unsupported}
                    onClick={() => chooseEdition(item.id)}
                  >
                    <span className="edition-head">
                      <span className="type-name">{t(item.title)}</span>
                      {item.id === "bedrock" ? <span className="tag">Windows · Linux</span> : <span className="tag">Java</span>}
                    </span>
                    <span className="muted small">{t(item.desc)}</span>
                    {unsupported && <span className="hint">{t("wizard.edition.bedrockUnsupported")}</span>}
                  </button>
                );
              })}
            </div>

            {isBedrock ? (
              <div className="info-box bedrock-note">
                <strong>Bedrock Dedicated Server</strong>
                <p>{t("wizard.bedrockTypeNote")}</p>
              </div>
            ) : (
              <>
                <h2 className="section-title wizard-types-title">{t("wizard.typesTitle")}</h2>
                <p className="muted">{t("wizard.typesSubtitle")}</p>
                <div className="type-grid">
                  {JAVA_TYPES.map((item) => (
                    <button
                      key={item.id}
                      className={`type-card ${type === item.id ? "selected" : ""}`}
                      onClick={() => chooseType(item.id)}
                    >
                      <div className="type-head">
                        <span className="type-name">{item.label}</span>
                        {item.tag && <span className="tag">{t(item.tag)}</span>}
                      </div>
                      <span className="muted small">{t(`wizard.type.${item.id}` as "wizard.type.vanilla")}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        {step === 1 && (
          <section>
            <h2 className="section-title">{t("wizard.versionTitle", { name: typeInfo.label })}</h2>
            <p className="muted">{t("wizard.versionSubtitle", { name: typeInfo.label })}</p>

            <label className="field">
              <span className="label">{t("wizard.versionLabel")}</span>
              <select value={version} onChange={(event) => setVersion(event.target.value)} disabled={!versions.length}>
                {versions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.id}
                    {item.type === "snapshot" ? ` ${t("wizard.snapshot")}` : ""}
                  </option>
                ))}
              </select>
              <span className="hint">
                {t("wizard.versionsAvailable", { count: versions.length })}
                {versionsError ? ` ${versionsError}` : ""}
              </span>
            </label>

            <label className="check">
              <input
                type="checkbox"
                checked={showSnapshots}
                onChange={(event) => setShowSnapshots(event.target.checked)}
              />
              <span>{t("wizard.showSnapshots")}</span>
            </label>

            {!isBedrock && (
              <div className="info-box">
                <strong>{t("wizard.javaNeeded")}</strong>{" "}
                {javaRequired
                  ? t("wizard.javaVersion", { major: javaRequired })
                  : version
                    ? t("wizard.javaChecking")
                    : t("wizard.javaChoose")}
                {javaInstall ? (
                  <span className="ok-text">
                    {" "}
                    — {t("wizard.javaInstalled", { vendor: javaInstall.vendor, version: javaInstall.version })}
                  </span>
                ) : javaRequired ? (
                  <span className="warn-text"> — {t("wizard.javaMissing")}</span>
                ) : null}
              </div>
            )}
            {isBedrock && <div className="info-box">{t("wizard.bedrockVersionNote")}</div>}

            {needsInstaller && (
              <div className="info-box">{t("wizard.installerNote", { name: typeInfo.label })}</div>
            )}
          </section>
        )}

        {step === 2 && (
          <section>
            <h2 className="section-title">{t("wizard.resourcesTitle")}</h2>
            <p className="muted">{t("wizard.resourcesSubtitle")}</p>

            {isBedrock ? (
              <>
                <div className="info-box">{t("wizard.memoryBedrockNote")}</div>
                <label className="field">
                  <span className="label">{t("wizard.players")}</span>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={players}
                    onChange={(event) => setPlayers(Math.max(1, Number(event.target.value)))}
                  />
                  <span className="hint">{t("wizard.playersHintBedrock")}</span>
                </label>
                <RamPlan system={system} memoryMb={memoryMb} />
              </>
            ) : (
              <>
                <label className="field">
                  <span className="label">
                    {t("wizard.memory", { size: gb(memoryMb) })}
                  </span>
                  <input
                    type="range"
                    min={Math.min(512, maxMemoryMb)}
                    max={maxMemoryMb}
                    step={512}
                    value={Math.min(Math.max(memoryMb, 512), maxMemoryMb)}
                    onChange={(event) => setMemoryMb(Number(event.target.value))}
                  />
                  <span className="hint">
                    {t("wizard.memoryHint", {
                      recommended: gb(system?.recommendedMemoryMb ?? 2048),
                      total: system ? gb(system.totalRamMb) : "?",
                      cores: system?.cores ?? "?",
                    })}
                  </span>
                </label>

                <RamPlan system={system} memoryMb={memoryMb} onPick={(mb) => setMemoryMb(mb)} />

                <label className="field">
                  <span className="label">{t("wizard.players")}</span>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={players}
                    onChange={(event) => setPlayers(Math.max(1, Number(event.target.value)))}
                  />
                  <span className="hint">{t("wizard.playersHint")}</span>
                </label>

                <label className="field">
                  <span className="label">{t("wizard.cpus")}</span>
                  <select value={cpus} onChange={(event) => setCpus(Number(event.target.value))}>
                    <option value={0}>{t("wizard.cpusAuto", { count: system?.cores ?? "?" })}</option>
                    {Array.from({ length: Math.min(system?.cores ?? 4, 32) }, (_, index) => index + 1).map((count) => (
                      <option key={count} value={count}>
                        {t("common.coresOption", { count })}
                      </option>
                    ))}
                  </select>
                  <span className="hint">{t("wizard.cpusHint")}</span>
                </label>

                {memoryMb > (system?.totalRamMb ?? 0) * 0.8 && (
                  <div className="alert alert-warn">{t("wizard.memoryWarning")}</div>
                )}

                <details className="advanced">
                  <summary>{t("wizard.advancedArgs")}</summary>
                  <label className="field">
                    <span className="label">{t("wizard.extraArgs")}</span>
                    <input
                      type="text"
                      placeholder="-XX:+UseG1GC -XX:MaxGCPauseMillis=200"
                      value={jvmArgs}
                      onChange={(event) => setJvmArgs(event.target.value)}
                    />
                    <span className="hint">{t("wizard.extraArgsHint")}</span>
                  </label>
                </details>
              </>
            )}

            {warnings.map((warning) => (
              <div key={warning} className="alert alert-warn">
                {warning}
              </div>
            ))}
          </section>
        )}

        {step === 3 && (
          <section>
            <h2 className="section-title">{t("wizard.worldTitle")}</h2>
            {isProxy ? (
              <div className="info-box">
                {t("wizard.proxyWorldNote", {
                  name: typeInfo.label,
                  files: "velocity.toml / config.yml",
                })}
              </div>
            ) : (
              <>
                <div className="form-row">
                  <label className="field">
                    <span className="label">{t("wizard.worldName")}</span>
                    <input type="text" value={worldName} onChange={(event) => setWorldName(event.target.value)} />
                    <span className="hint">{t("wizard.worldNameHint")}</span>
                  </label>
                  <label className="field">
                    <span className="label">{t("wizard.seed")}</span>
                    <input
                      type="text"
                      placeholder={t("wizard.seedPlaceholder")}
                      value={seed}
                      onChange={(event) => setSeed(event.target.value)}
                    />
                    <span className="hint">{t("wizard.seedHint")}</span>
                  </label>
                </div>
                <div className="form-row">
                  {!isBedrock && (
                    <label className="field">
                      <span className="label">{t("wizard.worldType")}</span>
                      <select value={worldType} onChange={(event) => setWorldType(event.target.value)}>
                        {WORLD_TYPES.map((item) => (
                          <option key={item} value={item}>
                            {t(`wizard.world.${item}` as "wizard.world.normal")}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label className="field">
                    <span className="label">{t("wizard.difficulty")}</span>
                    <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
                      {DIFFICULTIES.map((item) => (
                        <option key={item} value={item}>
                          {t(`wizard.diff.${item}` as "wizard.diff.normal")}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span className="label">{t("wizard.gamemode")}</span>
                    <select value={gamemode} onChange={(event) => setGamemode(event.target.value)}>
                      {(isBedrock ? BEDROCK_GAMEMODES : GAMEMODES).map((item) => (
                        <option key={item} value={item}>
                          {t(`wizard.mode.${item}` as "wizard.mode.survival")}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </>
            )}
          </section>
        )}

        {step === 4 && (
          <section>
            <h2 className="section-title">{t("wizard.networkTitle")}</h2>
            <div className="form-row">
              <label className="field">
                <span className="label">{t("wizard.port")}</span>
                <input type="number" min={1} max={65535} value={port} onChange={(event) => setPort(Number(event.target.value))} />
                <span className="hint">
                  {isBedrock ? t("wizard.portHintBedrock") : isProxy ? t("wizard.portHintProxy") : t("wizard.portHint")}
                </span>
              </label>
              <div className="field">
                <span className="label">{t("wizard.portState")}</span>
                <div className={`port-state ${portCheck ? (portCheck.free ? "ok" : "bad") : ""}`}>
                  {portCheck ? localizeServerMessage(portCheck.message) : t("wizard.portChecking")}
                </div>
              </div>
            </div>

            <span className="label">{t("wizard.access")}</span>
            <div className="access-list">
              {ACCESS.map((item) => (
                <button
                  key={item.id}
                  className={`access-card ${accessMode === item.id ? "selected" : ""}`}
                  onClick={() => setAccessMode(item.id)}
                >
                  <span className="access-title">
                    <input type="radio" readOnly checked={accessMode === item.id} />{" "}
                    {t(`wizard.access.${item.key}.label` as "wizard.access.vpn.label")}
                  </span>
                  <span className="muted small">
                    {t(`wizard.access.${item.key}.desc` as "wizard.access.vpn.desc")}
                  </span>
                </button>
              ))}
            </div>
            <p className="hint">{t("wizard.accessHint")}</p>

            <div className="recap">
              <h3>{t("wizard.summary")}</h3>
              <dl>
                <div>
                  <dt>{t("wizard.summary.name")}</dt>
                  <dd>{finalName}</dd>
                </div>
                <div>
                  <dt>{t("wizard.summary.edition")}</dt>
                  <dd>{t(isBedrock ? "wizard.edition.bedrock" : "wizard.edition.java")}</dd>
                </div>
                <div>
                  <dt>{t("wizard.summary.type")}</dt>
                  <dd>
                    {typeInfo.label}
                    {typeInfo.tag ? ` (${t(typeInfo.tag)})` : ""}
                  </dd>
                </div>
                <div>
                  <dt>{t("wizard.summary.version")}</dt>
                  <dd>{version}</dd>
                </div>
                {!isBedrock && (
                  <div>
                    <dt>{t("wizard.summary.memory")}</dt>
                    <dd>{gb(memoryMb)}</dd>
                  </div>
                )}
                {!isProxy && (
                  <div>
                    <dt>{t("wizard.summary.world")}</dt>
                    <dd>
                      {worldName} · {t(`wizard.world.${worldType}` as "wizard.world.normal")} ·{" "}
                      {t(`wizard.diff.${difficulty}` as "wizard.diff.normal")} ·{" "}
                      {t(`wizard.mode.${gamemode}` as "wizard.mode.survival")}
                    </dd>
                  </div>
                )}
                <div>
                  <dt>{t("wizard.summary.port")}</dt>
                  <dd>{port}</dd>
                </div>
              </dl>
            </div>
          </section>
        )}

        {error && <div className="alert alert-error">{error}</div>}

        <div className="wizard-foot">
          {step > 0 ? (
            <button className="btn btn-ghost" onClick={() => setStep(step - 1)} disabled={busy}>
              {t("wizard.back")}
            </button>
          ) : (
            <span />
          )}
          {step < 4 ? (
            <button className="btn btn-primary" onClick={() => setStep(step + 1)} disabled={!canContinue}>
              {t("wizard.continue")}
            </button>
          ) : (
            <button className="btn btn-primary" onClick={() => void create()} disabled={!canContinue || busy}>
              {busy ? t("wizard.creating") : t("wizard.create")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
