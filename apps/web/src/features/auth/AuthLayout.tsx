import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import { Box, Paper, Stack, Typography } from "@mui/material";
import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { LanguageSwitcher } from "../../components/LanguageSwitcher";
import { Logo } from "../../components/Logo";

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  useEffect(() => {
    document.title = `${title} · ${t("app.name")}`;
  }, [title, t]);

  const features = [
    t("auth.featureAccounts"),
    t("auth.featureLive"),
    t("auth.featureTransfers"),
    t("auth.featureLoans"),
  ];

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "grid",
        gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
      }}
    >
      <Box
        component="aside"
        sx={{
          display: { xs: "none", md: "flex" },
          flexDirection: "column",
          justifyContent: "space-between",
          p: 6,
          color: "#fff",
          background:
            "linear-gradient(150deg, #0B3D5C 0%, #0E5A6E 60%, #0E7C66 100%)",
        }}
      >
        <Logo inverted />
        <Box>
          <Typography
            component="p"
            sx={{
              fontSize: "2.25rem",
              fontWeight: 700,
              letterSpacing: "-0.03em",
              mb: 4,
            }}
          >
            {t("app.tagline")}
          </Typography>
          <Stack
            component="ul"
            spacing={2}
            sx={{ listStyle: "none", p: 0, m: 0 }}
          >
            {features.map((f) => (
              <Stack
                component="li"
                key={f}
                direction="row"
                spacing={1.5}
                sx={{ alignItems: "center" }}
              >
                <CheckCircleOutlineIcon sx={{ color: "#7FE0C4" }} aria-hidden />
                <Typography>{f}</Typography>
              </Stack>
            ))}
          </Stack>
        </Box>
        <Typography variant="body2" sx={{ opacity: 0.85 }}>
          {t("app.disclaimer")}
        </Typography>
      </Box>

      <Box
        component="main"
        sx={{ display: "flex", flexDirection: "column", p: { xs: 2, sm: 4 } }}
      >
        <Stack
          direction="row"
          sx={{ justifyContent: "space-between", alignItems: "center" }}
        >
          <Box sx={{ display: { md: "none" } }}>
            <Logo />
          </Box>
          <Box sx={{ ml: "auto" }}>
            <LanguageSwitcher />
          </Box>
        </Stack>
        <Box sx={{ flexGrow: 1, display: "grid", placeItems: "center", py: 4 }}>
          <Paper
            variant="outlined"
            sx={{ width: "100%", maxWidth: 440, p: { xs: 3, sm: 4 } }}
          >
            <Typography variant="h1" sx={{ mb: 1 }}>
              {title}
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 3 }}>
              {subtitle}
            </Typography>
            {children}
          </Paper>
        </Box>
      </Box>
    </Box>
  );
}
