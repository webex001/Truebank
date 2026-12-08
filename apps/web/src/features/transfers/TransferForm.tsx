import { zodResolver } from "@hookform/resolvers/zod";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { useRecipientLookup, useSendTransfer } from "../../api/hooks";
import type { Account, Recipient, Transfer } from "../../api/types";
import { errorMessage } from "../../lib/errors";
import { parseAmountToMinor, useFormat } from "../../lib/format";

export const MAX_TRANSFER_MINOR = 25_000_00;
const CURRENCY_SYMBOL = { GBP: "£", EUR: "€" } as const;

interface Props {
  accounts: Account[];
  onSuccess: (transfer: Transfer) => void;
}

export function TransferForm({ accounts, onSuccess }: Props) {
  const { t } = useTranslation();
  const format = useFormat();
  const lookup = useRecipientLookup();
  const send = useSendTransfer();

  // Confirmation of Payee result, tied to the exact email that was checked.
  const [payee, setPayee] = useState<{
    email: string;
    recipient: Recipient;
  } | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  // One key per confirmed payment: retries of the same payment reuse it, so the
  // server can never send it twice.
  const idempotencyKey = useRef<string | null>(null);

  const schema = z
    .object({
      fromAccountId: z.string().min(1, t("validation.required")),
      recipientEmail: z
        .string()
        .trim()
        .toLowerCase()
        .min(1, t("validation.required"))
        .email(t("validation.email")),
      amount: z
        .string()
        .trim()
        .min(1, t("validation.amountRequired"))
        .refine(
          (v) => parseAmountToMinor(v) !== null,
          t("validation.amountFormat"),
        )
        .refine(
          (v) => (parseAmountToMinor(v) ?? 1) > 0,
          t("validation.amountPositive"),
        ),
      reference: z.string().trim().max(18, t("validation.referenceLength")),
    })
    .superRefine((values, ctx) => {
      const account = accounts.find((a) => a.id === values.fromAccountId);
      const minor = parseAmountToMinor(values.amount);
      if (!account || minor === null) return;
      if (minor > MAX_TRANSFER_MINOR) {
        ctx.addIssue({
          code: "custom",
          path: ["amount"],
          message: t("validation.amountTooLarge", {
            max: format.money(MAX_TRANSFER_MINOR, account.currency),
          }),
        });
      } else if (minor > account.balanceMinor) {
        ctx.addIssue({
          code: "custom",
          path: ["amount"],
          message: t("validation.amountExceedsBalance", {
            balance: format.money(account.balanceMinor, account.currency),
          }),
        });
      }
    });
  type Values = z.infer<typeof schema>;

  const defaultAccount =
    accounts.find((a) => a.type === "CURRENT" && a.currency === "GBP") ??
    accounts[0];
  const {
    control,
    register,
    handleSubmit,
    watch,
    getValues,
    setError,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      fromAccountId: defaultAccount?.id ?? "",
      recipientEmail: "",
      amount: "",
      reference: "",
    },
  });

  const fromAccount = accounts.find((a) => a.id === watch("fromAccountId"));
  const emailValue = watch("recipientEmail").trim().toLowerCase();
  const currentPayee = payee?.email === emailValue ? payee.recipient : null;
  const payeeCurrencyProblem =
    currentPayee &&
    fromAccount &&
    !currentPayee.currencies.includes(fromAccount.currency);

  const checkPayee = async (): Promise<Recipient | null> => {
    const email = getValues("recipientEmail").trim().toLowerCase();
    if (!z.string().email().safeParse(email).success) {
      setError("recipientEmail", { message: t("validation.email") });
      return null;
    }
    if (payee?.email === email) return payee.recipient;
    try {
      const recipient = await lookup.mutateAsync(email);
      setPayee({ email, recipient });
      return recipient;
    } catch {
      setPayee(null);
      return null;
    }
  };

  const review = async () => {
    const recipient = await checkPayee();
    if (
      !recipient ||
      !fromAccount ||
      !recipient.currencies.includes(fromAccount.currency)
    )
      return;
    idempotencyKey.current = crypto.randomUUID();
    send.reset();
    setConfirmOpen(true);
  };

  const confirm = async () => {
    const values = getValues();
    try {
      const transfer = await send.mutateAsync({
        fromAccountId: values.fromAccountId,
        recipientEmail: values.recipientEmail.trim().toLowerCase(),
        amountMinor: parseAmountToMinor(values.amount)!,
        reference: values.reference.trim(),
        idempotencyKey: idempotencyKey.current!,
      });
      setConfirmOpen(false);
      onSuccess(transfer);
    } catch {
      // Error is shown in the dialog via send.error.
    }
  };

  const { ref: emailRef, ...emailField } = register("recipientEmail");
  const { ref: amountRef, ...amountField } = register("amount");
  const { ref: referenceRef, ...referenceField } = register("reference");
  const amountMinor = parseAmountToMinor(watch("amount")) ?? 0;

  return (
    <>
      <Stack
        component="form"
        noValidate
        spacing={3}
        onSubmit={handleSubmit(review)}
        aria-label={t("transfer.title")}
      >
        <Controller
          control={control}
          name="fromAccountId"
          render={({ field }) => (
            <TextField
              select
              label={t("transfer.from")}
              {...field}
              inputRef={field.ref}
              // The balance is in the helper text below, so the field shows just the name.
              slotProps={{
                select: {
                  renderValue: (id) =>
                    accounts.find((a) => a.id === id)?.name ?? "",
                },
              }}
              error={!!errors.fromAccountId}
              helperText={
                errors.fromAccountId?.message ??
                (fromAccount &&
                  t("transfer.available", {
                    balance: format.money(
                      fromAccount.balanceMinor,
                      fromAccount.currency,
                    ),
                  }))
              }
            >
              {accounts.map((a) => (
                <MenuItem key={a.id} value={a.id}>
                  {a.name}: {format.money(a.balanceMinor, a.currency)}
                </MenuItem>
              ))}
            </TextField>
          )}
        />

        <Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: "flex-start" }}>
            <TextField
              {...emailField}
              inputRef={emailRef}
              onBlur={(e) => {
                void emailField.onBlur(e);
                if (e.target.value.trim()) void checkPayee();
              }}
              label={t("transfer.recipientEmail")}
              type="email"
              autoComplete="off"
              error={!!errors.recipientEmail}
              helperText={errors.recipientEmail?.message}
            />
            <Button
              variant="outlined"
              onClick={() => void checkPayee()}
              loading={lookup.isPending}
              sx={{ height: 56, flexShrink: 0 }}
            >
              {t("transfer.check")}
            </Button>
          </Stack>
          <Box
            aria-live="polite"
            sx={{ mt: currentPayee || lookup.isError ? 1.5 : 0 }}
          >
            {currentPayee && !payeeCurrencyProblem && (
              <Alert severity="success" icon={<CheckCircleIcon />}>
                {t("transfer.payeeConfirmed", {
                  name: currentPayee.displayName,
                })}
              </Alert>
            )}
            {currentPayee && payeeCurrencyProblem && fromAccount && (
              <Alert severity="warning">
                {t("transfer.payeeNoCurrency", {
                  name: currentPayee.displayName,
                  currency: fromAccount.currency,
                })}
              </Alert>
            )}
            {!currentPayee && lookup.isError && (
              <Alert severity="error">{errorMessage(t, lookup.error)}</Alert>
            )}
          </Box>
        </Box>

        <TextField
          {...amountField}
          inputRef={amountRef}
          label={t("transfer.amount")}
          inputMode="decimal"
          autoComplete="off"
          error={!!errors.amount}
          helperText={errors.amount?.message}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  {CURRENCY_SYMBOL[fromAccount?.currency ?? "GBP"]}
                </InputAdornment>
              ),
            },
            htmlInput: { inputMode: "decimal" },
          }}
        />

        <TextField
          {...referenceField}
          inputRef={referenceRef}
          label={t("transfer.reference")}
          error={!!errors.reference}
          helperText={errors.reference?.message ?? t("transfer.referenceHint")}
          slotProps={{ htmlInput: { maxLength: 18 } }}
        />

        <Button
          type="submit"
          variant="contained"
          size="large"
          loading={lookup.isPending}
        >
          {t("transfer.review")}
        </Button>
      </Stack>

      <Dialog
        open={confirmOpen}
        onClose={() => !send.isPending && setConfirmOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>{t("transfer.confirmTitle")}</DialogTitle>
        <DialogContent>
          {fromAccount && currentPayee && (
            <Box
              component="dl"
              sx={{
                display: "grid",
                gridTemplateColumns: "auto 1fr",
                columnGap: 3,
                rowGap: 1.5,
                m: 0,
                "& dd": { m: 0, fontWeight: 600 },
              }}
            >
              <Typography component="dt" color="text.secondary">
                {t("transfer.confirmTo")}
              </Typography>
              <Typography component="dd">{currentPayee.displayName}</Typography>
              <Typography component="dt" color="text.secondary">
                {t("transfer.confirmFrom")}
              </Typography>
              <Typography component="dd">{fromAccount.name}</Typography>
              <Typography component="dt" color="text.secondary">
                {t("transfer.confirmAmount")}
              </Typography>
              <Typography
                component="dd"
                variant="amount"
                sx={{ fontSize: "1.25rem" }}
              >
                {format.money(amountMinor, fromAccount.currency)}
              </Typography>
              {getValues("reference").trim() && (
                <>
                  <Typography component="dt" color="text.secondary">
                    {t("transfer.confirmReference")}
                  </Typography>
                  <Typography component="dd">
                    {getValues("reference").trim()}
                  </Typography>
                </>
              )}
            </Box>
          )}
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2.5 }}>
            {t("transfer.confirmNote")}
          </Typography>
          {send.isError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {errorMessage(t, send.error)}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button
            onClick={() => setConfirmOpen(false)}
            disabled={send.isPending}
          >
            {t("transfer.cancel")}
          </Button>
          <Button
            variant="contained"
            onClick={confirm}
            loading={send.isPending}
          >
            {t("transfer.send", {
              amount: fromAccount
                ? format.money(amountMinor, fromAccount.currency)
                : "",
            })}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
