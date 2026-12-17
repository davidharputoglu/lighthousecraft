import { useState } from "react";
import { useI18n, type MessageKey } from "../i18n";
import {
  BUILTIN_THEMES,
  useTheme,
  type BuiltinTheme,
  type CustomTheme,
  type CustomColors,
  type ThemeCategory,
} from "../theme";

type Props = {
  onClose: () => void;
};

function colorsOf(palette: CustomColors): CustomColors {
  return {
    accent: palette.accent,
    accent2: palette.accent2,
    bg: palette.bg,
    panel: palette.panel,
    text: palette.text,
  };
}

export function ThemePanel({ onClose }: Props) {
  const { t } = useI18n();
  const { theme, customThemes, selectBuiltin, selectCustom, previewCustom, saveCustom, removeCustom } = useTheme();
  const [colors, setColors] = useState<CustomColors>(() => colorsOf(theme));
  const [name, setName] = useState(() => ("name" in theme ? (theme as CustomTheme).name : ""));
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  function chooseBuiltin(preset: BuiltinTheme) {
    selectBuiltin(preset.id);
    setColors(colorsOf(preset));
    setMessage(null);
  }

  function chooseCustom(item: CustomTheme) {
    selectCustom(item.id);
    setColors(colorsOf(item));
    setName(item.name);
    setMessage(null);
  }

  function updateColor(key: keyof CustomColors, value: string) {
    const next: CustomColors = { ...colors, [key]: value };
    setColors(next);
    previewCustom(next);
    setMessage(null);
  }

  function save() {
    const trimmed = name.trim();
    if (!trimmed) {
      setMessage({ ok: false, text: t("theme.nameRequired") });
      return;
    }
    saveCustom(trimmed, colors);
    setName(trimmed);
    setMessage({ ok: true, text: t("theme.saved") });
  }

  function reset() {
    const preset = BUILTIN_THEMES[0];
    chooseBuiltin(preset);
    setName("");
  }

  function deleteCustom(item: CustomTheme) {
    const wasActive = theme.id === item.id;
    removeCustom(item.id);
    if (wasActive) {
      setColors(colorsOf(BUILTIN_THEMES[0]));
      setName("");
    }
  }

  function colorField(key: keyof CustomColors, label: string) {
    return (
      <label className="color-field" key={key}>
        <span className="label">{label}</span>
        <span className="color-input-wrap">
          <input
            type="color"
            value={colors[key]}
            aria-label={label}
            onChange={(event) => updateColor(key, event.target.value)}
          />
          <span className="mono">{colors[key].toUpperCase()}</span>
        </span>
      </label>
    );
  }

  function previewSwatches(palette: CustomColors) {
    return (
      <span className="theme-preview" style={{ background: palette.bg }}>
        <span className="dot" style={{ background: palette.panel, border: "1px solid rgba(255, 255, 255, 0.16)" }} />
        <span className="dot" style={{ background: palette.accent }} />
        <span className="dot" style={{ background: palette.accent2 }} />
      </span>
    );
  }

  function builtinName(preset: BuiltinTheme): string {
    return preset.name ?? t(`theme.preset.${preset.id}` as MessageKey);
  }

  function presetSection(title: string, category: ThemeCategory) {
    const presets = BUILTIN_THEMES.filter((preset) => preset.category === category);
    if (presets.length === 0) return null;
    return (
      <section className="theme-section" key={category}>
        <h3>{title}</h3>
        <div className="theme-grid">
          {presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={theme.id === preset.id ? "theme-card active" : "theme-card"}
              onClick={() => chooseBuiltin(preset)}
            >
              {previewSwatches(preset)}
              <span className="theme-name">
                <span>{builtinName(preset)}</span>
                {theme.id === preset.id && <span className="theme-check">✓</span>}
              </span>
            </button>
          ))}
        </div>
      </section>
    );
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-wide" onClick={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <h2>{t("theme.title")}</h2>
          <button className="btn btn-ghost small" onClick={onClose}>
            {t("common.close")}
          </button>
        </div>
        <p className="muted small">{t("theme.subtitle")}</p>

        {presetSection(t("theme.presetsTitle"), "classic")}
        {presetSection(t("theme.nationalTitle"), "national")}
        {presetSection(t("theme.footballTitle"), "football")}
        {presetSection(t("theme.basketballTitle"), "basketball")}

        <section className="theme-section">
          <h3>{t("theme.customTitle")}</h3>
          <p className="muted small">{t("theme.customHint")}</p>
          <div className="theme-editor">
            {colorField("accent", t("theme.accent"))}
            {colorField("accent2", t("theme.accent2"))}
            {colorField("bg", t("theme.background"))}
            {colorField("panel", t("theme.panel"))}
            {colorField("text", t("theme.text"))}
          </div>
          <div className="theme-form-row">
            <label className="field">
              <span className="label">{t("theme.name")}</span>
              <input
                type="text"
                value={name}
                maxLength={40}
                placeholder={t("theme.namePlaceholder")}
                onChange={(event) => {
                  setName(event.target.value);
                  setMessage(null);
                }}
              />
            </label>
            <button className="btn btn-primary" type="button" onClick={save}>
              {t("theme.save")}
            </button>
            <button className="btn btn-ghost" type="button" onClick={reset}>
              {t("theme.reset")}
            </button>
          </div>
          {message && <p className={message.ok ? "ok-text small" : "warn-text small"}>{message.text}</p>}
        </section>

        <section className="theme-section">
          <h3>{t("theme.savedTitle")}</h3>
          {customThemes.length === 0 ? (
            <p className="muted small">{t("theme.empty")}</p>
          ) : (
            <div className="theme-grid">
              {customThemes.map((item) => (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  className={theme.id === item.id ? "theme-card active" : "theme-card"}
                  onClick={() => chooseCustom(item)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      chooseCustom(item);
                    }
                  }}
                >
                  {previewSwatches(item)}
                  <span className="theme-name">
                    <span>{item.name}</span>
                    <button
                      type="button"
                      className="theme-delete"
                      title={t("theme.delete")}
                      aria-label={`${t("theme.delete")} ${item.name}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        deleteCustom(item);
                      }}
                    >
                      ✕
                    </button>
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
