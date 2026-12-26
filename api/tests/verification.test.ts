import { OAuth2Client } from "google-auth-library";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/db.js";
import { app, resetDatabase } from "./helpers.js";

beforeEach(resetDatabase);
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

/** Switches verification on and collects the emails that would have gone out. */
function fakeMail() {
  vi.stubEnv("BREVO_API_KEY", "test-key");
  vi.stubEnv("MAIL_FROM", "no-reply@example.com");
  const sent: string[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
    sent.push(JSON.parse(init!.body as string).textContent);
    return new Response("{}", { status: 201 });
  });
  return sent;
}

const account = { name: "Asha", email: "asha@example.com", password: "password123" };

describe("emailed sign-up code", () => {
  it("creates the account only with the code that was sent", async () => {
    const sent = fakeMail();
    await request(app).post("/api/auth/register").send(account).expect(400);
    await request(app).post("/api/auth/register/code").send({ email: account.email }).expect(204);
    const code = sent[0]!.match(/\d{6}/)![0];
    const wrong = code === "000000" ? "111111" : "000000";

    await request(app).post("/api/auth/register").send({ ...account, code: wrong }).expect(400);
    await request(app).post("/api/auth/register").send({ ...account, code }).expect(201);
    expect(await prisma.user.findUnique({ where: { email: account.email } })).toMatchObject({ emailVerified: true });
  });

  it("stops after five wrong guesses and does not resend at once", async () => {
    const sent = fakeMail();
    const email = "guess@example.com";
    await request(app).post("/api/auth/register/code").send({ email }).expect(204);
    await request(app).post("/api/auth/register/code").send({ email }).expect(429);
    const code = sent[0]!.match(/\d{6}/)![0];
    const wrong = code === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) {
      await request(app).post("/api/auth/register").send({ ...account, email, code: wrong }).expect(400);
    }
    await request(app).post("/api/auth/register").send({ ...account, email, code }).expect(400);
  });
});

describe("Google sign-in", () => {
  function fakeGoogle(payload: object) {
    vi.stubEnv("GOOGLE_CLIENT_ID", "test-client");
    vi.spyOn(OAuth2Client.prototype, "verifyIdToken").mockImplementation((async () => ({ getPayload: () => payload })) as never);
  }

  it("refuses an address Google has not verified", async () => {
    fakeGoogle({ email: "g@example.com", email_verified: false });
    await request(app).post("/api/auth/google").send({ credential: "token" }).expect(401);
  });

  it("signs in the owner and retires a password set by someone who never proved the address", async () => {
    await request(app).post("/api/auth/register").send(account).expect(201);
    fakeGoogle({ email: account.email, email_verified: true, name: "Asha Rao" });
    const agent = request.agent(app);
    await agent.post("/api/auth/google").send({ credential: "token" }).expect(200);
    const me = await agent.get("/api/auth/me");
    expect(me.body.user.email).toBe(account.email);
    await request(app).post("/api/auth/login").send(account).expect(401);
  });
});
