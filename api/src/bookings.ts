import { randomInt } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { requireUser } from "./auth.js";
import { prisma } from "./db.js";
import type { Prisma } from "./generated/prisma/client.js";
import { HttpError, parse } from "./http.js";
import { lockSlots, slotStatus, transactionOptions } from "./slots.js";

export const bookingInclude = {
  slot: { include: { facility: { include: { venue: true } } } },
} satisfies Prisma.BookingInclude;

export function toBooking({ slot, userId, slotId, ...booking }: Prisma.BookingGetPayload<{ include: typeof bookingInclude }>) {
  const { facility } = slot;
  return {
    ...booking,
    startAt: slot.startAt,
    endAt: slot.endAt,
    courtName: facility.courtName,
    sport: facility.sport,
    venueId: facility.venue.id,
    venueName: facility.venue.name,
    venueAddress: `${facility.venue.address}, ${facility.venue.city}`,
  };
}

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newReference = () => "PS-" + Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join("");

const bookingRequest = z.object({
  slotIds: z
    .array(z.string().min(1))
    .min(1)
    .max(4, "book at most 4 hours at a time")
    .refine((ids) => new Set(ids).size === ids.length, "each hour can only be chosen once"),
  contactName: z.string().trim().min(1).max(80),
  contactPhone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 -]{8,15}$/, "enter a valid phone number")
    .refine((v) => v.replace(/\D/g, "").length >= 8, "enter a valid phone number"),
});

const MAX_REFERENCE_ATTEMPTS = 3;

export async function cancelBooking(where: Prisma.BookingWhereInput) {
  return prisma.$transaction(async (tx) => {
    const found = await tx.booking.findFirst({ where });
    if (!found) throw new HttpError(404, "Booking not found");
    await lockSlots(tx, [found.slotId]);
    // Re-read now that no one else can change it
    const current = await tx.booking.findFirstOrThrow({ where, include: bookingInclude });
    if (current.status !== "CONFIRMED") throw new HttpError(409, "This booking is already cancelled");
    if (current.slot.startAt <= new Date()) throw new HttpError(409, "Only upcoming bookings can be cancelled");
    return tx.booking.update({
      where: { id: current.id },
      data: { status: "CANCELLED", cancelledAt: new Date() },
      include: bookingInclude,
    });
  }, transactionOptions);
}

export const bookingsRouter = Router();
bookingsRouter.use(requireUser);

// All the chosen hours are booked together, or none of them are
bookingsRouter.post("/", async (req, res) => {
  const { slotIds, ...contact } = parse(bookingRequest, req.body);
  let bookings;
  for (let attempt = 1; ; attempt++) {
    try {
      bookings = await prisma.$transaction(async (tx) => {
        await lockSlots(tx, slotIds);
        const slots = await tx.slot.findMany({
          where: { id: { in: slotIds } },
          include: {
            facility: { include: { venue: true } },
            bookings: { where: { status: "CONFIRMED" } },
          },
          orderBy: { startAt: "asc" },
        });
        if (slots.length !== slotIds.length || slots.some((s) => !s.facility.venue.isActive)) {
          throw new HttpError(404, "Slot not found");
        }
        if (new Set(slots.map((s) => s.facilityId)).size > 1) {
          throw new HttpError(400, "Choose hours on one court at a time");
        }
        if (slots.some((s) => slotStatus(s, s.bookings.length > 0) !== "AVAILABLE")) {
          throw new HttpError(409, "One of those times is no longer available");
        }
        const created = [];
        for (const slot of slots) {
          created.push(
            await tx.booking.create({
              data: {
                ...contact,
                slotId: slot.id,
                reference: newReference(),
                userId: res.locals.user.id,
                bookedPriceInPaise: slot.priceInPaise,
              },
              include: bookingInclude,
            }),
          );
        }
        return created;
      }, transactionOptions);
      break;
    } catch (error) {
      const code = (error as { code?: string; meta?: unknown }).code;
      const meta = JSON.stringify((error as { meta?: unknown }).meta ?? "");
      if (code === "P2002" && meta.includes("reference") && attempt < MAX_REFERENCE_ATTEMPTS) continue;
      if (code === "P2002") throw new HttpError(409, "One of those times is no longer available");
      throw error;
    }
  }
  res.status(201).json({ bookings: bookings.map(toBooking) });
});

bookingsRouter.get("/", async (_req, res) => {
  const bookings = await prisma.booking.findMany({
    where: { userId: res.locals.user.id },
    include: bookingInclude,
    orderBy: { slot: { startAt: "desc" } },
  });
  res.json({ bookings: bookings.map(toBooking) });
});

bookingsRouter.post("/:id/cancel", async (req, res) => {
  const booking = await cancelBooking({ id: req.params.id, userId: res.locals.user.id });
  res.json({ booking: toBooking(booking) });
});
