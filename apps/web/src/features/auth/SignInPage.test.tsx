import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import i18n from "../../i18n";
import { expectNoA11yViolations } from "../../test/axe";
import { renderWithProviders } from "../../test/render";
import { server } from "../../test/server";
import { SignInPage } from "./SignInPage";

const signedOut = () =>
  server.use(
    http.get("/api/auth/me", () =>
      HttpResponse.json(
        { error: { code: "UNAUTHENTICATED", message: "Please sign in" } },
        { status: 401 },
      ),
    ),
  );

describe("SignInPage", () => {
  it("has no detectable accessibility violations", async () => {
    signedOut();
    const { container } = renderWithProviders(<SignInPage />);
    await screen.findByRole("heading", { name: "Sign in to Truebank" });
    await expectNoA11yViolations(container);
  });

  it("validates before calling the API", async () => {
    signedOut();
    const { user } = renderWithProviders(<SignInPage />);
    await user.type(screen.getByLabelText("Email address"), "not-an-email");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(
      await screen.findByText("Enter a valid email address"),
    ).toBeInTheDocument();
    expect(screen.getByText("This field is required")).toBeInTheDocument();
  });

  it("shows a translated message for wrong credentials", async () => {
    signedOut();
    server.use(
      http.post("/api/auth/login", () =>
        HttpResponse.json(
          { error: { code: "INVALID_CREDENTIALS", message: "x" } },
          { status: 401 },
        ),
      ),
    );
    const { user } = renderWithProviders(<SignInPage />);
    await user.type(screen.getByLabelText("Email address"), "alex@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(
      await screen.findByText("Email or password is incorrect."),
    ).toBeInTheDocument();
  });

  it("toggles password visibility", async () => {
    signedOut();
    const { user } = renderWithProviders(<SignInPage />);
    const password = screen.getByLabelText("Password");
    expect(password).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(password).toHaveAttribute("type", "text");
  });

  it("renders in Welsh", async () => {
    signedOut();
    await i18n.changeLanguage("cy");
    renderWithProviders(<SignInPage />);
    expect(
      await screen.findByRole("heading", { name: "Mewngofnodi i Truebank" }),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("cy");
  });
});
