import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { api, SPORTS, type Slot, type VenueDetail } from "../api";
import { day, istDate, rupees, time } from "../format";
import { SportIcon, Status, VenueImage } from "../ui";

const DAYS = Array.from({ length: 14 }, (_, i) => i);
const MAX_HOURS = 4;
// Slot times are shown in India time, so they are grouped by the hour there
const PERIODS = [["Morning", 0, 12], ["Afternoon", 12, 17], ["Evening", 17, 24]] as const;
const istHour = (at: string) => new Date(Date.parse(at) + 5.5 * 3_600_000).getUTCHours();

const Step = ({ n, title }: { n: number; title: string }) => (
  <h2 className="flex items-center gap-2 font-semibold">
    <span className="grid size-6 place-items-center rounded-full bg-ink text-xs text-white">{n}</span>
    {title}
  </h2>
);

export function VenuePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [chosen, setChosen] = useState<string[]>([]);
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

  // Drop hours that someone else took while this page was open. Hooks must stay above the early returns.
  useEffect(() => {
    const latest = slotsQuery.data;
    if (!latest || chosen.length === 0) return;
    const stillFree = chosen.filter((slotId) => latest.some((s) => s.id === slotId && s.status === "AVAILABLE"));
    if (stillFree.length < chosen.length) {
      setChosen(stillFree);
      toast.warning("A selected slot is no longer available");
    }
  }, [slotsQuery.data]);

  const venue = venueQuery.data;
  if (!venue) return <Status error={venueQuery.error} loading={venueQuery.isPending} />;

  const sports = [...new Set(venue.facilities.map((f) => f.sport))];
  if (sports.length === 0) return <p>{venue.name} has no courts listed yet.</p>;
  const sport = sports.find((s) => s === params.get("sport")) ?? sports[0]!;
  const courts = venue.facilities.filter((f) => f.sport === sport);
  const court = courts.find((c) => c.id === params.get("court")) ?? courts[0]!;
  const slots = slotsQuery.data?.filter((s) => s.facilityId === court.id && s.status !== "PAST") ?? [];
  const selected = slots.filter((s) => chosen.includes(s.id) && s.status === "AVAILABLE");
  const total = selected.reduce((sum, s) => sum + s.priceInPaise, 0);
  const directions = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${venue.address}, ${venue.city}`)}`;

  function toggle(slotId: string) {
    const ids = selected.map((s) => s.id);
    if (ids.includes(slotId)) {
      setChosen(ids.filter((i) => i !== slotId));
      return;
    }
    if (ids.length >= MAX_HOURS) {
      toast.info(`You can book up to ${MAX_HOURS} hours at once`);
      return;
    }
    setChosen([...ids, slotId]);
  }

  async function share() {
    const link = { title: venue!.name, url: window.location.href };
    if (navigator.share) return void (await navigator.share(link).catch(() => {}));
    await navigator.clipboard.writeText(link.url);
    toast.success("Link copied");
  }

  function set(changes: Record<string, string>) {
    setChosen([]);
    setParams({ ...Object.fromEntries(params), ...changes }, { replace: true });
  }

  function book() {
    navigate(`/checkout?${new URLSearchParams({ venue: id!, date, slot: selected.map((s) => s.id).join(",") })}`);
  }

  return (
    <div className="pb-28 lg:pb-0">
      <div className="mb-4">
        <Link to="/" className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink">
          ← All venues
        </Link>
      </div>
      <div className="relative overflow-hidden rounded-2xl shadow-md">
        <VenueImage venue={venue} sport={sport} className="h-52 sm:h-72" />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-4 pt-16 text-white sm:p-6 sm:pt-20">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-white/95 text-ink">{venue.city}</Badge>
            <Badge className="bg-black/50 text-white">{venue.facilities.length} {venue.facilities.length === 1 ? "court" : "courts"}</Badge>
          </div>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{venue.name}</h1>
          <p className="text-white/90">{venue.address}, {venue.city}</p>
        </div>
      </div>
      <p className="mt-4 max-w-2xl text-ink/90">{venue.description}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {sports.map((s) => (
          <Badge key={s} variant="outline" className="border-line bg-white py-1">
            <SportIcon sport={s} />{SPORTS[s]}
          </Badge>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a href={directions} target="_blank" rel="noreferrer" className="btn-quiet">Get directions</a>
        <button className="btn-quiet" onClick={share}>Share</button>
      </div>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-5">
          <Step n={1} title="Choose a sport" />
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
          <Step n={2} title="Choose a court" />
          <div className="flex flex-wrap gap-2">
            {courts.map((c) => (
              <button key={c.id} className="chip" aria-pressed={c.id === court.id} onClick={() => set({ court: c.id })}>
                {c.courtName}
              </button>
            ))}
          </div>
          <p className="text-sm text-muted">{court.surface} surface, {rupees(court.hourlyPriceInPaise)} per hour</p>
          <Step n={3} title="Pick your hours" />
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

          <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded border border-emerald-700/40 bg-white" /> Available</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded bg-emerald-700" /> Selected</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded border border-line bg-stone-100" /> Booked / Unavailable</span>
          </div>

          <Status error={slotsQuery.error} loading={slotsQuery.isPending} />
          {slotsQuery.data && slots.length === 0 && <p className="text-muted">No slots left on this day. Try another date.</p>}
          {PERIODS.map(([period, from, to]) => {
            const inPeriod = slots.filter((s) => istHour(s.startAt) >= from && istHour(s.startAt) < to);
            if (inPeriod.length === 0) return null;
            return (
              <section key={period}>
                <h3 className="mb-2 text-sm font-semibold text-muted">
                  {period} <Badge variant="secondary">{inPeriod.filter((s) => s.status === "AVAILABLE").length} free</Badge>
                </h3>
                <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                  {inPeriod.map((slot) => {
                    const free = slot.status === "AVAILABLE";
                    return (
                      <li key={slot.id}>
                        <button
                          disabled={!free}
                          aria-pressed={selected.some((s) => s.id === slot.id)}
                          onClick={() => toggle(slot.id)}
                          className="min-h-16 w-full rounded-xl border border-emerald-700/40 bg-white px-2 py-2 text-sm font-semibold tabular-nums text-emerald-900 transition enabled:hover:border-emerald-700 enabled:hover:shadow-md aria-pressed:border-emerald-700 aria-pressed:bg-emerald-700 aria-pressed:text-white disabled:border-line disabled:bg-stone-100 disabled:text-stone-500"
                        >
                          {time(slot.startAt)}
                          <span className="block text-xs font-normal tabular-nums">
                            {free ? rupees(slot.priceInPaise) : slot.status === "BOOKED" ? "Booked" : "Unavailable"}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>

        <aside className="card fixed inset-x-0 bottom-0 z-10 rounded-none p-4 shadow-lg lg:sticky lg:top-20 lg:rounded-2xl lg:shadow-sm">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 lg:block">
            <div className="min-w-0">
              {selected.length > 0 ? (
                <>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-xl font-bold tabular-nums">{rupees(total)}</p>
                    <button type="button" className="text-xs font-medium text-muted underline" onClick={() => setChosen([])}>
                      Clear
                    </button>
                  </div>
                  <p className="text-sm text-muted">{court.courtName}, {day(selected[0]!.startAt)}</p>
                  <p className="truncate text-sm text-muted">{selected.map((s) => time(s.startAt)).join(", ")}</p>
                </>
              ) : (
                <p className="text-sm text-muted">Choose up to {MAX_HOURS} hours to see your total.</p>
              )}
            </div>
            <button className="btn shrink-0 lg:mt-4 lg:w-full" disabled={selected.length === 0} onClick={book}>
              {selected.length > 1 ? `Book ${selected.length} hours` : "Book slot"}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
