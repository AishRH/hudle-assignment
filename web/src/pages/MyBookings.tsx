import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { api, SPORTS, type Booking } from "../api";
import { day, rupees, timeRange } from "../format";
import { Bounce } from "../Motion";
import { Status } from "../ui";

const datePart = (at: string, options: Intl.DateTimeFormatOptions) =>
  new Date(at).toLocaleDateString("en-IN", { ...options, timeZone: "Asia/Kolkata" });

export function MyBookings() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "history" ? "history" : "upcoming";
  const setTab = (value: string) => setParams(value === "history" ? { tab: value } : {}, { replace: true });
  const queryClient = useQueryClient();
  const { data, error, isPending } = useQuery({
    queryKey: ["bookings"],
    queryFn: () => api<{ bookings: Booking[] }>("/bookings").then((r) => r.bookings),
  });
  const cancel = useMutation({
    mutationFn: (id: string) => api(`/bookings/${id}/cancel`, "POST"),
    onSuccess: () => toast.success("Booking cancelled. The slot is free again."),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["bookings"] });
      queryClient.invalidateQueries({ queryKey: ["slots"] });
    },
  });

  // A booking stays upcoming until its hour ends, but can only be cancelled before it starts
  const isUpcoming = (b: Booking) => b.status === "CONFIRMED" && new Date(b.endAt) > new Date();
  const canCancel = (b: Booking) => isUpcoming(b) && new Date(b.startAt) > new Date();
  const shown = data?.filter((b) => isUpcoming(b) === (tab === "upcoming")) ?? [];
  if (tab === "upcoming") shown.reverse(); // soonest first

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold">My bookings</h1>
      <div className="mt-4 flex gap-2">
        <button className="chip" aria-pressed={tab === "upcoming"} onClick={() => setTab("upcoming")}>Upcoming</button>
        <button className="chip" aria-pressed={tab === "history"} onClick={() => setTab("history")}>History</button>
      </div>
      <div className="mt-4"><Status error={error ?? cancel.error} loading={isPending} /></div>
      {data && shown.length === 0 && (
        <div className="text-center text-muted">
          <Bounce />
          <p>{tab === "upcoming" ? <>No upcoming bookings. <Link to="/" className="underline">Find a court</Link></> : "Nothing here yet."}</p>
        </div>
      )}
      <ul className="space-y-3">
        {shown.map((b) => (
          <li key={b.id} className="card rise flex flex-wrap items-center gap-4 p-4">
            <div className="w-16 shrink-0 rounded-xl bg-emerald-50 py-2 text-center text-emerald-900" aria-hidden="true">
              <p className="text-2xl leading-none font-bold">{datePart(b.startAt, { day: "numeric" })}</p>
              <p className="text-xs font-semibold uppercase">{datePart(b.startAt, { month: "short" })}</p>
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">{b.venueName}, {b.courtName}</h2>
              <p className="text-sm">{day(b.startAt)}, {timeRange(b)}</p>
              <p className="text-sm text-muted">{SPORTS[b.sport]}, {rupees(b.bookedPriceInPaise)}, ref {b.reference}</p>
            </div>
            {canCancel(b) ? (
              <AlertDialog>
                <AlertDialogTrigger className="btn-quiet text-red-800" disabled={cancel.isPending}>Cancel booking</AlertDialogTrigger>
                <AlertDialogContent className="border-line">
                  <AlertDialogHeader>
                    <AlertDialogTitle>Cancel this booking?</AlertDialogTitle>
                    <AlertDialogDescription>
                      {b.venueName}, {b.courtName} on {day(b.startAt)}, {timeRange(b)}. The slot will open up for others.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep booking</AlertDialogCancel>
                    <AlertDialogAction variant="destructive" onClick={() => cancel.mutate(b.id)}>Yes, cancel it</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : (
              <Badge variant={b.status === "CANCELLED" ? "destructive" : "secondary"}>
                {b.status === "CANCELLED" ? "Cancelled" : isUpcoming(b) ? "In progress" : "Completed"}
              </Badge>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
