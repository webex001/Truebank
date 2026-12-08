import { zodResolver } from "@hookform/resolvers/zod";
import {
  Alert,
  Button,
  Divider,
  Link,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link as RouterLink, useLocation, useNavigate } from "react-router";
import { z } from "zod";
import { useAuth } from "../../auth/AuthProvider";
import { PasswordField } from "../../components/PasswordField";
import { errorMessage } from "../../lib/errors";
import { AuthLayout } from "./AuthLayout";

/** Seeded demo customer (see apps/api/src/seed/seed.ts). Test data only. */
export const DEMO_CREDENTIALS = {
  email: "alex@truebank.dev",
  password: "Truebank123!",
};

export function SignInPage() {
  const { t } = useTranslation();
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<unknown>(null);
  const [demoLoading, setDemoLoading] = useState(false);

  const schema = z.object({
    email: z
      .string()
      .trim()
      .min(1, t("validation.required"))
      .email(t("validation.email")),
    password: z.string().min(1, t("validation.required")),
  });
  type Values = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  const from = (location.state as { from?: string } | null)?.from ?? "/";
  const submit = async (values: Values) => {
    setServerError(null);
    try {
      await signIn(values);
      void navigate(from, { replace: true });
    } catch (err) {
      setServerError(err);
    }
  };

  const { ref: emailRef, ...email } = register("email");
  const { ref: passwordRef, ...password } = register("password");

  return (
    <AuthLayout
      title={t("auth.signInTitle")}
      subtitle={t("auth.signInSubtitle")}
    >
      <Stack spacing={2.5}>
        <Button
          variant="outlined"
          size="large"
          loading={demoLoading}
          disabled={isSubmitting}
          onClick={async () => {
            setDemoLoading(true);
            await submit(DEMO_CREDENTIALS);
            setDemoLoading(false);
          }}
        >
          {t("auth.demo")}
        </Button>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ textAlign: "center", mt: "8px !important" }}
        >
          {t("auth.demoHint")}
        </Typography>
        <Divider>{t("auth.or")}</Divider>

        <Stack
          component="form"
          spacing={2.5}
          noValidate
          onSubmit={handleSubmit(submit)}
        >
          {serverError !== null && (
            <Alert severity="error">{errorMessage(t, serverError)}</Alert>
          )}
          <TextField
            {...email}
            inputRef={emailRef}
            label={t("auth.email")}
            type="email"
            autoComplete="email"
            error={!!errors.email}
            helperText={errors.email?.message}
          />
          <PasswordField
            {...password}
            inputRef={passwordRef}
            label={t("auth.password")}
            autoComplete="current-password"
            error={!!errors.password}
            helperText={errors.password?.message}
          />
          <Button
            type="submit"
            variant="contained"
            size="large"
            loading={isSubmitting}
          >
            {t("auth.signIn")}
          </Button>
        </Stack>

        <Typography sx={{ textAlign: "center" }}>
          {t("auth.noAccount")}{" "}
          <Link component={RouterLink} to="/sign-up">
            {t("auth.createOne")}
          </Link>
        </Typography>
      </Stack>
    </AuthLayout>
  );
}
