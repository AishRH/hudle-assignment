import { Router } from "express";
import { z } from "zod";
import { requireAdmin } from "./auth.js";
import { bookingInclude, cancelBooking, toBooking } from "./bookings.js";
import { prisma } from "./db.js";
import { BookingStatus, Sport } from "./generated/prisma/enums.js";
import { HttpError, parse } from "./http.js";
import { lockSlots, slotStatus, transactionOptions } from "./slots.js";
import { istDate, istDayRange, istTime } from "./time.js";

const text = (max: number) => z.string().trim().min(1).max(max);
const venueInput = z.object({
  name: text(100),
  city: text(60),
  address: text(200),
  description: text(1000),
  imageUrl: z
    .union([
      z.url({ protocol: /^https?$/ }),
      z.string().trim().regex(/^\/venues\/[a-z0-9-]+\.(png|jpe?g|webp)$/i),
      z.literal("").transform(() => null),
      z.null(),
    ])
    .optional(),
  isActive: z.boolean(),
});
const facilityInput = z.object({
  sport: z.enum(Sport),
  courtName: text(60),
  surface: text(60),
  hourlyPriceInPaise: z.int().min(100).max(10_000_000),
});
const bulkInput = z
  .object({
    fromDate: z.iso.date(),
    toDate: z.iso.date(),
    openHour: z.int().min(0).max(23),
    closeHour: z.int().min(1).max(24),
  })
  .refine((v) => v.closeHour > v.openHour, { message: "closing hour must be after opening hour" })
  .refine((v) => v.toDate >= v.fromDate, { message: "end date must not be before start date" })
  .refine((v) => Date.parse(v.toDate) - Date.parse(v.fromDate) <= 30 * 86_400_000, {
    message: "choose at most 31 days",
  });

export const adminRouter = Router();
adminRouter.use(requireAdmin);

adminRouter.get("/venues", async (_req, res) => {
  const venues = await prisma.venue.findMany({
    include: { facilities: { orderBy: [{ sport: "asc" }, { courtName: "asc" }] } },
    orderBy: { name: "asc" },
  });
  res.json({ venues });
});

adminRouter.post("/venues", async (req, res) => {
  res.status(201).json({ venue: await prisma.venue.create({ data: parse(venueInput, req.body) }) });
});

adminRouter.put("/venues/:id", async (req, res) => {
  const data = parse(venueInput, req.body);
  res.json({ venue: await prisma.venue.update({ where: { id: req.params.id }, data }) });
});

adminRouter.post("/venues/:id/facilities", async (req, res) => {
  const data = parse(facilityInput, req.body);
  const venue = await prisma.venue.findUnique({ where: { id: req.params.id } });
  if (!venue) throw new HttpError(404, "Venue not found");
  res.status(201).json({ facility: await prisma.facility.create({ data: { ...data, venueId: venue.id } }) });
});

adminRouter.put("/facilities/:id", async (req, res) => {
  const data = parse(facilityInput, req.body);
  // Bookings read the sport from their court, so changing it would rewrite history
  const facility = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Facility" WHERE "id" = ${req.params.id} FOR UPDATE`;
    const booked = await tx.booking.count({ where: { slot: { facilityId: req.params.id } } });
    if (booked) {
      const current = await tx.facility.findUniqueOrThrow({ where: { id: req.params.id } });
      if (current.sport !== data.sport) {
        throw new HttpError(409, "This court has bookings, so its sport cannot change. Add a new court instead.");
      }
    }
    return tx.facility.update({ where: { id: req.params.id }, data });
  }, transactionOptions);
  res.json({ facility });
});

adminRouter.get("/facilities/:id/slots", async (req, res) => {
  const { date } = parse(z.object({ date: z.iso.date() }), req.query);
  const slots = await prisma.slot.findMany({
    where: { facilityId: req.params.id, startAt: istDayRange(date) },
    include: {
      bookings: { where: { status: "CONFIRMED" }, select: { reference: true, contactName: true, contactPhone: true } },
    },
    orderBy: { startAt: "asc" },
  });
  res.json({
    slots: slots.map(({ bookings, ...slot }) => ({
      ...slot,
      status: slotStatus(slot, bookings.length > 0),
      booking: bookings[0] ?? null,
    })),
  });
});

adminRouter.post("/facilities/:id/slots/bulk", async (req, res) => {
  const { fromDate, toDate, openHour, closeHour } = parse(bulkInput, req.body);
  const facility = await prisma.facility.findUnique({ where: { id: req.params.id } });
  if (!facility) throw new HttpError(404, "Court not found");

  const data = [];
  for (let day = Date.parse(fromDate); day <= Date.parse(toDate); day += 86_400_000) {
    const date = istDate(new Date(day));
    for (let hour = openHour; hour < closeHour; hour++) {
      const startAt = istTime(date, hour);
      if (startAt <= new Date()) continue;
      data.push({ facilityId: facility.id, startAt, endAt: istTime(date, hour + 1), priceInPaise: facility.hourlyPriceInPaise });
    }
  }
  const { count } = await prisma.slot.createMany({ data, skipDuplicates: true });
  res.status(201).json({ created: count });
});

adminRouter.patch("/slots/:id", async (req, res) => {
  const changes = z
    .object({ isBlocked: z.boolean().optional(), priceInPaise: z.int().min(100).max(10_000_000).optional() })
    .refine((v) => v.isBlocked !== undefined || v.priceInPaise !== undefined, { message: "nothing to change" });
  const data = parse(changes, req.body);
  const slot = await prisma.$transaction(async (tx) => {
    await lockSlots(tx, [req.params.id]);
    if (data.isBlocked) {
      const booked = await tx.booking.count({ where: { slotId: req.params.id, status: "CONFIRMED" } });
      if (booked) throw new HttpError(409, "This slot has a booking, so it cannot be blocked");
    }
    return tx.slot.update({ where: { id: req.params.id }, data });
  }, transactionOptions);
  res.json({ slot });
});

const bookingFilters = z.object({
  status: z.enum(BookingStatus).optional(),
  q: z.string().trim().max(80).optional(),
});

adminRouter.get("/bookings", async (req, res) => {
  const { status, q } = parse(bookingFilters, req.query);
  const contains = q ? { contains: q, mode: "insensitive" as const } : undefined;
  const bookings = await prisma.booking.findMany({
    where: {
      status: status || undefined,
      OR: contains
        ? [
            { reference: contains },
            { contactName: contains },
            { contactPhone: contains },
            { user: { email: contains } },
            { slot: { facility: { venue: { name: contains } } } },
          ]
        : undefined,
    },
    include: { ...bookingInclude, user: { select: { email: true } } },
    orderBy: { slot: { startAt: "desc" } },
    take: 200,
  });
  res.json({ bookings: bookings.map(({ user, ...b }) => ({ ...toBooking(b), userEmail: user.email })) });
});

adminRouter.post("/bookings/:id/cancel", async (req, res) => {
  const booking = await cancelBooking({ id: req.params.id });
  res.json({ booking: toBooking(booking) });
});
