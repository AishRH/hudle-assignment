import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { api, SPORTS, type Booking, type Slot, type VenueDetail } from "../api";
import { useUser } from "../auth";
import { day, rupees, timeRange } from "../format";
import { Status } from "../ui";

export function Checkout() {
  const [params] = useSearchParams();
  const venueId = params.get("venue");
  const date = params.get("date");
  const slotId = params.get("slot");
  const { data: user } = useUser();
  const queryClient = useQueryClient();

  const venue = useQuery({
    queryKey: ["venue", venueId],
    queryFn: () => api<{ venue: VenueDetail }>(`/venues/${venueId}`).then((r) => r.venue),
  });
  const slots = useQuery({
    queryKey: ["slots", venueId, date],
    queryFn: () => api<{ slots: Slot[] }>(`/venues/${venueId}/slots?date=${date}`).then((r) => r.slots),
  });
  const booking = useMutation({
    mutationFn: (body: object) => api<{ booking: Booking }>("/bookings", "POST", body).then((r) => r.booking),
    // Refresh availability whether we won the slot or someone else did
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["slots"] }),
  });

  if (booking.data) {
    const b = booking.data;
    return (
      <div className="card mx-auto max-w-lg p-6 text-center">
        <h1 className="text-2xl font-bold text-emerald-800">Booking confirmed</h1>
        <p className="mt-4 text-sm text-muted">Booking reference</p>
        <p className="font-mono text-2xl font-bold">{b.reference}</p>
        <p className="mt-4">{b.venueName}, {b.courtName}<br />{day(b.startAt)}, {timeRange(b)}<br />{rupees(b.bookedPriceInPaise)}, pay at the venue</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/bookings" className="btn">My bookings</Link>
          <Link to="/" className="btn-quiet">Browse venues</Link>
        </div>
      </div>
    );
  }

  const slot = slots.data?.find((s) => s.id === slotId);
  const court = venue.data?.facilities.find((f) => f.id === slot?.facilityId);
  const back = <Link to={`/venues/${venueId}?date=${date}`} className="underline">Back to available times</Link>;
  if (venue.isPending || slots.isPending) return <Status loading />;
  if (!venue.data || !slot || !court) return <p>We couldn't find that slot. {back}</p>;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    booking.mutate({ slotId, ...Object.fromEntries(new FormData(event.currentTarget)) });
  }

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <h1 className="text-2xl font-bold">Review your booking</h1>
      <dl className="card grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 p-5 [&_dt]:text-muted">
        <dt>Venue</dt><dd>{venue.data.name}</dd>
        <dt>Court</dt><dd>{court.courtName}, {SPORTS[court.sport]}</dd>
        <dt>Date</dt><dd>{day(slot.startAt)}</dd>
        <dt>Time</dt><dd>{timeRange(slot)}</dd>
        <dt>Total</dt><dd className="text-lg font-bold">{rupees(slot.priceInPaise)}</dd>
      </dl>
      <form onSubmit={submit} className="card space-y-4 p-5">
        <label className="label">Name<input name="contactName" className="input" required maxLength={80} defaultValue={user?.name} /></label>
        <label className="label">Phone number<input name="contactPhone" type="tel" className="input" required pattern="\+?[0-9 \-]{8,15}" autoComplete="tel" /></label>
        <Status error={booking.error} />
        {slot.status === "AVAILABLE" ? (
          <button className="btn w-full" disabled={booking.isPending}>{booking.isPending ? "Booking..." : "Confirm booking"}</button>
        ) : (
          <p className="text-red-800">This time has just been taken.</p>
        )}
        <p className="text-sm text-muted">You pay at the venue. {back}</p>
      </form>
    </div>
  );
}
