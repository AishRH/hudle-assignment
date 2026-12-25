import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { api, SPORTS, type Court, type VenueDetail } from "../../api";
import { rupees } from "../../format";
import { Status, VenueImage } from "../../ui";
import { useAdminVenues } from "./useAdminVenues";

function useSave(onDone: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ path, method, body }: { path: string; method: string; body: object }) => api(`/admin${path}`, method, body),
    onSuccess: () => {
      // Public venue pages show the same data
      queryClient.invalidateQueries();
      onDone();
    },
  });
}

const read = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  return Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
};

function VenueForm({ venue, onDone }: { venue?: VenueDetail; onDone: () => void }) {
  const save = useSave(onDone);
  return (
    <form
      className="card grid gap-3 p-4 sm:grid-cols-2"
      onSubmit={(event) => {
        const values = read(event);
        save.mutate({
          path: venue ? `/venues/${venue.id}` : "/venues",
          method: venue ? "PUT" : "POST",
          body: { ...values, isActive: values.isActive === "on" },
        });
      }}
    >
      <label className="label">Name<input name="name" className="input" required defaultValue={venue?.name} /></label>
      <label className="label">City<input name="city" className="input" required defaultValue={venue?.city} /></label>
      <label className="label sm:col-span-2">Address<input name="address" className="input" required defaultValue={venue?.address} /></label>
      <label className="label sm:col-span-2">Description<textarea name="description" className="input py-2" required rows={2} defaultValue={venue?.description} /></label>
      <label className="label sm:col-span-2">Photo link (optional)<input name="imageUrl" type="text" placeholder="https://... or /venues/..." className="input" defaultValue={venue?.imageUrl ?? ""} /></label>
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="isActive" defaultChecked={venue?.isActive ?? true} /> Visible to players</label>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-quiet" onClick={onDone}>Close</button>
        <button className="btn" disabled={save.isPending}>Save venue</button>
      </div>
      <div className="sm:col-span-2"><Status error={save.error} /></div>
    </form>
  );
}

function CourtForm({ venueId, court, onDone }: { venueId: string; court?: Court; onDone: () => void }) {
  const save = useSave(onDone);
  return (
    <form
      className="grid gap-3 rounded-lg bg-paper p-3 sm:grid-cols-2"
      onSubmit={(event) => {
        const { price, ...values } = read(event);
        save.mutate({
          path: court ? `/facilities/${court.id}` : `/venues/${venueId}/facilities`,
          method: court ? "PUT" : "POST",
          body: { ...values, hourlyPriceInPaise: Math.round(Number(price) * 100) },
        });
      }}
    >
      <label className="label">Court name<input name="courtName" className="input" required defaultValue={court?.courtName} /></label>
      <label className="label">
        Sport
        <select name="sport" className="input" defaultValue={court?.sport}>
          {Object.entries(SPORTS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="label">Surface<input name="surface" className="input" required defaultValue={court?.surface} /></label>
      <label className="label">Price per hour (₹)<input name="price" type="number" min={1} max={100000} step="1" className="input" required defaultValue={court && court.hourlyPriceInPaise / 100} /></label>
      <p className="text-sm text-muted sm:col-span-2">A new price applies to slots you create from now on.</p>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <button type="button" className="btn-quiet" onClick={onDone}>Close</button>
        <button className="btn" disabled={save.isPending}>Save court</button>
      </div>
      <div className="sm:col-span-2"><Status error={save.error} /></div>
    </form>
  );
}

export function AdminVenues() {
  const { data, error, isPending } = useAdminVenues();
  // What is being edited: "new", a venue id, a court id, or "court:<venueId>"
  const [editing, setEditing] = useState<string>();
  const close = () => setEditing(undefined);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Venues and courts</h1>
        <button className="btn" onClick={() => setEditing("new")}>Add venue</button>
      </div>
      <Status error={error} loading={isPending} />
      {editing === "new" && <VenueForm onDone={close} />}
      {data?.map((venue) =>
        editing === venue.id ? (
          <VenueForm key={venue.id} venue={venue} onDone={close} />
        ) : (
          <section key={venue.id} className="card space-y-3 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <VenueImage
                  venue={venue}
                  sport={venue.facilities[0]?.sport ?? "BADMINTON"}
                  className="hidden h-16 w-24 shrink-0 rounded-lg border border-line sm:block"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold">{venue.name}</h2>
                    <Badge variant={venue.isActive ? "secondary" : "destructive"}>
                      {venue.isActive ? "Visible" : "Hidden"}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted">{venue.address}, {venue.city}</p>
                </div>
              </div>
              <button className="btn-quiet" onClick={() => setEditing(venue.id)}>Edit venue</button>
            </div>
            <ul className="divide-y divide-line">
              {venue.facilities.map((court) => (
                <li key={court.id} className="py-2">
                  {editing === court.id ? (
                    <CourtForm venueId={venue.id} court={court} onDone={close} />
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{court.courtName}</span>
                        <Badge variant="outline" className="border-line">{SPORTS[court.sport]}</Badge>
                        <span className="text-sm text-muted">{court.surface} · <span className="tabular-nums">{rupees(court.hourlyPriceInPaise)}</span>/hr</span>
                      </div>
                      <button className="btn-quiet text-sm" onClick={() => setEditing(court.id)}>Edit court</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {editing === `court:${venue.id}` ? (
              <CourtForm venueId={venue.id} onDone={close} />
            ) : (
              <button className="btn-quiet" onClick={() => setEditing(`court:${venue.id}`)}>Add court</button>
            )}
          </section>
        ),
      )}
    </div>
  );
}
