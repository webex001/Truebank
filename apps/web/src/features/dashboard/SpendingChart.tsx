import { Box, LinearProgress, Stack, Typography } from "@mui/material";
import { PieChart } from "@mui/x-charts/PieChart";
import { useTranslation } from "react-i18next";
import type { Currency, Dashboard } from "../../api/types";
import { CATEGORY_META } from "../../components/categoryMeta";
import { EmptyState } from "../../components/StatusViews";
import { useFormat } from "../../lib/format";

interface Props {
  data: Dashboard["spendingByCategory"];
  currency: Currency;
}

/**
 * Donut chart plus a text legend. The legend contains every value shown in the
 * chart, so the SVG is hidden from screen readers rather than read out as shapes.
 */
export function SpendingChart({ data, currency }: Props) {
  const { t } = useTranslation();
  const format = useFormat();
  const total = data.reduce((s, d) => s + d.amountMinor, 0);

  if (data.length === 0)
    return <EmptyState message={t("dashboard.noSpending")} />;

  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      spacing={3}
      sx={{ alignItems: "center" }}
    >
      <Box
        aria-hidden
        sx={{ position: "relative", width: 200, height: 200, flexShrink: 0 }}
      >
        <PieChart
          width={200}
          height={200}
          hideLegend
          margin={{ top: 0, bottom: 0, left: 0, right: 0 }}
          series={[
            {
              data: data.map((d) => ({
                id: d.category,
                value: d.amountMinor,
                label: t(`categories.${d.category}`),
                color: CATEGORY_META[d.category].color,
              })),
              innerRadius: 62,
              outerRadius: 96,
              paddingAngle: 1.5,
              cornerRadius: 4,
              valueFormatter: (item) => format.money(item.value, currency),
            },
          ]}
        />
        <Box
          sx={{
            position: "absolute",
            inset: 0,
            display: "grid",
            placeItems: "center",
            pointerEvents: "none",
          }}
        >
          <Typography variant="amount" sx={{ fontSize: "1.1rem" }}>
            {format.money(total, currency)}
          </Typography>
        </Box>
      </Box>

      <Stack
        component="ul"
        spacing={1.25}
        sx={{ listStyle: "none", p: 0, m: 0, width: "100%" }}
      >
        {data.map((d) => {
          const pct =
            total === 0 ? 0 : Math.round((d.amountMinor / total) * 100);
          return (
            <Box component="li" key={d.category}>
              <Stack
                direction="row"
                sx={{ justifyContent: "space-between", mb: 0.5 }}
              >
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{ alignItems: "center" }}
                >
                  <Box
                    sx={{
                      width: 10,
                      height: 10,
                      borderRadius: "50%",
                      bgcolor: CATEGORY_META[d.category].color,
                    }}
                  />
                  <Typography variant="body2">
                    {t(`categories.${d.category}`)}
                  </Typography>
                </Stack>
                <Typography variant="body2">
                  <Typography variant="amount" component="span">
                    {format.money(d.amountMinor, currency)}
                  </Typography>{" "}
                  <Box component="span" sx={{ color: "text.secondary" }}>
                    ({pct}%)
                  </Box>
                </Typography>
              </Stack>
              <LinearProgress
                variant="determinate"
                value={pct}
                aria-hidden
                sx={{
                  height: 4,
                  "& .MuiLinearProgress-bar": {
                    bgcolor: CATEGORY_META[d.category].color,
                  },
                }}
              />
            </Box>
          );
        })}
      </Stack>
    </Stack>
  );
}
