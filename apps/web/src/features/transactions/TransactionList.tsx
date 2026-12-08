import {
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Stack,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import type { Transaction } from "../../api/types";
import { CategoryAvatar } from "../../components/categoryMeta";
import { Money } from "../../components/Money";
import {
  reversedAmountSx,
  TransactionStatusChip,
} from "../../components/TransactionStatusChip";
import { useFormat } from "../../lib/format";

/** Compact list used on the dashboard. The full history uses a table instead. */
export function TransactionList({ items }: { items: Transaction[] }) {
  const { t } = useTranslation();
  const format = useFormat();
  return (
    <List disablePadding>
      {items.map((tx, i) => (
        <ListItem
          key={tx.id}
          divider={i < items.length - 1}
          disableGutters
          secondaryAction={
            <Stack spacing={0.5} sx={{ alignItems: "flex-end" }}>
              <Money
                minor={tx.amountMinor}
                currency={tx.currency}
                signed
                sx={tx.status === "REVERSED" ? reversedAmountSx : undefined}
              />
              <TransactionStatusChip status={tx.status} />
            </Stack>
          }
          sx={{ pr: 16 }}
        >
          <ListItemAvatar sx={{ minWidth: 52 }}>
            <CategoryAvatar category={tx.category} />
          </ListItemAvatar>
          <ListItemText
            primary={tx.counterparty ?? tx.description}
            secondary={`${format.date(tx.createdAt)} · ${t(`categories.${tx.category}`)}`}
            slotProps={{ primary: { fontWeight: 500, noWrap: true } }}
          />
        </ListItem>
      ))}
    </List>
  );
}
