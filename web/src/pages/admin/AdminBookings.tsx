import { useQuery } from "@tanstack/react-query";
import { api, type Booking } from "../../api";
import { day, rupees, timeRange } from "../../format";
import { Status } from "../../ui";

export function AdminBookings() {
  const { data, error, isPending } = useQuery({
    queryKey: ["admin", "bookings"],
    queryFn: () => api<{ bookings: Booking[] }>("/admin/bookings").then((r) => r.bookings),
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Bookings</h1>
      <Status error={error} loading={isPending} />
      {data?.length === 200 && <p className="text-sm text-muted">Showing the 200 bookings with the latest play times.</p>}
      {data?.length === 0 && <p className="text-muted">No bookings yet.</p>}
      <ul className="space-y-3">
        {data?.map((b) => (
          <li key={b.id} className="card grid gap-1 p-4 text-sm sm:grid-cols-3">
            <div>
              <p className="font-semibold">{day(b.startAt)}, {timeRange(b)}</p>
              <p>{b.venueName}, {b.courtName}</p>
            </div>
            <div>
              <p>{b.contactName}, {b.contactPhone}</p>
              <p className="truncate text-muted">{b.userEmail}</p>
            </div>
            <div className="sm:text-right">
              <p>{rupees(b.bookedPriceInPaise)}, {b.reference}</p>
              <p className={b.status === "CANCELLED" ? "text-red-800" : "text-emerald-800"}>{b.status === "CANCELLED" ? "Cancelled" : "Confirmed"}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
