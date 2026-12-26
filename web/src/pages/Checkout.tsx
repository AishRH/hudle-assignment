import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { api, SPORTS, type Booking, type Slot, type VenueDetail } from "../api";
import { useUser } from "../auth";
import { day, NAME_PATTERN, rupees, timeRange } from "../format";
import { Celebrate } from "../Motion";
import { Status } from "../ui";

export function Checkout() {
  const [params] = useSearchParams();
  const venueId = params.get("venue");
  const date = params.get("date");
  const slotIds = params.get("slot")?.split(",").filter(Boolean) ?? [];
  const { data: user } = useUser();
  const queryClient = useQueryClient();

  const venue = useQuery({
    queryKey: ["venue", venueId],
    queryFn: () => api<{ venue: VenueDetail }>(`/venues/${venueId}`).then((r) => r.venue),
    enabled: Boolean(venueId),
  });
  const slots = useQuery({
    queryKey: ["slots", venueId, date],
    queryFn: () => api<{ slots: Slot[] }>(`/venues/${venueId}/slots?date=${date}`).then((r) => r.slots),
    enabled: Boolean(venueId && date && slotIds.length > 0),
  });
  const booking = useMutation({
    mutationFn: (body: object) => api<{ bookings: Booking[] }>("/bookings", "POST", body).then((r) => r.bookings),
    // Refresh availability whether we won the slot or someone else did
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["slots"] }),
  });

  if (booking.data) {
    const b = booking.data[0]!;
    return (
      <div className="card mx-auto max-w-lg p-6 text-center">
        <Celebrate />
        <h1 className="text-2xl font-bold text-emerald-800">Booking confirmed</h1>
        <p className="mt-4">{b.venueName}, {b.courtName}<br />{day(b.startAt)}</p>
        <ul className="mt-4 space-y-2">
          {booking.data.map((hour) => (
            <li key={hour.id} className="rounded-lg bg-paper p-3">
              <p>{timeRange(hour)}</p>
              <p className="font-mono text-lg font-bold">{hour.reference}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4">{rupees(booking.data.reduce((sum, h) => sum + h.bookedPriceInPaise, 0))}, pay at the venue</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/bookings" className="btn">My bookings</Link>
          <Link to="/" className="btn-quiet">Browse venues</Link>
        </div>
      </div>
    );
  }

  const back = venueId && date ? <Link to={`/venues/${venueId}?date=${date}`} className="underline">Back to available times</Link> : <Link to="/" className="underline">Browse venues</Link>;
  if (!venueId || !date || slotIds.length === 0) return <p>No slots selected. {back}</p>;
  const chosen = slots.data?.filter((s) => slotIds.includes(s.id)) ?? [];
  const singleCourt = new Set(chosen.map((s) => s.facilityId)).size === 1;
  const slot = singleCourt ? chosen[0] : undefined;
  const court = venue.data?.facilities.find((f) => f.id === slot?.facilityId);
  if (venue.isPending || slots.isPending) return <Status loading />;
  if (!venue.data || !slot || !court || chosen.length !== slotIds.length) return <p>We couldn't find those slots. {back}</p>;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    booking.mutate({ slotIds, ...Object.fromEntries(new FormData(event.currentTarget)) });
  }

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <h1 className="text-2xl font-bold">Review your booking</h1>
      <dl className="card grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 p-5 [&_dt]:text-muted">
        <dt>Venue</dt><dd>{venue.data.name}</dd>
        <dt>Court</dt><dd>{court.courtName}, {SPORTS[court.sport]}</dd>
        <dt>Date</dt><dd>{day(slot.startAt)}</dd>
        <dt>Time</dt><dd>{chosen.map((s) => <p key={s.id}>{timeRange(s)}</p>)}</dd>
        <dt>Total</dt><dd className="text-lg font-bold">{rupees(chosen.reduce((sum, s) => sum + s.priceInPaise, 0))}</dd>
      </dl>
      <form onSubmit={submit} className="card space-y-4 p-5">
        <label className="label">Name<input name="contactName" className="input" required maxLength={100} pattern={NAME_PATTERN} title="Letters, spaces, hyphens and apostrophes only" defaultValue={user?.name} /></label>
        <label className="label">Phone number<input name="contactPhone" type="tel" className="input" required pattern="\+?[0-9 \-]{8,15}" autoComplete="tel" /></label>
        <Status error={booking.error} />
        {chosen.length === slotIds.length && chosen.every((s) => s.status === "AVAILABLE") ? (
          <button className="btn w-full" disabled={booking.isPending}>{booking.isPending ? "Booking..." : "Confirm booking"}</button>
        ) : (
          <p className="text-red-800">One of these times has just been taken.</p>
        )}
        <p className="text-sm text-muted">You pay at the venue. {back}</p>
      </form>
    </div>
  );
}
