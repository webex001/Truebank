import { zodResolver } from "@hookform/resolvers/zod";
import {
  Alert,
  Box,
  Button,
  Link,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link as RouterLink, useNavigate } from "react-router";
import { z } from "zod";
import { useAuth } from "../../auth/AuthProvider";
import { PasswordField } from "../../components/PasswordField";
import { errorMessage } from "../../lib/errors";
import { AuthLayout } from "./AuthLayout";

export function SignUpPage() {
  const { t } = useTranslation();
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<unknown>(null);

  // Mirrors the API's rules so users get instant feedback; the API still validates.
  const schema = z.object({
    firstName: z.string().trim().min(1, t("validation.required")).max(50),
    lastName: z.string().trim().min(1, t("validation.required")).max(50),
    email: z
      .string()
      .trim()
      .min(1, t("validation.required"))
      .email(t("validation.email")),
    password: z
      .string()
      .min(10, t("validation.passwordLength"))
      .regex(/[A-Za-z]/, t("validation.passwordLetter"))
      .regex(/\d/, t("validation.passwordNumber")),
  });
  type Values = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { firstName: "", lastName: "", email: "", password: "" },
  });

  const submit = async (values: Values) => {
    setServerError(null);
    try {
      await signUp(values);
      void navigate("/", { replace: true });
    } catch (err) {
      setServerError(err);
    }
  };

  const field = (name: keyof Values) => {
    const { ref, ...rest } = register(name);
    return {
      ...rest,
      inputRef: ref,
      error: !!errors[name],
      helperText: errors[name]?.message,
    };
  };

  return (
    <AuthLayout
      title={t("auth.signUpTitle")}
      subtitle={t("auth.signUpSubtitle")}
    >
      <Stack
        component="form"
        spacing={2.5}
        noValidate
        onSubmit={handleSubmit(submit)}
      >
        {serverError !== null && (
          <Alert severity="error">{errorMessage(t, serverError)}</Alert>
        )}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
            gap: 2,
          }}
        >
          <TextField
            {...field("firstName")}
            label={t("auth.firstName")}
            autoComplete="given-name"
          />
          <TextField
            {...field("lastName")}
            label={t("auth.lastName")}
            autoComplete="family-name"
          />
        </Box>
        <TextField
          {...field("email")}
          label={t("auth.email")}
          type="email"
          autoComplete="email"
        />
        <PasswordField
          {...field("password")}
          label={t("auth.password")}
          autoComplete="new-password"
          helperText={errors.password?.message ?? t("auth.passwordHint")}
        />
        <Button
          type="submit"
          variant="contained"
          size="large"
          loading={isSubmitting}
        >
          {t("auth.signUp")}
        </Button>
        <Typography sx={{ textAlign: "center" }}>
          {t("auth.haveAccount")}{" "}
          <Link component={RouterLink} to="/sign-in">
            {t("auth.signInLink")}
          </Link>
        </Typography>
      </Stack>
    </AuthLayout>
  );
}
