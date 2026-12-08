import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import * as fx from "./fixtures";

/**
 * Mock API used by component tests. Each handler returns the same shapes as the
 * real API (typed from the OpenAPI contract via the fixtures). Individual tests
 * override handlers with server.use(...) to simulate errors.
 */
export const handlers = [
  http.get("/api/auth/me", () => HttpResponse.json({ user: fx.user })),
  http.get("/api/accounts", () => HttpResponse.json({ accounts: fx.accounts })),
  http.get("/api/dashboard", () => HttpResponse.json(fx.dashboard)),
  http.get("/api/transactions", () =>
    HttpResponse.json({
      items: fx.transactions,
      total: fx.transactions.length,
      page: 1,
      pageSize: 20,
    }),
  ),
  http.get("/api/loans", () => HttpResponse.json({ loans: [fx.loan] })),
  http.get("/api/loans/:id", () => HttpResponse.json({ loan: fx.loan })),
  http.get("/api/recipients/lookup", ({ request }) => {
    const email = new URL(request.url).searchParams.get("email");
    if (email === "sam@example.com")
      return HttpResponse.json({
        displayName: "Sam P.",
        currencies: ["EUR", "GBP"],
      });
    if (email === "gbponly@example.com")
      return HttpResponse.json({ displayName: "Gwen O.", currencies: ["GBP"] });
    return HttpResponse.json(
      {
        error: {
          code: "RECIPIENT_NOT_FOUND",
          message: "No Truebank customer has that email",
        },
      },
      { status: 404 },
    );
  }),
];

export const server = setupServer(...handlers);
