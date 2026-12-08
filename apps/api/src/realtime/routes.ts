import { Router } from "express";
import { currentUserId, requireAuth } from "../auth/session";
import { bus } from "./bus";

export const eventsRouter = Router();

/**
 * Server-sent events stream. Chosen over WebSockets because updates only flow
 * server -> client, SSE runs over plain HTTP (works through proxies and load
 * balancers), uses the existing session cookie, and the browser reconnects
 * automatically.
 */
eventsRouter.get("/", requireAuth, (req, res) => {
  const userId = currentUserId(req);
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();
  res.write("retry: 5000\n\n");

  const unsubscribe = bus.subscribe(userId, (event) => {
    res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
  });
  // Comment lines keep idle connections from being closed by proxies.
  const heartbeat = setInterval(() => res.write(": ping\n\n"), 25_000);

  req.on("close", () => {
    clearInterval(heartbeat);
    unsubscribe();
  });
});
