import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { fr, type MessageKey } from "./locales/fr";
import { en } from "./locales/en";
import { it } from "./locales/it";
import { pt } from "./locales/pt";
import { es } from "./locales/es";
import { tr } from "./locales/tr";
import { ar } from "./locales/ar";

export type Lang = "fr" | "en" | "it" | "pt" | "es" | "tr" | "ar";
export type { MessageKey };

export const LANGUAGES: { code: Lang; label: string }[] = [
  { code: "fr", label: "Français" },
  { code: "en", label: "English" },
  { code: "it", label: "Italiano" },
  { code: "pt", label: "Português" },
  { code: "es", label: "Español" },
  { code: "tr", label: "Türkçe" },
  { code: "ar", label: "العربية" },
];

const DICTS: Record<Lang, Record<MessageKey, string>> = { fr, en, it, pt, es, tr, ar };

export type Vars = Record<string, string | number>;
export type TFunction = (key: MessageKey, vars?: Vars) => string;

let activeLang: Lang = "fr";

export function translate(lang: Lang, key: MessageKey, vars?: Vars): string {
  let text = DICTS[lang]?.[key] ?? fr[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}

/** Translation using the language currently selected in the interface. */
export const t: TFunction = (key, vars) => translate(activeLang, key, vars);

export function formatGb(mb: number, lang: Lang, gbLabel: string): string {
  const locale = lang === "ar" ? "ar-u-nu-latn" : lang;
  const value = mb % 1024 === 0 ? String(mb / 1024) : (mb / 1024).toLocaleString(locale, { maximumFractionDigits: 1 });
  return `${value} ${gbLabel}`;
}

function detectLang(initialLang?: Lang): Lang {
  try {
    const saved = window.localStorage.getItem("lighthousecraft.lang");
    if (saved && saved in DICTS) return saved as Lang;
  } catch {
    /* storage unavailable */
  }
  if (initialLang && initialLang in DICTS) return initialLang;
  const nav = (navigator.language || "fr").toLowerCase().split("-")[0];
  if (nav in DICTS) return nav as Lang;
  return "fr";
}

const I18nContext = createContext<{ lang: Lang; setLang: (lang: Lang) => void; t: TFunction }>({
  lang: "fr",
  setLang: () => undefined,
  t: (key, vars) => translate("fr", key, vars),
});

export function I18nProvider({ children, initialLang }: { children: ReactNode; initialLang?: Lang }) {
  const [lang, setLang] = useState<Lang>(() => detectLang(initialLang));
  activeLang = lang;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    try {
      window.localStorage.setItem("lighthousecraft.lang", lang);
    } catch {
      /* storage unavailable */
    }
  }, [lang]);

  const value = useMemo(
    () => ({ lang, setLang, t: (key: MessageKey, vars?: Vars) => translate(lang, key, vars) }),
    [lang],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
