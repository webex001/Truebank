import { Button, Container, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";

// Temporary: replaced in Chapter 12.
export function App() {
  const { t, i18n } = useTranslation();
  return (
    <Container sx={{ py: 4 }}>
      <Typography variant="h1">{t("app.name")}</Typography>
      <Typography sx={{ mb: 2 }}>{t("app.tagline")}</Typography>
      <Button
        variant="contained"
        onClick={() =>
          void i18n.changeLanguage(i18n.language === "cy" ? "en" : "cy")
        }
      >
        {t("nav.language")}
      </Button>
    </Container>
  );
}
