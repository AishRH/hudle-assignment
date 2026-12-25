// Safe to run on every start: it only adds what is missing and never changes existing bookings.
import bcrypt from "bcryptjs";
import { prisma } from "./db.js";
import type { Role, Sport } from "./generated/prisma/enums.js";
import { istDate, istTime } from "./time.js";

type Court = [courtName: string, sport: Sport, surface: string, rupees: number];

const venues: { id: string; name: string; city: string; address: string; imageUrl: string; description: string; courts: Court[] }[] = [
  {
    id: "seed-smash-yard",
    name: "Smash Yard",
    city: "Gurugram",
    address: "Sector 62, Golf Course Extension Road",
    imageUrl: "/venues/smash-yard.webp",
    description: "Air-conditioned badminton hall with a box cricket turf next door.",
    courts: [
      ["Court 1", "BADMINTON", "Synthetic mat", 500],
      ["Court 2", "BADMINTON", "Synthetic mat", 500],
      ["Turf", "BOX_CRICKET", "Artificial grass", 1400],
    ],
  },
  {
    id: "seed-dink-house",
    name: "Dink House",
    city: "Gurugram",
    address: "Sector 45, near Huda City Centre",
    imageUrl: "/venues/dink-house.webp",
    description: "Covered pickleball courts with paddles available at the desk.",
    courts: [
      ["Court A", "PICKLEBALL", "Acrylic", 700],
      ["Court B", "PICKLEBALL", "Acrylic", 700],
    ],
  },
  {
    id: "seed-north-goal",
    name: "North Goal Arena",
    city: "Delhi",
    address: "Pitampura, Outer Ring Road",
    imageUrl: "/venues/north-goal.webp",
    description: "Floodlit five-a-side football turf open late.",
    courts: [
      ["Pitch 1", "FOOTBALL", "Artificial grass", 1800],
      ["Pitch 2", "FOOTBALL", "Artificial grass", 1600],
    ],
  },
  {
    id: "seed-rally-club",
    name: "Rally Club",
    city: "Noida",
    address: "Sector 104, Hajipur",
    imageUrl: "/venues/rally-club.webp",
    description: "Badminton and pickleball under one roof, with parking and changing rooms.",
    courts: [
      ["Court 1", "BADMINTON", "Wooden", 450],
      ["Court 2", "BADMINTON", "Wooden", 450],
      ["Court 3", "PICKLEBALL", "Acrylic", 600],
    ],
  },
];

async function createUser(name: string, address: string | undefined, password: string | undefined, role: Role) {
  if (!address || !password) return;
  const email = address.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, 10);
  // The configured admin credentials always win, even if someone registered that email first
  const update = role === "ADMIN" ? { role, passwordHash } : {};
  await prisma.user.upsert({ where: { email }, update, create: { name, email, passwordHash, role } });
}

async function seed() {
  await createUser("Admin", process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD, "ADMIN");
  await createUser("Demo Player", process.env.DEMO_EMAIL, process.env.DEMO_PASSWORD, "USER");

  for (const { courts, ...venue } of venues) {
    await prisma.venue.upsert({ where: { id: venue.id }, update: {}, create: venue });
    // Fill a missing photo, or move one still pointing at the older JPEG
    const olderPhoto = venue.imageUrl.replace(".webp", ".jpg");
    await prisma.venue.updateMany({
      where: { id: venue.id, OR: [{ imageUrl: null }, { imageUrl: olderPhoto }] },
      data: { imageUrl: venue.imageUrl },
    });
    for (const [index, [courtName, sport, surface, rupees]] of courts.entries()) {
      const id = `${venue.id}-${index + 1}`;
      const court = await prisma.facility.upsert({
        where: { id },
        update: {},
        create: { id, venueId: venue.id, courtName, sport, surface, hourlyPriceInPaise: rupees * 100 },
      });

      // Keep the next 14 days open from 06:00 to 23:00
      const slots = [];
      for (let day = 0; day < 14; day++) {
        const date = istDate(new Date(Date.now() + day * 86_400_000));
        for (let hour = 6; hour < 23; hour++) {
          slots.push({
            facilityId: court.id,
            startAt: istTime(date, hour),
            endAt: istTime(date, hour + 1),
            priceInPaise: court.hourlyPriceInPaise,
          });
        }
      }
      await prisma.slot.createMany({ data: slots, skipDuplicates: true });
    }
  }
}

await seed();
await prisma.$disconnect();
console.log("Seed complete");
