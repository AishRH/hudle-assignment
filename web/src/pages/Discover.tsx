import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { api, SPORTS, type Sport, type VenueSummary } from "../api";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { rupees } from "../format";
import { Bounce, Rally } from "../Motion";
import { SportIcon, Status, VenueImage } from "../ui";

export function Discover() {
  const [params, setParams] = useSearchParams();
  const sport = params.get("sport") as Sport | null;
  const city = params.get("city") ?? "";
  const q = params.get("q") ?? "";
  const sort = params.get("sort") ?? "";
  const [search, setSearch] = useState(q);

  useEffect(() => {
    // Keep a trailing space the user has just typed
    setSearch((typed) => (typed.trim() === q ? typed : q));
  }, [q]);

  useEffect(() => {
    if (search.trim() === q) return;
    const id = setTimeout(() => set("q", search.trim()), search ? 250 : 0);
    return () => clearTimeout(id);
  }, [search, q, params]);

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

  const hasFilters = Boolean(sport || city || q || sort);

  function set(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  function clearFilters() {
    setSearch("");
    setParams({}, { replace: true });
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
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select aria-label="Sort" className="input" value={sort} onChange={(e) => set("sort", e.target.value)}>
          <option value="">Sort by name</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
        </select>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex max-w-full gap-2 overflow-x-auto pb-1">
          {[["", "All sports"], ...Object.entries(SPORTS)].map(([value, label]) => (
            <button key={value} className="chip" aria-pressed={(sport ?? "") === value} onClick={() => set("sport", value!)}>
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 text-sm text-muted">
          {venues && <span>{venues.length} {venues.length === 1 ? "venue" : "venues"}</span>}
          {hasFilters && (
            <button type="button" className="font-medium text-emerald-800 underline underline-offset-4" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      </div>

      <Status error={error} />
      {isPending && (
        <div role="status" aria-label="Loading venues" className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="card overflow-hidden">
              <Skeleton className="aspect-video rounded-none" />
              <div className="space-y-3 p-4">
                <Skeleton className="h-5 w-1/2" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-6 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      )}
      {data?.venues.length === 0 && (
        <div className="text-center">
          <Bounce label="No venues match. Try another sport, city or name." />
          {hasFilters && (
            <button type="button" className="btn-quiet" onClick={clearFilters}>
              Reset filters
            </button>
          )}
        </div>
      )}

      <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {venues?.map((venue) => (
          <li key={venue.id} className="rise">
            <Link to={`/venues/${venue.id}${sport ? `?sport=${sport}` : ""}`} className="card group flex h-full flex-col overflow-hidden transition duration-200 hover:border-emerald-700 hover:shadow-xl motion-safe:hover:-translate-y-1">
              <div className="relative overflow-hidden">
                <VenueImage venue={venue} sport={sport ?? venue.sports[0]!} className="aspect-video transition duration-300 motion-safe:group-hover:scale-105" />
                <Badge className="absolute top-3 left-3 bg-white/95 text-ink shadow">{venue.city}</Badge>
                <Badge className="absolute top-3 right-3 bg-ink/80 text-white shadow">
                  {venue.courtCount} {venue.courtCount === 1 ? "court" : "courts"}
                </Badge>
              </div>
              <div className="grid flex-1 content-start gap-1 p-4">
                <h2 className="text-lg font-semibold">{venue.name}</h2>
                <p className="text-sm text-muted">{venue.address}, {venue.city}</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {venue.sports.map((s) => (
                    <li key={s}>
                      <Badge variant="outline" className="border-line py-1"><SportIcon sport={s} />{SPORTS[s]}</Badge>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-3">
                <p className="text-sm text-muted">
                  <strong className="text-lg tabular-nums text-ink">{rupees(venue.startingPriceInPaise)}</strong> / hour onwards
                </p>
                <span className="text-sm font-semibold text-emerald-800 transition-transform group-hover:translate-x-0.5" aria-hidden="true">View slots →</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
