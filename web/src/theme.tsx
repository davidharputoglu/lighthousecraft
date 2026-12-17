import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type ClassicThemeId =
  | "turquoise"
  | "aquamarine"
  | "dark"
  | "black"
  | "emerald"
  | "ocean"
  | "sunset"
  | "violet";

export type TeamThemeId = `team-${string}`;
export type BuiltinThemeId = ClassicThemeId | TeamThemeId;
export type ThemeCategory = "classic" | "national" | "football" | "basketball";

export type ThemePalette = {
  id: string;
  accent: string;
  accent2: string;
  bg: string;
  panel: string;
  text: string;
};

export type BuiltinTheme = ThemePalette & {
  id: BuiltinThemeId;
  category: ThemeCategory;
  /** Proper name for team themes (same in every language). Classic themes use translation keys. */
  name?: string;
};
export type CustomTheme = ThemePalette & { name: string };

export const BUILTIN_THEMES: BuiltinTheme[] = [
  // Classic themes
  { id: "turquoise", category: "classic", accent: "#2dd4bf", accent2: "#38bdf8", bg: "#070c12", panel: "#111a25", text: "#e8eff6" },
  { id: "aquamarine", category: "classic", accent: "#7fffd4", accent2: "#2dd4bf", bg: "#041411", panel: "#0a211d", text: "#eafff8" },
  { id: "dark", category: "classic", accent: "#60a5fa", accent2: "#818cf8", bg: "#10141b", panel: "#1a202b", text: "#e6eaf0" },
  { id: "black", category: "classic", accent: "#a78bfa", accent2: "#f0abfc", bg: "#000000", panel: "#0b0b0e", text: "#f5f5f7" },
  { id: "emerald", category: "classic", accent: "#34d399", accent2: "#a3e635", bg: "#06140f", panel: "#0c221a", text: "#e9f9f1" },
  { id: "ocean", category: "classic", accent: "#38bdf8", accent2: "#6366f1", bg: "#060d1b", panel: "#0e1a30", text: "#e7f1ff" },
  { id: "sunset", category: "classic", accent: "#fb923c", accent2: "#f472b6", bg: "#150b10", panel: "#25151c", text: "#fdeee6" },
  { id: "violet", category: "classic", accent: "#c084fc", accent2: "#f472b6", bg: "#100a18", panel: "#1d1229", text: "#f2eaff" },

  // National team
  { id: "team-turkiye", category: "national", name: "Türkiye", accent: "#e30a17", accent2: "#ffffff", bg: "#140406", panel: "#240a0d", text: "#fdf2f2" },

  // Football — Süper Lig
  { id: "team-galatasaray", category: "football", name: "Galatasaray", accent: "#e11d48", accent2: "#fdb912", bg: "#13060a", panel: "#230d13", text: "#f8f1f2" },
  { id: "team-fenerbahce", category: "football", name: "Fenerbahçe", accent: "#facc15", accent2: "#60a5fa", bg: "#071021", panel: "#0f1d3a", text: "#f1f6fd" },
  { id: "team-besiktas", category: "football", name: "Beşiktaş", accent: "#e5e7eb", accent2: "#9ca3af", bg: "#08080a", panel: "#141417", text: "#f5f5f5" },
  { id: "team-trabzonspor", category: "football", name: "Trabzonspor", accent: "#c42b57", accent2: "#75b7e5", bg: "#13060b", panel: "#230c15", text: "#f9eef2" },
  { id: "team-samsunspor", category: "football", name: "Samsunspor", accent: "#e11d2e", accent2: "#f1f5f9", bg: "#140406", panel: "#250a0e", text: "#fdf2f3" },
  { id: "team-basaksehir", category: "football", name: "İstanbul Başakşehir", accent: "#ff6a00", accent2: "#3b82f6", bg: "#080d18", panel: "#111a2c", text: "#eff5fd" },
  { id: "team-goztepe", category: "football", name: "Göztepe", accent: "#facc15", accent2: "#e11d48", bg: "#130b04", panel: "#23150a", text: "#fbf4ee" },
  { id: "team-rizespor", category: "football", name: "Çaykur Rizespor", accent: "#4f7cff", accent2: "#73c944", bg: "#070d14", panel: "#0f1a26", text: "#eef6fb" },
  { id: "team-konyaspor", category: "football", name: "Konyaspor", accent: "#16a34a", accent2: "#ffffff", bg: "#05110a", panel: "#0c2114", text: "#effaf2" },
  { id: "team-kocaelispor", category: "football", name: "Kocaelispor", accent: "#22c55e", accent2: "#cbd5e1", bg: "#050d09", panel: "#0b1a11", text: "#effaf3" },
  { id: "team-kayserispor", category: "football", name: "Kayserispor", accent: "#fbbf24", accent2: "#ef4444", bg: "#150c04", panel: "#26160a", text: "#fdf5e9" },
  { id: "team-antalyaspor", category: "football", name: "Antalyaspor", accent: "#ef233c", accent2: "#ffffff", bg: "#140507", panel: "#250b0f", text: "#fdf2f3" },
  { id: "team-alanyaspor", category: "football", name: "Alanyaspor", accent: "#f97316", accent2: "#22c55e", bg: "#120c05", panel: "#21160b", text: "#fdf6ee" },
  { id: "team-gaziantep", category: "football", name: "Gaziantep FK", accent: "#e73037", accent2: "#cbd5e1", bg: "#100607", panel: "#1e0c0e", text: "#faf0f1" },
  { id: "team-kasimpasa", category: "football", name: "Kasımpaşa", accent: "#3b82f6", accent2: "#ffffff", bg: "#070b14", panel: "#0e1626", text: "#eff4fc" },
  { id: "team-genclerbirligi", category: "football", name: "Gençlerbirliği", accent: "#e00712", accent2: "#d6b48a", bg: "#0c0a09", panel: "#171311", text: "#f7f2ed" },
  { id: "team-karagumruk", category: "football", name: "Fatih Karagümrük", accent: "#ee2e24", accent2: "#cbd5e1", bg: "#100607", panel: "#1e0c0e", text: "#faf0f1" },
  { id: "team-eyupspor", category: "football", name: "Eyüpspor", accent: "#8b5cf6", accent2: "#ffd800", bg: "#0d0814", panel: "#1a1026", text: "#f5f0fc" },
  { id: "team-bursaspor", category: "football", name: "Bursaspor", accent: "#12a150", accent2: "#ffffff", bg: "#05120a", panel: "#0b2114", text: "#effaf3" },
  { id: "team-sivasspor", category: "football", name: "Sivasspor", accent: "#e11d48", accent2: "#ffffff", bg: "#120609", panel: "#210c12", text: "#fbf0f3" },

  // Basketball — Basketbol Süper Ligi (clubs already listed above keep the same theme)
  { id: "team-anadolu-efes", category: "basketball", name: "Anadolu Efes", accent: "#00a9e0", accent2: "#e12319", bg: "#050a12", panel: "#0b1524", text: "#eef5fc" },
  { id: "team-bahcesehir", category: "basketball", name: "Bahçeşehir Koleji", accent: "#e11d48", accent2: "#4f74e0", bg: "#0b0814", panel: "#161026", text: "#f4effa" },
  { id: "team-turk-telekom", category: "basketball", name: "Türk Telekom", accent: "#0ea5e9", accent2: "#ffffff", bg: "#06101a", panel: "#0c1e30", text: "#eef7fd" },
  { id: "team-tofas", category: "basketball", name: "Tofaş", accent: "#2563eb", accent2: "#22c55e", bg: "#060d14", panel: "#0d1a26", text: "#eff6fc" },
  { id: "team-karsiyaka", category: "basketball", name: "Pınar Karşıyaka", accent: "#0f9d6a", accent2: "#ed171f", bg: "#0a0f0c", panel: "#12201a", text: "#f0f9f4" },
  { id: "team-petkimspor", category: "basketball", name: "Aliağa Petkimspor", accent: "#ed0033", accent2: "#ffffff", bg: "#140507", panel: "#240b10", text: "#fdf2f3" },
  { id: "team-manisa-basket", category: "basketball", name: "Manisa Basket", accent: "#e11d48", accent2: "#cbd5e1", bg: "#0f090a", panel: "#1c1113", text: "#f9f1f2" },
  { id: "team-denizli-basket", category: "basketball", name: "Denizli Basket", accent: "#16a34a", accent2: "#94a3b8", bg: "#06100b", panel: "#0c1c13", text: "#effaf3" },
  { id: "team-mersin-spor", category: "basketball", name: "Mersin Spor", accent: "#facc15", accent2: "#94a3b8", bg: "#100d05", panel: "#1d180a", text: "#fbf7ea" },
  { id: "team-buyukcekmece", category: "basketball", name: "ONVO Büyükçekmece", accent: "#2563eb", accent2: "#ffffff", bg: "#070c16", panel: "#0f1728", text: "#eff4fc" },
  { id: "team-erokspor", category: "basketball", name: "Esenler Erokspor", accent: "#f4ec00", accent2: "#16a34a", bg: "#0b0e05", panel: "#151a0b", text: "#f8f9ec" },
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

function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Text color that stays readable on the accent gradient (buttons). */
function contrastText(accent: string, accent2: string): string {
  const dark = "#05222b";
  const light = "#f8fcff";
  const score = (foreground: string) => Math.min(contrastRatio(foreground, accent), contrastRatio(foreground, accent2));
  return score(dark) >= score(light) ? dark : light;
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
  set("--on-accent", contrastText(theme.accent, theme.accent2));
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
