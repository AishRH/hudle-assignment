import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { api, SPORTS, type Slot, type VenueDetail } from "../api";
import { day, istDate, rupees, time, timeRange } from "../format";
import { Status, VenueImage } from "../ui";

const DAYS = Array.from({ length: 14 }, (_, i) => i);

export function VenuePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [slotId, setSlotId] = useState<string>();
  const date = params.get("date") ?? istDate();

  const venueQuery = useQuery({
    queryKey: ["venue", id],
    queryFn: () => api<{ venue: VenueDetail }>(`/venues/${id}`).then((r) => r.venue),
  });
  const slotsQuery = useQuery({
    queryKey: ["slots", id, date],
    queryFn: () => api<{ slots: Slot[] }>(`/venues/${id}/slots?date=${date}`).then((r) => r.slots),
    refetchInterval: 30_000,
  });

  const venue = venueQuery.data;
  if (!venue) return <Status error={venueQuery.error} loading={venueQuery.isPending} />;

  const sports = [...new Set(venue.facilities.map((f) => f.sport))];
  if (sports.length === 0) return <p>{venue.name} has no courts listed yet.</p>;
  const sport = sports.find((s) => s === params.get("sport")) ?? sports[0]!;
  const courts = venue.facilities.filter((f) => f.sport === sport);
  const court = courts.find((c) => c.id === params.get("court")) ?? courts[0]!;
  const slots = slotsQuery.data?.filter((s) => s.facilityId === court.id && s.status !== "PAST") ?? [];
  const selected = slots.find((s) => s.id === slotId && s.status === "AVAILABLE");

  function set(changes: Record<string, string>) {
    setSlotId(undefined);
    setParams({ ...Object.fromEntries(params), ...changes }, { replace: true });
  }

  function book() {
    navigate(`/checkout?${new URLSearchParams({ venue: id!, date, slot: selected!.id })}`);
  }

  return (
    <div className="pb-28 lg:pb-0">
      <VenueImage venue={venue} sport={sport} className="h-44 rounded-xl sm:h-64" />
      <h1 className="mt-5 text-3xl font-bold">{venue.name}</h1>
      <p className="text-muted">{venue.address}, {venue.city}</p>
      <p className="mt-2 max-w-2xl">{venue.description}</p>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-5">
          <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Date">
            {DAYS.map((n) => (
              <button key={n} className="chip" aria-pressed={date === istDate(n)} onClick={() => set({ date: istDate(n) })}>
                {n === 0 ? "Today" : day(`${istDate(n)}T12:00:00+05:30`)}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-3 text-sm font-medium">
            Other date
            <input
              type="date"
              className="input w-auto"
              min={istDate()}
              value={date}
              onChange={(e) => e.target.value && set({ date: e.target.value })}
            />
          </label>
          <div className="flex gap-6 border-b border-line">
            {sports.map((s) => (
              <button
                key={s}
                aria-pressed={s === sport}
                className="-mb-px border-b-2 border-transparent py-2 font-semibold text-muted aria-pressed:border-emerald-700 aria-pressed:text-ink"
                onClick={() => set({ sport: s, court: "" })}
              >
                {SPORTS[s]}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {courts.map((c) => (
              <button key={c.id} className="chip" aria-pressed={c.id === court.id} onClick={() => set({ court: c.id })}>
                {c.courtName}
              </button>
            ))}
          </div>
          <p className="text-sm text-muted">{court.surface} surface, {rupees(court.hourlyPriceInPaise)} per hour</p>

          <Status error={slotsQuery.error} loading={slotsQuery.isPending} />
          {slotsQuery.data && slots.length === 0 && <p className="text-muted">No slots left on this day. Try another date.</p>}
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
            {slots.map((slot) => {
              const free = slot.status === "AVAILABLE";
              return (
                <li key={slot.id}>
                  <button
                    disabled={!free}
                    aria-pressed={slot.id === selected?.id}
                    onClick={() => setSlotId(slot.id)}
                    className="min-h-16 w-full rounded-lg border border-emerald-700 bg-white px-2 py-2 text-sm font-semibold text-emerald-900 aria-pressed:bg-emerald-700 aria-pressed:text-white disabled:border-line disabled:bg-stone-100 disabled:text-stone-500"
                  >
                    {time(slot.startAt)}
                    <span className="block text-xs font-normal">
                      {free ? rupees(slot.priceInPaise) : slot.status === "BOOKED" ? "Booked" : "Unavailable"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <aside className="card fixed inset-x-0 bottom-0 z-10 rounded-none p-4 lg:sticky lg:top-4 lg:rounded-xl">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 lg:block">
            <div>
              {selected ? (
                <>
                  <p className="text-xl font-bold">{rupees(selected.priceInPaise)}</p>
                  <p className="text-sm text-muted">{court.courtName}, {day(selected.startAt)}, {timeRange(selected)}</p>
                </>
              ) : (
                <p className="text-sm text-muted">Choose a time to see your total.</p>
              )}
            </div>
            <button className="btn shrink-0 lg:mt-4 lg:w-full" disabled={!selected} onClick={book}>Book slot</button>
          </div>
        </aside>
      </div>
    </div>
  );
}
