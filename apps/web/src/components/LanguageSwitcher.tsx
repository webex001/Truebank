import { ToggleButton, ToggleButtonGroup } from "@mui/material";
import { useTranslation } from "react-i18next";
import type { Language } from "../i18n";
import { VisuallyHidden } from "./VisuallyHidden";

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const current: Language = i18n.language.startsWith("cy") ? "cy" : "en";
  return (
    <ToggleButtonGroup
      size="small"
      exclusive
      value={current}
      onChange={(_, lng: Language | null) =>
        lng && void i18n.changeLanguage(lng)
      }
      aria-label={t("nav.language")}
    >
      {/* Short code on screen, full language name for screen readers. */}
      <ToggleButton value="en" lang="en" sx={{ px: 1.25, py: 0.5 }}>
        <span aria-hidden>EN</span>
        <VisuallyHidden component="span">{t("nav.english")}</VisuallyHidden>
      </ToggleButton>
      <ToggleButton value="cy" lang="cy" sx={{ px: 1.25, py: 0.5 }}>
        <span aria-hidden>CY</span>
        <VisuallyHidden component="span">{t("nav.welsh")}</VisuallyHidden>
      </ToggleButton>
    </ToggleButtonGroup>
  );
}
