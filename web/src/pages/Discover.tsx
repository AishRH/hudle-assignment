import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { api, SPORTS, type Sport, type VenueSummary } from "../api";
import { rupees } from "../format";
import { Bounce, Rally } from "../Motion";
import { SportIcon, Status, VenueImage } from "../ui";

export function Discover() {
  const [params, setParams] = useSearchParams();
  const sport = params.get("sport") as Sport | null;
  const city = params.get("city") ?? "";
  const q = params.get("q") ?? "";
  const sort = params.get("sort") ?? "";

  // Sorting happens here, so it is left out of the request
  const filters = new URLSearchParams(params);
  filters.delete("sort");

  const { data, error, isPending } = useQuery({
    queryKey: ["venues", filters.toString()],
    queryFn: () => api<{ venues: VenueSummary[]; cities: string[] }>(`/venues?${filters}`),
    placeholderData: keepPreviousData,
  });

  const direction = sort === "price-desc" ? -1 : 1;
  const venues = sort
    ? data && [...data.venues].sort((a, b) => direction * (a.startingPriceInPaise - b.startingPriceInPaise))
    : data?.venues;

  function set(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  return (
    <>
      <div className="flex flex-col gap-2 overflow-hidden md:flex-row md:items-center md:gap-6 rounded-2xl bg-emerald-900 px-6 py-7 text-white sm:px-10">
        <div className="flex-1">
          <h1 className="text-3xl font-bold sm:text-4xl">Book a court for your next game</h1>
          <p className="mt-2 text-emerald-100">Badminton, pickleball, football and box cricket, by the hour.</p>
        </div>
        <Rally className="mx-auto w-56 shrink-0 md:w-80" />
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-[12rem_1fr_13rem]">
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
        <select aria-label="Sort" className="input" value={sort} onChange={(e) => set("sort", e.target.value)}>
          <option value="">Sort by name</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
        </select>
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
        {[["", "All sports"], ...Object.entries(SPORTS)].map(([value, label]) => (
          <button key={value} className="chip" aria-pressed={(sport ?? "") === value} onClick={() => set("sport", value!)}>
            {label}
          </button>
        ))}
      </div>

      <Status error={error} loading={isPending} />
      {data?.venues.length === 0 && <Bounce label="No venues match. Try another sport, city or name." />}

      <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {venues?.map((venue) => (
          <li key={venue.id} className="rise">
            <Link to={`/venues/${venue.id}${sport ? `?sport=${sport}` : ""}`} className="card block h-full overflow-hidden transition duration-200 hover:border-emerald-700 hover:shadow-lg motion-safe:hover:-translate-y-1">
              <VenueImage venue={venue} sport={sport ?? venue.sports[0]!} className="aspect-video" />
              <div className="grid gap-1 p-4">
                <h2 className="text-lg font-semibold">{venue.name}</h2>
                <p className="text-sm text-muted">{venue.address}, {venue.city}</p>
                <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {venue.sports.map((s) => (
                    <li key={s} className="flex items-center gap-1.5"><SportIcon sport={s} />{SPORTS[s]}</li>
                  ))}
                </ul>
                <p className="mt-2 text-sm text-muted">
                  <strong className="text-lg text-ink">{rupees(venue.startingPriceInPaise)}</strong> onwards, per hour
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
