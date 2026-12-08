import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll } from "vitest";
import i18n from "../i18n";
import { server } from "./server";

// jsdom doesn't implement these browser APIs that MUI / MUI X Charts use.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??=
  ResizeObserverStub as unknown as typeof ResizeObserver;
HTMLCanvasElement.prototype.getContext = (() =>
  null) as typeof HTMLCanvasElement.prototype.getContext;

beforeAll(async () => {
  server.listen({ onUnhandledRequest: "error" });
  // React Query passes an AbortSignal created by jsdom, which Node's fetch
  // (used under jsdom) rejects as "not an AbortSignal". Real browsers don't
  // have this problem, so in tests we drop the signal (cancellation is
  // irrelevant here). Installed after MSW so it wraps MSW's interceptor.
  const fetchWithMsw = globalThis.fetch;
  globalThis.fetch = (input, init) =>
    fetchWithMsw(input, init && { ...init, signal: undefined });
  await i18n.changeLanguage("en");
});
afterEach(async () => {
  cleanup();
  server.resetHandlers();
  localStorage.clear();
  await i18n.changeLanguage("en");
});
afterAll(() => server.close());
