import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app, resetDatabase, signUp } from "./helpers.js";

beforeEach(resetDatabase);

describe("accounts", () => {
  it("keeps a registered user logged in with an HttpOnly cookie", async () => {
    const agent = request.agent(app);
    const res = await agent
      .post("/api/auth/register")
      .send({ name: "Asha", email: "Asha@Example.com", password: "password123" });
    expect(res.status).toBe(201);
    expect(res.headers["set-cookie"]?.[0]).toMatch(/HttpOnly.*SameSite=Lax/);

    const me = await agent.get("/api/auth/me");
    expect(me.body.user).toMatchObject({ email: "asha@example.com", role: "USER" });
    expect(me.body.user).not.toHaveProperty("passwordHash");
  });

  it("rejects a duplicate email and a wrong password", async () => {
    await signUp("a@example.com");
    await request(app)
      .post("/api/auth/register")
      .send({ name: "Other", email: "a@example.com", password: "password123" })
      .expect(409);
    await request(app).post("/api/auth/login").send({ email: "a@example.com", password: "nope12345" }).expect(401);
  });

  it("forgets the user after logout", async () => {
    const agent = await signUp("a@example.com");
    await agent.post("/api/auth/logout").expect(204);
    const me = await agent.get("/api/auth/me");
    expect(me.body.user).toBeNull();
  });

  it("reports the database as healthy", async () => {
    await request(app).get("/health").expect(200, { status: "ok" });
  });
});
