import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { app, createCourt, createSlot, istHour, resetDatabase, signUp } from "./helpers.js";

beforeEach(resetDatabase);

const contact = { contactName: "Asha", contactPhone: "9876543210" };

function book(agent: Awaited<ReturnType<typeof signUp>>, slotId: string) {
  return agent.post("/api/bookings").send({ slotIds: [slotId], ...contact });
}

async function slotStatus(venueId: string, slotId: string, startAt = istHour(1, 10)) {
  const date = startAt.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const res = await request(app).get(`/api/venues/${venueId}/slots?date=${date}`).expect(200);
  return res.body.slots.find((s: { id: string }) => s.id === slotId)?.status;
}

describe("venue discovery", () => {
  it("lists venues with sports and starting price, filtered by sport", async () => {
    await createCourt();
    const all = await request(app).get("/api/venues").expect(200);
    expect(all.body.venues).toMatchObject([
      { city: "Gurugram", sports: ["BADMINTON"], startingPriceInPaise: 50000 },
    ]);
    const football = await request(app).get("/api/venues?sport=FOOTBALL").expect(200);
    expect(football.body.venues).toEqual([]);
  });
});

describe("booking", () => {
  it("books a slot at the server's price and marks it booked", async () => {
    const court = await createCourt();
    const slot = await createSlot(court.id);
    const agent = await signUp("a@example.com");
    const res = await agent.post("/api/bookings").send({ slotIds: [slot.id], ...contact, bookedPriceInPaise: 1 });

    expect(res.status).toBe(201);
    expect(res.body.bookings[0]).toMatchObject({ status: "CONFIRMED", bookedPriceInPaise: 50000 });
    expect(res.body.bookings[0].reference).toMatch(/^PS-[A-Z0-9]{8}$/);
    expect(await slotStatus(court.venueId, slot.id)).toBe("BOOKED");
  });

  it("gives ten simultaneous users exactly one booking", async () => {
    const slot = await createSlot((await createCourt()).id);
    const agents = await Promise.all(Array.from({ length: 10 }, (_, i) => signUp(`u${i}@example.com`)));
    const statuses = await Promise.all(agents.map(async (a) => (await book(a, slot.id)).status));
    expect(statuses.sort()).toEqual([201, ...Array(9).fill(409)]);
  });

  it("lets two courts be booked at the same time", async () => {
    const one = await createSlot((await createCourt("Court 1")).id);
    const two = await createSlot((await createCourt("Court 2")).id);
    const [a, b] = await Promise.all([signUp("a@example.com"), signUp("b@example.com")]);
    const results = await Promise.all([book(a, one.id), book(b, two.id)]);
    expect(results.map((r) => r.status)).toEqual([201, 201]);
  });

  it("rejects past and blocked slots, and visitors who are not logged in", async () => {
    const court = await createCourt();
    const past = await createSlot(court.id, istHour(-1, 10));
    const blocked = await createSlot(court.id);
    const admin = await signUp("admin@example.com", "ADMIN");
    await admin.patch(`/api/admin/slots/${blocked.id}`).send({ isBlocked: true }).expect(200);

    await book(admin, past.id).expect(409);
    await book(admin, blocked.id).expect(409);
    await request(app).post("/api/bookings").send({ slotIds: [blocked.id], ...contact }).expect(401);
  });
});

describe("cancellation", () => {
  it("frees the slot and keeps the history", async () => {
    const court = await createCourt();
    const slot = await createSlot(court.id);
    const a = await signUp("a@example.com");
    const { body } = await book(a, slot.id).expect(201);

    await a.post(`/api/bookings/${body.bookings[0].id}/cancel`).expect(200);
    expect(await slotStatus(court.venueId, slot.id)).toBe("AVAILABLE");

    const b = await signUp("b@example.com");
    await book(b, slot.id).expect(201);
    const mine = await a.get("/api/bookings").expect(200);
    expect(mine.body.bookings).toMatchObject([{ status: "CANCELLED" }]);
  });

  it("does not let someone cancel another user's booking or a past one", async () => {
    const court = await createCourt();
    const slot = await createSlot(court.id);
    const a = await signUp("a@example.com");
    const b = await signUp("b@example.com");
    const { body } = await book(a, slot.id).expect(201);
    await b.post(`/api/bookings/${body.bookings[0].id}/cancel`).expect(404);

    const past = await createSlot(court.id, istHour(-1, 10));
    const user = await a.get("/api/auth/me");
    const old = await prisma.booking.create({
      data: { reference: "PS-OLD00000", userId: user.body.user.id, slotId: past.id, ...contact, bookedPriceInPaise: 1 },
    });
    await a.post(`/api/bookings/${old.id}/cancel`).expect(409);
  });
});
