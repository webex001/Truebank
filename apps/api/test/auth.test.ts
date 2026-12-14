import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { MAX_FAILED_LOGINS_PER_EMAIL } from "../src/auth/routes";
import { app, resetDb, signUp } from "./helpers";

beforeEach(resetDb);

describe("auth", () => {
  it("registers a user, sets an httpOnly session cookie and opens starter accounts", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({
        email: "New.User@Example.com",
        password: "CorrectHorse9",
        firstName: "New",
        lastName: "User",
      })
      .expect(201);

    expect(res.body.user).toMatchObject({
      email: "new.user@example.com",
      firstName: "New",
    });
    expect(res.body.user).not.toHaveProperty("passwordHash");
    const cookie = String(res.headers["set-cookie"]);
    expect(cookie).toMatch(/tb_session=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });

  it("gives new users a GBP and a EUR account with a welcome balance", async () => {
    const { gbp, eur } = await signUp();
    expect(gbp.balanceMinor).toBe(1_000_00);
    expect(eur.balanceMinor).toBe(200_00);
  });

  it("rejects a duplicate email", async () => {
    const { email } = await signUp();
    const res = await request(app)
      .post("/api/auth/register")
      .send({
        email,
        password: "CorrectHorse9",
        firstName: "Again",
        lastName: "User",
      })
      .expect(409);
    expect(res.body.error.code).toBe("EMAIL_TAKEN");
  });

  it("rejects weak passwords with field-level details", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({
        email: "weak@example.com",
        password: "short",
        firstName: "Weak",
        lastName: "User",
      })
      .expect(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.details[0].path).toBe("password");
  });

  it("returns the same error for an unknown email and a wrong password", async () => {
    const { email } = await signUp();
    const wrongPassword = await request(app)
      .post("/api/auth/login")
      .send({ email, password: "nope" })
      .expect(401);
    const unknownEmail = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password: "nope" })
      .expect(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });

  it("signs in, reads /me and signs out", async () => {
    const { email } = await signUp();
    const agent = request.agent(app);
    await agent
      .post("/api/auth/login")
      .send({ email, password: "CorrectHorse9" })
      .expect(200);
    const me = await agent.get("/api/auth/me").expect(200);
    expect(me.body.user.email).toBe(email);
    await agent.post("/api/auth/logout").expect(204);
    await agent.get("/api/auth/me").expect(401);
  });

  it("protects private routes", async () => {
    for (const path of [
      "/api/accounts",
      "/api/transactions",
      "/api/loans",
      "/api/dashboard",
    ]) {
      const res = await request(app).get(path).expect(401);
      expect(res.body.error.code).toBe("UNAUTHENTICATED");
    }
  });

  it("rejects a tampered session cookie", async () => {
    await request(app)
      .get("/api/accounts")
      .set("Cookie", "tb_session=not.a.real.token")
      .expect(401);
  });

  it("does not let a client pick its rate-limit bucket with X-Forwarded-For", async () => {
    const attempt = (forwardedFor: string) =>
      request(app)
        .post("/api/auth/login")
        .set("X-Forwarded-For", forwardedFor)
        .send({ email: "nobody@example.com", password: "WrongPassword1" });
    // draft-7 header, e.g. "limit=1000, remaining=997, reset=900"
    const remaining = (res: request.Response) =>
      Number(/remaining=(\d+)/.exec(String(res.headers["ratelimit"]))?.[1]);

    const first = remaining(await attempt("203.0.113.1"));
    const second = remaining(await attempt("203.0.113.2"));
    expect(second).toBe(first - 1);
  });

  it("locks an email after repeated wrong passwords, without affecting other accounts", async () => {
    const victim = await signUp("Victim");
    const other = await signUp("Other");
    const login = (email: string, password: string) =>
      request(app).post("/api/auth/login").send({ email, password });

    for (let i = 0; i < MAX_FAILED_LOGINS_PER_EMAIL; i++)
      await login(victim.email, "WrongPassword1").expect(401);

    // Even the right password is refused for now, and a different case of the
    // same email lands in the same bucket.
    await login(victim.email.toUpperCase(), "CorrectHorse9").expect(429);
    await login(other.email, "CorrectHorse9").expect(200);
  });

  it("does not count successful sign-ins towards the per-email limit", async () => {
    const { email } = await signUp("Regular");
    for (let i = 0; i < MAX_FAILED_LOGINS_PER_EMAIL + 2; i++)
      await request(app)
        .post("/api/auth/login")
        .send({ email, password: "CorrectHorse9" })
        .expect(200);
  });
});
