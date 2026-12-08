import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import type { TransferRequest } from "../../api/types";
import { expectNoA11yViolations } from "../../test/axe";
import { accounts, eurAccount } from "../../test/fixtures";
import { renderWithProviders } from "../../test/render";
import { server } from "../../test/server";
import { TransferForm } from "./TransferForm";

function setup() {
  const onSuccess = vi.fn();
  const utils = renderWithProviders(
    <TransferForm accounts={accounts} onSuccess={onSuccess} />,
  );
  return { ...utils, onSuccess };
}

/** Records every transfer request the form sends and replies with the given responses in order. */
function captureTransfers(...responses: (() => Response)[]) {
  const requests: TransferRequest[] = [];
  server.use(
    http.post("/api/transfers", async ({ request }) => {
      requests.push((await request.json()) as TransferRequest);
      const respond =
        responses[Math.min(requests.length - 1, responses.length - 1)]!;
      return respond();
    }),
  );
  return requests;
}

const ok = () =>
  HttpResponse.json(
    {
      transfer: {
        id: "tr-1",
        amountMinor: 1250,
        currency: "GBP",
        reference: "Lunch",
        recipientName: "Sam P.",
        fromBalanceMinor: 98750,
        createdAt: "2026-12-07T12:00:00.000Z",
      },
    },
    { status: 201 },
  );

describe("TransferForm", () => {
  it("has no detectable accessibility violations", async () => {
    const { container } = setup();
    await expectNoA11yViolations(container);
  });

  it("shows field errors when submitted empty", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Review payment" }));
    expect(
      await screen.findByText("This field is required"),
    ).toBeInTheDocument();
    expect(screen.getByText("Enter an amount")).toBeInTheDocument();
    expect(screen.getByLabelText("Amount")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  it("rejects amounts with more than two decimal places", async () => {
    const { user } = setup();
    await user.type(screen.getByLabelText("Amount"), "10.999");
    await user.click(screen.getByRole("button", { name: "Review payment" }));
    expect(
      await screen.findByText("Enter an amount like 12.50"),
    ).toBeInTheDocument();
  });

  it("stops you sending more than the available balance", async () => {
    const { user } = setup();
    await user.type(
      screen.getByLabelText("Recipient’s email"),
      "sam@example.com",
    );
    await user.type(screen.getByLabelText("Amount"), "1000.01");
    await user.click(screen.getByRole("button", { name: "Review payment" }));
    expect(
      await screen.findByText(
        "This is more than your available balance of £1,000.00",
      ),
    ).toBeInTheDocument();
  });

  it("confirms who you are paying before you pay them", async () => {
    const { user } = setup();
    await user.type(
      screen.getByLabelText("Recipient’s email"),
      "sam@example.com",
    );
    await user.click(screen.getByRole("button", { name: "Check" }));
    expect(await screen.findByText("You’re paying Sam P.")).toBeInTheDocument();
  });

  it("tells you when the email is not a Truebank customer", async () => {
    const { user } = setup();
    await user.type(
      screen.getByLabelText("Recipient’s email"),
      "stranger@example.com",
    );
    await user.click(screen.getByRole("button", { name: "Check" }));
    expect(
      await screen.findByText("No Truebank customer has that email address."),
    ).toBeInTheDocument();
  });

  it("warns when the recipient cannot receive the selected currency", async () => {
    const { user } = setup();
    await user.click(screen.getByLabelText("From account"));
    await user.click(
      await screen.findByRole("option", { name: /Euro Account/ }),
    );
    await user.type(
      screen.getByLabelText("Recipient’s email"),
      "gbponly@example.com",
    );
    await user.click(screen.getByRole("button", { name: "Check" }));
    expect(await screen.findByText(/can’t receive EUR/)).toBeInTheDocument();
    expect(eurAccount.currency).toBe("EUR");
  });

  it("sends the payment in minor units after confirmation", async () => {
    const requests = captureTransfers(ok);
    const { user, onSuccess } = setup();

    await user.type(
      screen.getByLabelText("Recipient’s email"),
      "Sam@Example.com",
    );
    await user.type(screen.getByLabelText("Amount"), "12.50");
    await user.type(screen.getByLabelText("Reference (optional)"), "Lunch");
    await user.click(screen.getByRole("button", { name: "Review payment" }));

    const dialog = await screen.findByRole("dialog", {
      name: "Confirm payment",
    });
    expect(within(dialog).getByText("Sam P.")).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole("button", { name: "Send £12.50" }),
    );

    await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      fromAccountId: accounts[0]!.id,
      recipientEmail: "sam@example.com",
      amountMinor: 1250,
      reference: "Lunch",
    });
    expect(requests[0]!.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("reuses the same idempotency key when retrying a failed send, so money moves at most once", async () => {
    const requests = captureTransfers(() => HttpResponse.error(), ok);
    const { user, onSuccess } = setup();

    await user.type(
      screen.getByLabelText("Recipient’s email"),
      "sam@example.com",
    );
    await user.type(screen.getByLabelText("Amount"), "12.50");
    await user.click(screen.getByRole("button", { name: "Review payment" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Confirm payment",
    });

    await user.click(
      within(dialog).getByRole("button", { name: "Send £12.50" }),
    );
    expect(
      await within(dialog).findByText(/appear to be offline/),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", { name: "Send £12.50" }),
    );
    await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());

    expect(requests).toHaveLength(2);
    expect(requests[1]!.idempotencyKey).toBe(requests[0]!.idempotencyKey);
  });

  it("shows the server’s reason when a payment is declined", async () => {
    captureTransfers(() =>
      HttpResponse.json(
        {
          error: { code: "INSUFFICIENT_FUNDS", message: "Insufficient funds" },
        },
        { status: 422 },
      ),
    );
    const { user, onSuccess } = setup();
    await user.type(
      screen.getByLabelText("Recipient’s email"),
      "sam@example.com",
    );
    await user.type(screen.getByLabelText("Amount"), "5");
    await user.click(screen.getByRole("button", { name: "Review payment" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Confirm payment",
    });
    await user.click(
      within(dialog).getByRole("button", { name: "Send £5.00" }),
    );

    expect(
      await within(dialog).findByText(
        "There isn’t enough money in this account.",
      ),
    ).toBeInTheDocument();
    expect(onSuccess).not.toHaveBeenCalled();
  });
});
