import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { api, type Booking } from "../../api";
import { day, rupees, timeRange } from "../../format";
import { Status } from "../../ui";

export function AdminBookings() {
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const queryClient = useQueryClient();

  useEffect(() => {
    const id = setTimeout(() => setQ(search.trim()), search ? 250 : 0);
    return () => clearTimeout(id);
  }, [search]);

  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (q) params.set("q", q);
  const query = params.toString();

  const { data, error, isPending } = useQuery({
    queryKey: ["admin", "bookings", query],
    queryFn: () => api<{ bookings: Booking[] }>(`/admin/bookings${query ? `?${query}` : ""}`).then((r) => r.bookings),
    placeholderData: keepPreviousData,
  });

  const cancel = useMutation({
    mutationFn: (id: string) => api(`/admin/bookings/${id}/cancel`, "POST"),
    onSuccess: () => toast.success("Booking cancelled. The slot is free again."),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "bookings"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "slots"] });
      queryClient.invalidateQueries({ queryKey: ["bookings"] });
      queryClient.invalidateQueries({ queryKey: ["slots"] });
    },
  });

  const canCancel = (b: Booking) => b.status === "CONFIRMED" && new Date(b.startAt) > new Date();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Bookings</h1>
      <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
        <select aria-label="Filter by status" className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        <input
          type="search"
          aria-label="Search bookings"
          placeholder="Search by ref, player, email or venue"
          className="input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <Status error={error ?? cancel.error} loading={isPending} />
      {data?.length === 200 && <p className="text-sm text-muted">Showing the 200 bookings with the latest play times.</p>}
      {data?.length === 0 && <p className="text-muted">No matching bookings.</p>}
      <ul className="space-y-3">
        {data?.map((b) => (
          <li key={b.id} className="card grid items-center gap-3 p-4 text-sm sm:grid-cols-[1fr_1fr_auto]">
            <div>
              <p className="font-semibold">{day(b.startAt)}, {timeRange(b)}</p>
              <p>{b.venueName}, {b.courtName}</p>
            </div>
            <div>
              <p>{b.contactName}, {b.contactPhone}</p>
              <p className="truncate text-muted">{b.userEmail}</p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end sm:text-right">
              <div>
                <p>{rupees(b.bookedPriceInPaise)}, {b.reference}</p>
                <p className={b.status === "CANCELLED" ? "text-red-800" : "text-emerald-800"}>{b.status === "CANCELLED" ? "Cancelled" : "Confirmed"}</p>
              </div>
              {canCancel(b) && (
                <AlertDialog>
                  <AlertDialogTrigger className="btn-quiet min-h-9 px-3 text-xs text-red-800" disabled={cancel.isPending}>Cancel</AlertDialogTrigger>
                  <AlertDialogContent className="border-line">
                    <AlertDialogHeader>
                      <AlertDialogTitle>Cancel this booking?</AlertDialogTitle>
                      <AlertDialogDescription>
                        {b.venueName}, {b.courtName} for {b.contactName} on {day(b.startAt)}, {timeRange(b)}. The slot will reopen for booking.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Keep booking</AlertDialogCancel>
                      <AlertDialogAction variant="destructive" onClick={() => cancel.mutate(b.id)}>Yes, cancel it</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
