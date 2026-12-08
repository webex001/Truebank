import { Box } from "@mui/material";
import { useTranslation } from "react-i18next";
import type { TransactionStatus } from "../api/types";

/**
 * Background and text colour per status. Soft tints with dark text, so every
 * pair passes WCAG AA contrast (at least 4.5:1), and the status is always
 * spelled out in words, never shown by colour alone.
 */
const TONES: Record<TransactionStatus, { bg: string; fg: string }> = {
  COMPLETED: { bg: "#E3F2E9", fg: "#0A5A32" },
  PENDING: { bg: "#FDEFD6", fg: "#6E4300" },
  REVERSED: { bg: "#E9EDF1", fg: "#38444F" },
};

/** A coloured badge showing a transaction's status. Every transaction gets one. */
export function TransactionStatusChip({
  status,
}: {
  status: TransactionStatus;
}) {
  const { t } = useTranslation();
  const { bg, fg } = TONES[status];
  return (
    <Box
      component="span"
      sx={{
        display: "inline-block",
        px: 1,
        py: 0.25,
        borderRadius: "6px",
        bgcolor: bg,
        color: fg,
        fontSize: "0.75rem",
        fontWeight: 600,
        lineHeight: 1.5,
        whiteSpace: "nowrap",
      }}
    >
      {t(`transactions.status.${status}`)}
    </Box>
  );
}

/** Reversed payments never left the account, so their amount is struck through, as on a statement. */
export const reversedAmountSx = {
  textDecoration: "line-through",
  color: "text.secondary",
} as const;
