import { Box, useTheme } from "@mui/material";
import { BarChart } from "@mui/x-charts/BarChart";
import { useTranslation } from "react-i18next";
import type { Currency, Dashboard } from "../../api/types";
import { VisuallyHidden } from "../../components/VisuallyHidden";
import { localeFor, useFormat } from "../../lib/format";

interface Props {
  data: Dashboard["cashflow"];
  currency: Currency;
}

/** Bar chart for sighted users, with an equivalent data table for screen readers. */
export function CashflowChart({ data, currency }: Props) {
  const { t, i18n } = useTranslation();
  const format = useFormat();
  const theme = useTheme();
  const compact = new Intl.NumberFormat(localeFor(i18n.language), {
    style: "currency",
    currency,
    notation: "compact",
    maximumFractionDigits: 1,
  });

  return (
    <>
      <Box aria-hidden>
        <BarChart
          height={260}
          borderRadius={4}
          margin={{ left: 8, right: 8 }}
          xAxis={[
            { scaleType: "band", data: data.map((m) => format.month(m.month)) },
          ]}
          yAxis={[
            {
              valueFormatter: (v: number) => compact.format(v / 100),
              width: 56,
            },
          ]}
          series={[
            {
              data: data.map((m) => m.inMinor),
              label: t("dashboard.moneyIn"),
              // The same green as credits everywhere else, so 'money in' always looks the same.
              color: theme.palette.money.in,
              valueFormatter: (v) =>
                v === null ? "" : format.money(v, currency),
            },
            {
              data: data.map((m) => m.outMinor),
              label: t("dashboard.moneyOut"),
              color: theme.palette.primary.main,
              valueFormatter: (v) =>
                v === null ? "" : format.money(v, currency),
            },
          ]}
        />
      </Box>
      <VisuallyHidden component="table">
        <caption>
          {t("dashboard.cashflow")}, {t("dashboard.last6Months")}
        </caption>
        <thead>
          <tr>
            <th scope="col">{t("dashboard.month")}</th>
            <th scope="col">{t("dashboard.moneyIn")}</th>
            <th scope="col">{t("dashboard.moneyOut")}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((m) => (
            <tr key={m.month}>
              <th scope="row">{format.month(m.month)}</th>
              <td>{format.money(m.inMinor, currency)}</td>
              <td>{format.money(m.outMinor, currency)}</td>
            </tr>
          ))}
        </tbody>
      </VisuallyHidden>
    </>
  );
}
