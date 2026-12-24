import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { createCourt, createSlot, istHour, resetDatabase, signUp } from "./helpers.js";

beforeEach(resetDatabase);

const contact = { contactName: "Asha", contactPhone: "9876543210" };
type Agent = Awaited<ReturnType<typeof signUp>>;
const book = (agent: Agent, slotIds: string[]) => agent.post("/api/bookings").send({ slotIds, ...contact });

async function threeHours() {
  const court = await createCourt();
  const slots = await Promise.all([10, 11, 12].map((h) => createSlot(court.id, istHour(1, h))));
  return slots.map((s) => s.id);
}

describe("booking several hours", () => {
  it("books each hour with its own reference", async () => {
    const ids = await threeHours();
    const res = await book(await signUp("a@example.com"), ids).expect(201);
    expect(res.body.bookings).toHaveLength(3);
    expect(new Set(res.body.bookings.map((b: { reference: string }) => b.reference)).size).toBe(3);
  });

  it("books nothing when one of the hours is taken", async () => {
    const [first, second] = await threeHours();
    await book(await signUp("a@example.com"), [second!]).expect(201);
    await book(await signUp("b@example.com"), [first!, second!]).expect(409);
    expect(await prisma.booking.count({ where: { slotId: first! } })).toBe(0);
  });

  it("gives one winner when overlapping requests arrive in opposite orders", async () => {
    const ids = await threeHours();
    const agents = await Promise.all(Array.from({ length: 6 }, (_, i) => signUp(`u${i}@example.com`)));
    const results = await Promise.all(agents.map((a, i) => book(a, i % 2 ? [...ids].reverse() : ids)));
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409, 409]);
    expect(await prisma.booking.count()).toBe(3);
  });

  it("rejects repeats, too many hours and a mix of courts", async () => {
    const [first] = await threeHours();
    const other = await createSlot((await createCourt("Court 2")).id);
    const user = await signUp("a@example.com");
    await book(user, [first!, first!]).expect(400);
    await book(user, ["a", "b", "c", "d", "e"]).expect(400);
    await book(user, [first!, other.id]).expect(400);
    expect(await prisma.booking.count()).toBe(0);
  });
});
