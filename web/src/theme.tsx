import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type BuiltinThemeId =
  | "turquoise"
  | "aquamarine"
  | "dark"
  | "black"
  | "emerald"
  | "ocean"
  | "sunset"
  | "violet";

export type ThemePalette = {
  id: string;
  accent: string;
  accent2: string;
  bg: string;
  panel: string;
  text: string;
};

export type BuiltinTheme = ThemePalette & { id: BuiltinThemeId };
export type CustomTheme = ThemePalette & { name: string };

export const BUILTIN_THEMES: BuiltinTheme[] = [
  { id: "turquoise", accent: "#2dd4bf", accent2: "#38bdf8", bg: "#070c12", panel: "#111a25", text: "#e8eff6" },
  { id: "aquamarine", accent: "#7fffd4", accent2: "#2dd4bf", bg: "#041411", panel: "#0a211d", text: "#eafff8" },
  { id: "dark", accent: "#60a5fa", accent2: "#818cf8", bg: "#10141b", panel: "#1a202b", text: "#e6eaf0" },
  { id: "black", accent: "#a78bfa", accent2: "#f0abfc", bg: "#000000", panel: "#0b0b0e", text: "#f5f5f7" },
  { id: "emerald", accent: "#34d399", accent2: "#a3e635", bg: "#06140f", panel: "#0c221a", text: "#e9f9f1" },
  { id: "ocean", accent: "#38bdf8", accent2: "#6366f1", bg: "#060d1b", panel: "#0e1a30", text: "#e7f1ff" },
  { id: "sunset", accent: "#fb923c", accent2: "#f472b6", bg: "#150b10", panel: "#25151c", text: "#fdeee6" },
  { id: "violet", accent: "#c084fc", accent2: "#f472b6", bg: "#100a18", panel: "#1d1229", text: "#f2eaff" },
];

export const DEFAULT_THEME_ID: BuiltinThemeId = "turquoise";

const STORAGE_CURRENT = "lighthousecraft.theme.current";
const STORAGE_CUSTOM = "lighthousecraft.theme.custom";

type RGB = [number, number, number];

function parseHex(hex: string): RGB | null {
  let value = hex.trim();
  if (!value.startsWith("#")) return null;
  value = value.slice(1);
  if (value.length === 3) {
    value = value
      .split("")
      .map((c) => c + c)
      .join("");
  }
  if (!/^[0-9a-fA-F]{6}$/.test(value)) return null;
  return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
}

function toHex([r, g, b]: RGB): string {
  const part = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

/** Mix two hex colors. `amount` is the share of `b` (0 = a, 1 = b). */
function mix(a: string, b: string, amount: number): string {
  const ca = parseHex(a) ?? [0, 0, 0];
  const cb = parseHex(b) ?? [0, 0, 0];
  return toHex([
    ca[0] + (cb[0] - ca[0]) * amount,
    ca[1] + (cb[1] - ca[1]) * amount,
    ca[2] + (cb[2] - ca[2]) * amount,
  ]);
}

function rgba(hex: string, alpha: number): string {
  const c = parseHex(hex) ?? [0, 0, 0];
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha})`;
}

function rgbTriplet(hex: string): string {
  const c = parseHex(hex) ?? [0, 0, 0];
  return `${c[0]} ${c[1]} ${c[2]}`;
}

function luminance(hex: string): number {
  const c = parseHex(hex) ?? [0, 0, 0];
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(c[0]) + 0.7152 * channel(c[1]) + 0.0722 * channel(c[2]);
}

/** Text color that stays readable on the accent color (buttons). */
function contrastText(bgHex: string): string {
  return luminance(bgHex) > 0.42 ? "#05222b" : "#f8fcff";
}

export function applyTheme(theme: ThemePalette): void {
  const root = document.documentElement;
  const borderBase = mix(theme.text, theme.bg, 0.42);
  const set = (name: string, value: string) => root.style.setProperty(name, value);

  set("--bg", theme.bg);
  set("--bg-rgb", rgbTriplet(theme.bg));
  set("--bg-deep", mix(theme.bg, "#000000", 0.4));
  set("--bg-soft", mix(theme.bg, "#ffffff", 0.04));
  set("--panel", theme.panel);
  set("--panel-rgb", rgbTriplet(theme.panel));
  set("--panel-2", mix(theme.panel, "#ffffff", 0.055));
  set("--panel-3", mix(theme.panel, "#ffffff", 0.11));
  set("--text", theme.text);
  set("--text-soft", mix(theme.text, theme.bg, 0.18));
  set("--muted", mix(theme.text, theme.bg, 0.44));
  set("--border-rgb", rgbTriplet(borderBase));
  set("--border", rgba(borderBase, 0.16));
  set("--border-strong", rgba(borderBase, 0.32));
  set("--accent", theme.accent);
  set("--accent-rgb", rgbTriplet(theme.accent));
  set("--accent-2", theme.accent2);
  set("--accent2-rgb", rgbTriplet(theme.accent2));
  set("--accent-bright", mix(theme.accent, "#ffffff", 0.5));
  set("--accent-soft", rgba(theme.accent, 0.13));
  set("--accent-line", rgba(theme.accent, 0.4));
  set("--accent-dark", mix(theme.accent, "#000000", 0.38));
  set("--on-accent", contrastText(theme.accent));
  set("--ring", rgba(theme.accent2, 0.2));
  root.dataset.theme = theme.id;
}

function isColor(value: unknown): value is string {
  return typeof value === "string" && parseHex(value) !== null;
}

function isPalette(value: unknown): value is ThemePalette {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    isColor(item.accent) &&
    isColor(item.accent2) &&
    isColor(item.bg) &&
    isColor(item.panel) &&
    isColor(item.text)
  );
}

function isCustomTheme(value: unknown): value is CustomTheme {
  return isPalette(value) && typeof (value as Record<string, unknown>).name === "string";
}

function readStorage(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function loadInitial(): { current: ThemePalette; custom: CustomTheme[] } {
  const storedCustom = readStorage(STORAGE_CUSTOM);
  const custom = Array.isArray(storedCustom) ? storedCustom.filter(isCustomTheme) : [];
  const storedCurrent = readStorage(STORAGE_CURRENT);
  let current: ThemePalette | null = null;
  if (isPalette(storedCurrent)) {
    const id = storedCurrent.id;
    if (id.startsWith("custom-temp")) {
      current = storedCurrent;
    } else if (id.startsWith("custom-")) {
      const found = custom.find((item) => item.id === id);
      current = found ? { ...found } : null;
    } else {
      const found = BUILTIN_THEMES.find((item) => item.id === id);
      current = found ? { ...found } : null;
    }
  }
  if (!current) {
    current = { ...BUILTIN_THEMES[0] };
  }
  return { current, custom };
}

export type CustomColors = Omit<ThemePalette, "id">;

type ThemeContextValue = {
  theme: ThemePalette;
  customThemes: CustomTheme[];
  selectBuiltin: (id: BuiltinThemeId) => void;
  selectCustom: (id: string) => void;
  previewCustom: (colors: CustomColors) => void;
  saveCustom: (name: string, colors: CustomColors) => CustomTheme;
  removeCustom: (id: string) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: { ...BUILTIN_THEMES[0] },
  customThemes: [],
  selectBuiltin: () => undefined,
  selectCustom: () => undefined,
  previewCustom: () => undefined,
  saveCustom: () => ({ ...BUILTIN_THEMES[0], name: "" }),
  removeCustom: () => undefined,
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const initial = useMemo(loadInitial, []);
  const [theme, setTheme] = useState<ThemePalette>(initial.current);
  const [customThemes, setCustomThemes] = useState<CustomTheme[]>(initial.custom);

  useEffect(() => {
    applyTheme(theme);
    try {
      window.localStorage.setItem(STORAGE_CURRENT, JSON.stringify(theme));
    } catch {
      /* storage unavailable */
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_CUSTOM, JSON.stringify(customThemes));
    } catch {
      /* storage unavailable */
    }
  }, [customThemes]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      customThemes,
      selectBuiltin: (id) => {
        const found = BUILTIN_THEMES.find((item) => item.id === id);
        if (found) setTheme({ ...found });
      },
      selectCustom: (id) => {
        const found = customThemes.find((item) => item.id === id);
        if (found) setTheme({ ...found });
      },
      previewCustom: (colors) => {
        setTheme({ id: "custom-temp", ...colors });
      },
      saveCustom: (name, colors) => {
        const existing = customThemes.find((item) => item.name.toLowerCase() === name.toLowerCase());
        const saved: CustomTheme = { id: existing?.id ?? `custom-${Date.now().toString(36)}`, name, ...colors };
        setCustomThemes((previous) =>
          existing ? previous.map((item) => (item.id === existing.id ? saved : item)) : [...previous, saved],
        );
        setTheme(saved);
        return saved;
      },
      removeCustom: (id) => {
        setCustomThemes((previous) => previous.filter((item) => item.id !== id));
        setTheme((current) => (current.id === id ? { ...BUILTIN_THEMES[0] } : current));
      },
    }),
    [theme, customThemes],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
