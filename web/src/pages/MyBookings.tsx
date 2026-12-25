import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { api, SPORTS, type Booking } from "../api";
import { day, rupees, timeRange } from "../format";
import { Bounce } from "../Motion";
import { Status } from "../ui";

export function MyBookings() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "history" ? "history" : "upcoming";
  const setTab = (value: string) => setParams(value === "history" ? { tab: value } : {}, { replace: true });
  const queryClient = useQueryClient();
  const { data, error, isPending } = useQuery({
    queryKey: ["bookings"],
    queryFn: () => api<{ bookings: Booking[] }>("/bookings").then((r) => r.bookings),
  });
  const cancel = useMutation({
    mutationFn: (id: string) => api(`/bookings/${id}/cancel`, "POST"),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["bookings"] });
      queryClient.invalidateQueries({ queryKey: ["slots"] });
    },
  });

  // A booking stays upcoming until its hour ends, but can only be cancelled before it starts
  const isUpcoming = (b: Booking) => b.status === "CONFIRMED" && new Date(b.endAt) > new Date();
  const canCancel = (b: Booking) => isUpcoming(b) && new Date(b.startAt) > new Date();
  const shown = data?.filter((b) => isUpcoming(b) === (tab === "upcoming")) ?? [];
  if (tab === "upcoming") shown.reverse(); // soonest first

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold">My bookings</h1>
      <div className="mt-4 flex gap-2">
        <button className="chip" aria-pressed={tab === "upcoming"} onClick={() => setTab("upcoming")}>Upcoming</button>
        <button className="chip" aria-pressed={tab === "history"} onClick={() => setTab("history")}>History</button>
      </div>
      <div className="mt-4"><Status error={error ?? cancel.error} loading={isPending} /></div>
      {data && shown.length === 0 && (
        <div className="text-center text-muted">
          <Bounce />
          <p>{tab === "upcoming" ? <>No upcoming bookings. <Link to="/" className="underline">Find a court</Link></> : "Nothing here yet."}</p>
        </div>
      )}
      <ul className="space-y-3">
        {shown.map((b) => (
          <li key={b.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <h2 className="font-semibold">{b.venueName}, {b.courtName}</h2>
              <p className="text-sm">{day(b.startAt)}, {timeRange(b)}</p>
              <p className="text-sm text-muted">{SPORTS[b.sport]}, {rupees(b.bookedPriceInPaise)}, ref {b.reference}</p>
            </div>
            {canCancel(b) ? (
              <button
                className="btn-quiet text-red-800"
                disabled={cancel.isPending}
                onClick={() => window.confirm(`Cancel your booking at ${b.venueName} on ${day(b.startAt)}?`) && cancel.mutate(b.id)}
              >
                Cancel booking
              </button>
            ) : (
              <span className="text-sm font-medium text-muted">{b.status === "CANCELLED" ? "Cancelled" : isUpcoming(b) ? "In progress" : "Completed"}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
