import { Button, Stack, Typography } from "@mui/material";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router";

export function NotFoundPage() {
  const { t } = useTranslation();
  useEffect(() => {
    document.title = `${t("errors.notFoundTitle")} · ${t("app.name")}`;
  }, [t]);
  return (
    <Stack
      component="main"
      spacing={2}
      sx={{
        minHeight: "100vh",
        alignItems: "center",
        justifyContent: "center",
        p: 3,
        textAlign: "center",
      }}
    >
      <Typography variant="h1">{t("errors.notFoundTitle")}</Typography>
      <Typography color="text.secondary">{t("errors.notFoundBody")}</Typography>
      <Button variant="contained" component={RouterLink} to="/">
        {t("errors.goHome")}
      </Button>
    </Stack>
  );
}
