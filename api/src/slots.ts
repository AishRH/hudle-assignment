import { Prisma } from "./generated/prisma/client.js";

export type SlotStatus = "AVAILABLE" | "BOOKED" | "BLOCKED" | "PAST";

/** Availability is always computed, never stored. */
export function slotStatus(slot: { startAt: Date; isBlocked: boolean }, isBooked: boolean): SlotStatus {
  if (isBooked) return "BOOKED";
  if (slot.startAt <= new Date()) return "PAST";
  return slot.isBlocked ? "BLOCKED" : "AVAILABLE";
}

/**
 * Everything that changes whether a slot can be booked must take this lock first.
 * Rows are locked in id order, so two overlapping requests cannot deadlock.
 */
export async function lockSlots(tx: Prisma.TransactionClient, slotIds: string[]) {
  await tx.$queryRaw`SELECT "id" FROM "Slot" WHERE "id" IN (${Prisma.join(slotIds)}) ORDER BY "id" FOR UPDATE`;
}

export const transactionOptions = { maxWait: 10_000, timeout: 10_000 };
