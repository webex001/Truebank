import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import InboxOutlinedIcon from "@mui/icons-material/InboxOutlined";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "../lib/errors";

export function FullPageLoader() {
  return (
    <Box sx={{ display: "grid", placeItems: "center", minHeight: "100vh" }}>
      <CircularProgress aria-label="Loading" />
    </Box>
  );
}

/** Placeholder with the same rough shape as the content, so the page doesn't jump when it loads. */
export function LoadingBlock({
  height = 120,
  lines = 0,
}: {
  height?: number;
  lines?: number;
}) {
  return (
    <Stack spacing={1} aria-busy="true" aria-live="polite">
      <Skeleton variant="rounded" height={height} />
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} variant="text" />
      ))}
    </Stack>
  );
}

export function ErrorState({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Alert
      severity="error"
      icon={<ErrorOutlineIcon />}
      action={
        onRetry && (
          <Button color="inherit" size="small" onClick={onRetry}>
            {t("errors.retry")}
          </Button>
        )
      }
    >
      <strong>{t("errors.loadFailed")}</strong> {errorMessage(t, error)}
    </Alert>
  );
}

export function EmptyState({
  message,
  action,
}: {
  message: string;
  action?: ReactNode;
}) {
  return (
    <Stack
      alignItems="center"
      spacing={1.5}
      sx={{ py: 6, color: "text.secondary", textAlign: "center" }}
    >
      <InboxOutlinedIcon fontSize="large" aria-hidden />
      <Typography>{message}</Typography>
      {action}
    </Stack>
  );
}
