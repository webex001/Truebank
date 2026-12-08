import { Typography, type TypographyProps } from "@mui/material";
import type { Currency } from "../api/types";
import { useFormat } from "../lib/format";

interface Props extends Omit<TypographyProps, "children"> {
  minor: number;
  currency: Currency;
  /** Show a + on credits and colour them, as on a statement. */
  signed?: boolean;
}

/** Renders an amount of money consistently everywhere (tabular digits, locale formatting, credit colour). */
export function Money({ minor, currency, signed = false, sx, ...rest }: Props) {
  const format = useFormat();
  const isCredit = signed && minor > 0;
  return (
    <Typography
      variant="amount"
      sx={[
        { color: isCredit ? "money.in" : "inherit", whiteSpace: "nowrap" },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
      {...rest}
    >
      {format.money(minor, currency, signed ? "exceptZero" : "auto")}
    </Typography>
  );
}
