import { Box, Stack, Typography } from "@mui/material";
import { useEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { focusHeadingIfRequested } from "../lib/routeFocus";

interface Props {
  title: string;
  /** Overrides the browser tab title when the visible heading is personalised. */
  documentTitle?: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}

/**
 * Every page has exactly one <h1>. It's focusable (tabIndex -1) so the layout can
 * move focus to it after navigation, which tells screen reader users the page changed.
 */
export function PageHeader({ title, documentTitle, subtitle, actions }: Props) {
  const { t } = useTranslation();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => focusHeadingIfRequested(heading.current), []);
  useEffect(() => {
    document.title = `${documentTitle ?? title} · ${t("app.name")}`;
  }, [title, documentTitle, t]);

  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      spacing={2}
      sx={{
        mb: 3,
        alignItems: { xs: "flex-start", sm: "flex-end" },
        justifyContent: "space-between",
      }}
    >
      <Box>
        <Typography
          ref={heading}
          variant="h1"
          tabIndex={-1}
          data-page-heading
          sx={{ outline: "none" }}
        >
          {title}
        </Typography>
        {subtitle && (
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {actions}
    </Stack>
  );
}
