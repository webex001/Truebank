import type { TFunction } from "i18next";
import { ApiError } from "../api/client";
import { en } from "../i18n/en";

type ErrorCode = keyof typeof en.errors;

/** Turns any thrown error into a translated, user-friendly message. */
export function errorMessage(t: TFunction, error: unknown): string {
  if (error instanceof ApiError && error.code in en.errors) {
    return t(`errors.${error.code as ErrorCode}`);
  }
  return t("errors.generic");
}
