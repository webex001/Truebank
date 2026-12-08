import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { cy } from "./cy";
import { en } from "./en";

export const LANGUAGES = ["en", "cy"] as const;
export type Language = (typeof LANGUAGES)[number];

declare module "i18next" {
  interface CustomTypeOptions {
    // Makes t('some.key') type-checked against the English strings.
    resources: { translation: typeof en };
  }
}

const STORAGE_KEY = "truebank.language";

function initialLanguage(): Language {
  const saved =
    typeof localStorage === "undefined"
      ? null
      : localStorage.getItem(STORAGE_KEY);
  return saved === "cy" ? "cy" : "en";
}

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, cy: { translation: cy } },
  lng: initialLanguage(),
  fallbackLng: "en",
  interpolation: { escapeValue: false }, // React already escapes output
  returnNull: false,
});

function syncDocumentLanguage(lng: string) {
  if (typeof document !== "undefined") document.documentElement.lang = lng;
}
syncDocumentLanguage(i18n.language);
i18n.on("languageChanged", (lng) => {
  syncDocumentLanguage(lng);
  localStorage.setItem(STORAGE_KEY, lng);
});

export default i18n;
