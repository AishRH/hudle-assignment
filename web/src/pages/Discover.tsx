import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { api, SPORTS, type Sport, type VenueSummary } from "../api";
import { rupees } from "../format";
import { Status, VenueImage } from "../ui";

export function Discover() {
  const [params, setParams] = useSearchParams();
  const sport = params.get("sport") as Sport | null;
  const city = params.get("city") ?? "";
  const q = params.get("q") ?? "";

  const { data, error, isPending } = useQuery({
    queryKey: ["venues", params.toString()],
    queryFn: () => api<{ venues: VenueSummary[]; cities: string[] }>(`/venues?${params}`),
    placeholderData: keepPreviousData,
  });

  function set(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  return (
    <>
      <h1 className="text-3xl font-bold sm:text-4xl">Book a court for your next game</h1>
      <p className="mt-2 text-muted">Pick a venue, choose a free hour and confirm.</p>

      <div className="mt-6 grid gap-3 sm:grid-cols-[14rem_1fr]">
        <select aria-label="City" className="input" value={city} onChange={(e) => set("city", e.target.value)}>
          <option value="">All cities</option>
          {data?.cities.map((c) => <option key={c}>{c}</option>)}
        </select>
        <input
          type="search"
          aria-label="Search venues"
          placeholder="Search by venue or area"
          className="input"
          value={q}
          onChange={(e) => set("q", e.target.value)}
        />
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
        {[["", "All sports"], ...Object.entries(SPORTS)].map(([value, label]) => (
          <button key={value} className="chip" aria-pressed={(sport ?? "") === value} onClick={() => set("sport", value!)}>
            {label}
          </button>
        ))}
      </div>

      <Status error={error} loading={isPending} />
      {data?.venues.length === 0 && <p className="py-8 text-muted">No venues match. Try another sport, city or name.</p>}

      <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {data?.venues.map((venue) => (
          <li key={venue.id}>
            <Link to={`/venues/${venue.id}${sport ? `?sport=${sport}` : ""}`} className="card block h-full overflow-hidden hover:border-emerald-700">
              <VenueImage venue={venue} sport={sport ?? venue.sports[0]!} className="aspect-video" />
              <div className="grid gap-1 p-4">
                <h2 className="text-lg font-semibold">{venue.name}</h2>
                <p className="text-sm text-muted">{venue.address}, {venue.city}</p>
                <p className="text-sm">{venue.sports.map((s) => SPORTS[s]).join(", ")}</p>
                <p className="mt-2 text-sm text-muted">
                  From <strong className="text-lg text-ink">{rupees(venue.startingPriceInPaise)}</strong> per hour
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
