import { Router } from "express";
import { currentUserId, requireAuth } from "../auth/session";
import { AppError } from "../lib/error";
import { bus } from "./bus";

export const eventsRouter = Router();

/** Enough for several tabs and devices; stops one user holding open sockets without limit. */
export const MAX_STREAMS_PER_USER = 5;
const openStreams = new Map<string, number>();

/**
 * Server-sent events stream. Chosen over WebSockets because updates only flow
 * server -> client, SSE runs over plain HTTP (works through proxies and load
 * balancers), uses the existing session cookie, and the browser reconnects
 * automatically.
 */
eventsRouter.get("/", requireAuth, (req, res) => {
  const userId = currentUserId(req);
  const open = openStreams.get(userId) ?? 0;
  if (open >= MAX_STREAMS_PER_USER)
    throw new AppError(
      429,
      "TOO_MANY_STREAMS",
      "Too many live connections. Close another tab and try again.",
    );
  openStreams.set(userId, open + 1);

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
  // The session was checked once, on connect. End the stream when it expires;
  // the browser then reconnects, and an expired cookie gets a 401.
  const expiry = setTimeout(
    () => res.end(),
    Math.max(0, (req.sessionExpiresAt ?? 0) - Date.now()),
  );

  res.on("close", () => {
    clearInterval(heartbeat);
    clearTimeout(expiry);
    unsubscribe();
    const left = (openStreams.get(userId) ?? 1) - 1;
    if (left > 0) openStreams.set(userId, left);
    else openStreams.delete(userId);
  });
});
