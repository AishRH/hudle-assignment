import { NavLink, Outlet } from "react-router";

const links = [["venues", "Venues and courts"], ["slots", "Slots"], ["bookings", "Bookings"]] as const;

export function AdminLayout() {
  return (
    <div className="grid items-start gap-6 md:grid-cols-[12rem_1fr]">
      <nav className="flex gap-2 overflow-x-auto md:flex-col" aria-label="Admin">
        {links.map(([to, label]) => (
          <NavLink key={to} to={to} className={({ isActive }) => `shrink-0 rounded-lg px-4 py-2 font-medium ${isActive ? "bg-ink text-white" : "hover:bg-white"}`}>
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="min-w-0"><Outlet /></div>
    </div>
  );
}
