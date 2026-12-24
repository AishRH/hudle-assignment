export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T = unknown>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? "Could not reach the server");
  return data as T;
}

export type Sport = "BADMINTON" | "PICKLEBALL" | "FOOTBALL" | "BOX_CRICKET";
export const SPORTS: Record<Sport, string> = {
  BADMINTON: "Badminton",
  PICKLEBALL: "Pickleball",
  FOOTBALL: "Football",
  BOX_CRICKET: "Box Cricket",
};

export type User = { id: string; name: string; email: string; role: "USER" | "ADMIN" };
export type Venue = {
  id: string;
  name: string;
  city: string;
  address: string;
  description: string;
  imageUrl: string | null;
  isActive: boolean;
};
export type VenueSummary = Venue & { sports: Sport[]; courtCount: number; startingPriceInPaise: number };
export type Court = { id: string; sport: Sport; courtName: string; surface: string; hourlyPriceInPaise: number };
export type VenueDetail = Venue & { facilities: Court[] };
export type SlotStatus = "AVAILABLE" | "BOOKED" | "BLOCKED" | "PAST";
export type Slot = {
  id: string;
  facilityId: string;
  startAt: string;
  endAt: string;
  priceInPaise: number;
  status: SlotStatus;
};
export type AdminSlot = Slot & {
  booking: { reference: string; contactName: string; contactPhone: string } | null;
};
export type Booking = {
  id: string;
  reference: string;
  status: "CONFIRMED" | "CANCELLED";
  bookedPriceInPaise: number;
  contactName: string;
  contactPhone: string;
  startAt: string;
  endAt: string;
  courtName: string;
  sport: Sport;
  venueId: string;
  venueName: string;
  venueAddress: string;
  userEmail?: string;
};
