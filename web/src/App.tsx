import { useQueryClient } from "@tanstack/react-query";
import { useEffect, type ReactNode } from "react";
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from "react-router";
import { Toaster } from "sonner";
import { api } from "./api";
import { Backdrop } from "./Backdrop";
import { useUser } from "./auth";
import { AdminLayout } from "./pages/admin/AdminLayout";
import { AdminBookings } from "./pages/admin/AdminBookings";
import { AdminSlots } from "./pages/admin/AdminSlots";
import { AdminVenues } from "./pages/admin/AdminVenues";
import { Checkout } from "./pages/Checkout";
import { Discover } from "./pages/Discover";
import { Login } from "./pages/Login";
import { MyBookings } from "./pages/MyBookings";
import { VenuePage } from "./pages/VenuePage";
import { Status } from "./ui";

function RequireUser({ children, admin }: { children: ReactNode; admin?: boolean }) {
  const { data: user, isPending, error } = useUser();
  const location = useLocation();
  if (isPending || error) return <Status loading={isPending} error={error} />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  if (admin && user.role !== "ADMIN") {
    return (
      <div className="card mx-auto max-w-md space-y-3 p-6 text-center">
        <p className="font-medium">This page is for admins only.</p>
        <Link to="/" className="btn">Browse venues</Link>
      </div>
    );
  }
  return children;
}

function Header() {
  const { data: user } = useUser();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const link = ({ isActive }: { isActive: boolean }) =>
    `rounded-md px-2 py-3 text-sm font-medium sm:px-3 ${isActive ? "text-emerald-800 underline underline-offset-8" : ""}`;

  async function logOut() {
    await api("/auth/logout", "POST");
    queryClient.clear();
    navigate("/");
  }

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-white/80 backdrop-blur-md">
      <nav className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center gap-1 px-4">
        <Link to="/" className="mr-auto text-xl font-bold">
          Play<span className="text-emerald-700">Slot</span>
        </Link>
        {user && <NavLink to="/bookings" className={link}>My bookings</NavLink>}
        {user?.role === "ADMIN" && <NavLink to="/admin" className={link}>Admin</NavLink>}
        {user ? (
          <div className="flex items-center gap-1">
            <span className="hidden rounded-full border border-line bg-paper px-3 py-1 text-xs font-medium text-muted sm:inline">
              {user.name}
            </span>
            <button className="px-2 py-3 text-sm font-medium sm:px-3" onClick={logOut}>Log out</button>
          </div>
        ) : (
          <Link
            to="/login"
            className="inline-flex min-h-10 items-center rounded-full border border-emerald-700 px-5 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-700 hover:text-white"
          >
            Log in
          </Link>
        )}
      </nav>
    </header>
  );
}

export function App() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      <Backdrop />
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-10">
        <Routes>
          <Route path="/" element={<Discover />} />
          <Route path="/venues/:id" element={<VenuePage />} />
          <Route path="/login" element={<Login />} />
          <Route path="/checkout" element={<RequireUser><Checkout /></RequireUser>} />
          <Route path="/bookings" element={<RequireUser><MyBookings /></RequireUser>} />
          <Route path="/admin" element={<RequireUser admin><AdminLayout /></RequireUser>}>
            <Route index element={<Navigate to="venues" replace />} />
            <Route path="venues" element={<AdminVenues />} />
            <Route path="slots" element={<AdminSlots />} />
            <Route path="bookings" element={<AdminBookings />} />
          </Route>
          <Route path="*" element={<p>Page not found. <Link to="/" className="underline">Browse venues</Link></p>} />
        </Routes>
      </main>
      <footer className="border-t border-line bg-white/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-muted">
          <p><strong className="font-semibold text-ink">PlaySlot</strong> · Hourly court booking</p>
          <p>All slot times shown in IST (Asia/Kolkata)</p>
        </div>
      </footer>
      <Toaster position="top-center" richColors />
    </div>
  );
}
