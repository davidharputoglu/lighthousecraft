import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { I18nProvider, type Lang } from "./i18n";
import "./styles.css";

const LANGS = ["fr", "en", "it", "pt", "es", "tr", "ar"];

/** The installer or the app settings can set the default language. */
async function boot() {
  let initialLang: Lang | undefined;
  try {
    const res = await fetch("/api/config");
    if (res.ok) {
      const data = (await res.json()) as { config?: { language?: string } };
      const lang = data.config?.language;
      if (typeof lang === "string" && LANGS.includes(lang)) initialLang = lang as Lang;
    }
  } catch {
    /* keep automatic detection */
  }
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <I18nProvider initialLang={initialLang}>
        <App />
      </I18nProvider>
    </StrictMode>,
  );
}

void boot();
