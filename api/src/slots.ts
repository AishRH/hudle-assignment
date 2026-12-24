import type { Prisma } from "./generated/prisma/client.js";

export type SlotStatus = "AVAILABLE" | "BOOKED" | "BLOCKED" | "PAST";

/** Availability is always computed, never stored. */
export function slotStatus(slot: { startAt: Date; isBlocked: boolean }, isBooked: boolean): SlotStatus {
  if (isBooked) return "BOOKED";
  if (slot.startAt <= new Date()) return "PAST";
  return slot.isBlocked ? "BLOCKED" : "AVAILABLE";
}

/** Everything that changes whether a slot can be booked must take this lock first. */
export async function lockSlot(tx: Prisma.TransactionClient, slotId: string) {
  await tx.$queryRaw`SELECT "id" FROM "Slot" WHERE "id" = ${slotId} FOR UPDATE`;
}

export const transactionOptions = { maxWait: 10_000, timeout: 10_000 };
