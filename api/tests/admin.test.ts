import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { app, createCourt, createSlot, istHour, resetDatabase, signUp } from "./helpers.js";

beforeEach(resetDatabase);

const venue = { name: "Arena", city: "Gurugram", address: "Sector 45", description: "Turf", isActive: true };
const court = { sport: "FOOTBALL", courtName: "Turf A", surface: "Artificial grass", hourlyPriceInPaise: 120000 };

describe("admin", () => {
  it("is closed to visitors and ordinary users", async () => {
    await request(app).get("/api/admin/bookings").expect(401);
    const user = await signUp("a@example.com");
    await user.get("/api/admin/bookings").expect(403);
    await user.post("/api/admin/venues").send(venue).expect(403);
  });

  it("adds a venue and court, then edits them", async () => {
    const admin = await signUp("admin@example.com", "ADMIN");
    const v = await admin.post("/api/admin/venues").send(venue).expect(201);
    const f = await admin.post(`/api/admin/venues/${v.body.venue.id}/facilities`).send(court).expect(201);
    await admin.put(`/api/admin/facilities/${f.body.facility.id}`).send({ ...court, surface: "Grass" }).expect(200);
    await admin.put(`/api/admin/venues/${v.body.venue.id}`).send({ ...venue, isActive: false }).expect(200);

    const publicList = await request(app).get("/api/venues").expect(200);
    expect(publicList.body.venues).toEqual([]);
    const list = await admin.get("/api/admin/venues").expect(200);
    expect(list.body.venues[0].facilities[0].surface).toBe("Grass");
  });

  it("creates hourly slots in bulk without duplicating them", async () => {
    const facility = await createCourt();
    const admin = await signUp("admin@example.com", "ADMIN");
    const date = istHour(2, 0).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    const body = { fromDate: date, toDate: date, openHour: 6, closeHour: 9 };
    const url = `/api/admin/facilities/${facility.id}/slots`;

    await admin.post(`${url}/bulk`).send(body).expect(201, { created: 3 });
    await admin.post(`${url}/bulk`).send(body).expect(201, { created: 0 });
    const res = await admin.get(`${url}?date=${date}`).expect(200);
    expect(res.body.slots.map((s: { startAt: string }) => s.startAt)).toEqual(
      [6, 7, 8].map((h) => istHour(2, h).toISOString()),
    );
  });

  it("refuses to block a booked slot", async () => {
    const facility = await createCourt();
    const admin = await signUp("admin@example.com", "ADMIN");
    const date = istHour(2, 0).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    await admin
      .post(`/api/admin/facilities/${facility.id}/slots/bulk`)
      .send({ fromDate: date, toDate: date, openHour: 6, closeHour: 7 })
      .expect(201);
    const { body } = await admin.get(`/api/admin/facilities/${facility.id}/slots?date=${date}`);
    const slotId = body.slots[0].id;
    await admin.post("/api/bookings").send({ slotIds: [slotId], contactName: "A", contactPhone: "9876543210" }).expect(201);
    await admin.patch(`/api/admin/slots/${slotId}`).send({ isBlocked: true }).expect(409);
  });

  it("cancels an upcoming booking and filters bookings", async () => {
    const courtFacility = await createCourt();
    const upcomingSlot = await createSlot(courtFacility.id, istHour(1, 10));
    const pastSlot = await createSlot(courtFacility.id, istHour(-1, 10));
    const user = await signUp("player@example.com");
    const admin = await signUp("admin@example.com", "ADMIN");

    const { body } = await user
      .post("/api/bookings")
      .send({ slotIds: [upcomingSlot.id], contactName: "Ravi", contactPhone: "9876543210" })
      .expect(201);
    const bookingId = body.bookings[0].id as string;

    await user.post(`/api/admin/bookings/${bookingId}/cancel`).expect(403);
    await admin.post(`/api/admin/bookings/${bookingId}/cancel`).expect(200);
    await admin.post(`/api/admin/bookings/${bookingId}/cancel`).expect(409);

    const other = await signUp("other@example.com");
    await other
      .post("/api/bookings")
      .send({ slotIds: [upcomingSlot.id], contactName: "Meera", contactPhone: "9876543211" })
      .expect(201);

    const confirmed = await admin.get("/api/admin/bookings?status=CONFIRMED&q=Meera").expect(200);
    expect(confirmed.body.bookings).toHaveLength(1);
    expect(confirmed.body.bookings[0].contactName).toBe("Meera");

    const cancelled = await admin.get("/api/admin/bookings?status=CANCELLED").expect(200);
    expect(cancelled.body.bookings).toHaveLength(1);
    expect(cancelled.body.bookings[0].id).toBe(bookingId);

    const player = await prisma.user.findUniqueOrThrow({ where: { email: "player@example.com" } });
    const pastBooking = await prisma.booking.create({
      data: {
        reference: "PS-PAST0001",
        userId: player.id,
        slotId: pastSlot.id,
        contactName: "Ravi",
        contactPhone: "9876543210",
        bookedPriceInPaise: 50000,
      },
    });
    await admin.post(`/api/admin/bookings/${pastBooking.id}/cancel`).expect(409);
  });
});
