import http from "node:http";
import type { AddressInfo } from "node:net";
import jwt from "jsonwebtoken";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { config } from "../src/config";
import { MAX_STREAMS_PER_USER } from "../src/realtime/routes";
import { app, resetDb, signUp } from "./helpers";

// SSE responses never finish on their own, so these tests use a real server
// and raw requests instead of supertest.
let server: http.Server;
let port: number;
beforeAll(async () => {
  server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  port = (server.address() as AddressInfo).port;
});
afterAll(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});
beforeEach(resetDb);

function session(userId: string, expiresInSeconds: number) {
  const token = jwt.sign({ sub: userId }, config.JWT_SECRET, {
    expiresIn: expiresInSeconds,
  });
  return `tb_session=${token}`;
}

/** Opens /api/events and resolves once the status line has arrived. */
function openStream(cookie: string) {
  return new Promise<{
    status: number;
    ended: Promise<void>;
    close: () => void;
  }>((resolve, reject) => {
    const req = http.get(
      { port, path: "/api/events", headers: { Cookie: cookie } },
      (res) => {
        const ended = new Promise<void>((done) => res.on("close", done));
        res.resume();
        resolve({
          status: res.statusCode ?? 0,
          ended,
          close: () => req.destroy(),
        });
      },
    );
    req.on("error", (err) => {
      if ((err as NodeJS.ErrnoException).code !== "ECONNRESET") reject(err);
    });
  });
}

describe("GET /api/events", () => {
  it("ends the stream when the session expires", async () => {
    const { user } = await signUp();
    const stream = await openStream(session(user.id, 1));
    expect(stream.status).toBe(200);

    const outcome = await Promise.race([
      stream.ended.then(() => "ended"),
      new Promise((r) => setTimeout(() => r("still open"), 4_000)),
    ]);
    expect(outcome).toBe("ended");
  });

  it("caps open streams per user, and frees a slot when one closes", async () => {
    const { user } = await signUp();
    const other = await signUp("Other");
    const cookie = session(user.id, 60);

    const streams = [];
    for (let i = 0; i < MAX_STREAMS_PER_USER; i++) {
      const s = await openStream(cookie);
      expect(s.status).toBe(200);
      streams.push(s);
    }
    expect((await openStream(cookie)).status).toBe(429);
    // Another customer is unaffected.
    const theirs = await openStream(session(other.user.id, 60));
    expect(theirs.status).toBe(200);
    theirs.close();

    streams[0]!.close();
    await streams[0]!.ended;
    await new Promise((r) => setTimeout(r, 50)); // let the server see the close
    const reopened = await openStream(cookie);
    expect(reopened.status).toBe(200);
    for (const s of [...streams.slice(1), reopened]) s.close();
  });
});
