import request from "supertest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/db.js";

export const app = createApp();

export async function resetDatabase() {
  await prisma.$executeRawUnsafe('TRUNCATE "Booking", "Slot", "Facility", "Venue", "User", "EmailCode" CASCADE');
}

/** A logged-in browser: keeps the session cookie between requests. */
export async function signUp(email: string, role: "USER" | "ADMIN" = "USER") {
  const agent = request.agent(app);
  await agent.post("/api/auth/register").send({ name: "Test User", email, password: "password123" }).expect(201);
  if (role === "ADMIN") await prisma.user.update({ where: { email }, data: { role } });
  return agent;
}

/** An IST hour some days from today (negative for the past). */
export function istHour(daysFromNow: number, hour: number) {
  const day = new Date(Date.now() + daysFromNow * 86_400_000).toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });
  return new Date(`${day}T${String(hour).padStart(2, "0")}:00:00+05:30`);
}

export async function createCourt(courtName = "Court 1") {
  const venue = await prisma.venue.create({
    data: { name: `Venue ${courtName}`, city: "Gurugram", address: "Sector 62", description: "Indoor courts" },
  });
  return prisma.facility.create({
    data: { venueId: venue.id, sport: "BADMINTON", courtName, surface: "Wooden", hourlyPriceInPaise: 50000 },
  });
}

export function createSlot(facilityId: string, startAt = istHour(1, 10)) {
  return prisma.slot.create({
    data: { facilityId, startAt, endAt: new Date(startAt.getTime() + 3_600_000), priceInPaise: 50000 },
  });
}
