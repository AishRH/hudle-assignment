import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { app, createCourt, createSlot, resetDatabase, signUp } from "./helpers.js";

beforeEach(resetDatabase);

const court = { sport: "BADMINTON", courtName: "Court 1", surface: "Wooden", hourlyPriceInPaise: 50000 };

describe("edge cases", () => {
  it("shows the starting price for the filtered sport", async () => {
    const badminton = await createCourt();
    await prisma.facility.create({
      data: { ...court, sport: "BOX_CRICKET", courtName: "Turf", hourlyPriceInPaise: 140000, venueId: badminton.venueId },
    });
    const res = await request(app).get("/api/venues?sport=BOX_CRICKET").expect(200);
    expect(res.body.venues).toMatchObject([{ startingPriceInPaise: 140000 }]);
  });

  it("rejects a phone number without enough digits", async () => {
    const slot = await createSlot((await createCourt()).id);
    const user = await signUp("a@example.com");
    await user.post("/api/bookings").send({ slotIds: [slot.id], contactName: "A", contactPhone: "--------" }).expect(400);
  });

  it("keeps a booked court's sport unchanged", async () => {
    const facility = await createCourt();
    const slot = await createSlot(facility.id);
    const admin = await signUp("admin@example.com", "ADMIN");
    await admin.post("/api/bookings").send({ slotIds: [slot.id], contactName: "A", contactPhone: "9876543210" }).expect(201);
    await admin.put(`/api/admin/facilities/${facility.id}`).send({ ...court, sport: "FOOTBALL" }).expect(409);
    await admin.put(`/api/admin/facilities/${facility.id}`).send({ ...court, surface: "Mat" }).expect(200);
  });

  it("lets an admin reprice one slot", async () => {
    const slot = await createSlot((await createCourt()).id);
    const admin = await signUp("admin@example.com", "ADMIN");
    const res = await admin.patch(`/api/admin/slots/${slot.id}`).send({ priceInPaise: 75000 }).expect(200);
    expect(res.body.slot).toMatchObject({ priceInPaise: 75000, isBlocked: false });
    await admin.patch(`/api/admin/slots/${slot.id}`).send({}).expect(400);
  });
});
