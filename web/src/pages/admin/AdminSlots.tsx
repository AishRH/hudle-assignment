import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api, type AdminSlot } from "../../api";
import { istDate, rupees, time } from "../../format";
import { Status } from "../../ui";
import { useAdminVenues } from "./useAdminVenues";

const HOURS = Array.from({ length: 25 }, (_, h) => h);
const hourLabel = (h: number) => `${String(h).padStart(2, "0")}:00`;
const tone = { AVAILABLE: "border-emerald-700", BOOKED: "border-ink bg-ink text-white", BLOCKED: "bg-stone-200", PAST: "opacity-60" };

export function AdminSlots() {
  const venues = useAdminVenues();
  const [courtId, setCourtId] = useState("");
  const [date, setDate] = useState(istDate());
  const queryClient = useQueryClient();

  const courts = venues.data?.flatMap((v) => v.facilities.map((c) => ({ id: c.id, label: `${v.name}: ${c.courtName}` }))) ?? [];
  const court = courtId || courts[0]?.id;

  const slots = useQuery({
    queryKey: ["admin", "slots", court, date],
    queryFn: () => api<{ slots: AdminSlot[] }>(`/admin/facilities/${court}/slots?date=${date}`).then((r) => r.slots),
    enabled: !!court && !!date,
  });
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["admin", "slots"] });
    queryClient.invalidateQueries({ queryKey: ["slots"] });
  };
  const toggle = useMutation({
    mutationFn: (slot: AdminSlot) => api(`/admin/slots/${slot.id}`, "PATCH", { isBlocked: slot.status !== "BLOCKED" }),
    onSettled: refresh,
  });
  const reprice = useMutation({
    mutationFn: ({ id, price }: { id: string; price: number }) =>
      api(`/admin/slots/${id}`, "PATCH", { priceInPaise: Math.round(price * 100) }),
    onSettled: refresh,
  });
  function askPrice(slot: AdminSlot) {
    const answer = window.prompt("New price for this slot (₹)", String(slot.priceInPaise / 100));
    if (answer) reprice.mutate({ id: slot.id, price: Number(answer) });
  }
  const bulk = useMutation({
    mutationFn: (body: object) => api<{ created: number }>(`/admin/facilities/${court}/slots/bulk`, "POST", body),
    onSuccess: refresh,
  });

  function createSlots(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    bulk.mutate({
      fromDate: form.get("fromDate"),
      toDate: form.get("toDate"),
      openHour: Number(form.get("openHour")),
      closeHour: Number(form.get("closeHour")),
    });
  }

  if (venues.isPending || venues.error) return <Status loading={venues.isPending} error={venues.error} />;
  if (!court) return <p>Add a court before creating slots.</p>;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Slots</h1>
      <label className="label">
        Court
        <select className="input" value={court} onChange={(e) => { setCourtId(e.target.value); bulk.reset(); }}>
          {courts.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </label>

      <form onSubmit={createSlots} className="card grid grid-cols-2 gap-3 p-4 lg:grid-cols-4">
        <h2 className="col-span-full font-semibold">Create hourly slots</h2>
        <label className="label">From<input type="date" name="fromDate" className="input" required min={istDate()} defaultValue={istDate()} /></label>
        <label className="label">To<input type="date" name="toDate" className="input" required min={istDate()} defaultValue={istDate(6)} /></label>
        <label className="label">
          Opens
          <select name="openHour" className="input" defaultValue={6}>{HOURS.slice(0, 24).map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}</select>
        </label>
        <label className="label">
          Closes
          <select name="closeHour" className="input" defaultValue={23}>{HOURS.slice(1).map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}</select>
        </label>
        <button className="btn col-span-full justify-self-start" disabled={bulk.isPending}>Create slots</button>
        <div className="col-span-full">
          <Status error={bulk.error} />
          {bulk.data && <p className="text-sm">Created {bulk.data.created} new slots. Existing ones were left as they were.</p>}
        </div>
      </form>

      <label className="label max-w-52">Schedule for<input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <Status error={slots.error ?? toggle.error ?? reprice.error} loading={slots.isFetching && !slots.data} />
      {slots.data?.length === 0 && <p className="text-muted">No slots on this day.</p>}
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {slots.data?.map((slot) => (
          <li key={slot.id} className={`flex min-h-20 items-center justify-between gap-2 rounded-lg border p-3 ${tone[slot.status]}`}>
            <div className="min-w-0 text-sm">
              <p className="font-semibold">{time(slot.startAt)}, {rupees(slot.priceInPaise)}</p>
              <p className="truncate">
                {slot.booking ? `Booked: ${slot.booking.contactName}, ${slot.booking.contactPhone}` : { AVAILABLE: "Open", BOOKED: "Booked", BLOCKED: "Blocked", PAST: "Past" }[slot.status]}
              </p>
            </div>
            {(slot.status === "AVAILABLE" || slot.status === "BLOCKED") && (
              <div className="flex gap-1">
                <button className="btn-quiet px-3 text-sm text-ink" disabled={reprice.isPending} onClick={() => askPrice(slot)}>
                  Price
                </button>
                <button className="btn-quiet px-3 text-sm text-ink" disabled={toggle.isPending} onClick={() => toggle.mutate(slot)}>
                  {slot.status === "BLOCKED" ? "Unblock" : "Block"}
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
