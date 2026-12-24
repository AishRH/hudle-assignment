import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";
import { Sport } from "./generated/prisma/enums.js";
import { HttpError, parse } from "./http.js";
import { slotStatus } from "./slots.js";
import { istDayRange } from "./time.js";

const filters = z.object({
  city: z.string().optional(),
  sport: z.enum(Sport).optional(),
  q: z.string().trim().max(80).optional(),
});

export const venuesRouter = Router();

venuesRouter.get("/", async (req, res) => {
  const { city, sport, q } = parse(filters, req.query);
  const contains = q ? { contains: q, mode: "insensitive" as const } : undefined;
  const venues = await prisma.venue.findMany({
    where: {
      isActive: true,
      city: city || undefined,
      facilities: { some: sport ? { sport } : {} },
      OR: contains ? [{ name: contains }, { address: contains }] : undefined,
    },
    include: { facilities: true },
    orderBy: { name: "asc" },
  });
  const cities = await prisma.venue.findMany({
    where: { isActive: true },
    distinct: ["city"],
    select: { city: true },
    orderBy: { city: "asc" },
  });
  res.json({
    cities: cities.map((c) => c.city),
    venues: venues.map(({ facilities, ...venue }) => ({
      ...venue,
      sports: [...new Set(facilities.map((f) => f.sport))],
      courtCount: facilities.length,
      startingPriceInPaise: Math.min(
        ...facilities.filter((f) => !sport || f.sport === sport).map((f) => f.hourlyPriceInPaise),
      ),
    })),
  });
});

async function activeVenue(id: string) {
  const venue = await prisma.venue.findUnique({
    where: { id, isActive: true },
    include: { facilities: { orderBy: [{ sport: "asc" }, { courtName: "asc" }] } },
  });
  if (!venue) throw new HttpError(404, "Venue not found");
  return venue;
}

venuesRouter.get("/:id", async (req, res) => {
  res.json({ venue: await activeVenue(req.params.id) });
});

venuesRouter.get("/:id/slots", async (req, res) => {
  const { date } = parse(z.object({ date: z.iso.date() }), req.query);
  const venue = await activeVenue(req.params.id);
  const slots = await prisma.slot.findMany({
    where: { facility: { venueId: venue.id }, startAt: istDayRange(date) },
    include: { bookings: { where: { status: "CONFIRMED" }, select: { id: true } } },
    orderBy: { startAt: "asc" },
  });
  res.json({
    slots: slots.map(({ bookings, isBlocked, ...slot }) => ({
      ...slot,
      status: slotStatus({ startAt: slot.startAt, isBlocked }, bookings.length > 0),
    })),
  });
});
