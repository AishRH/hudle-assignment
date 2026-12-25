import type { Sport, Venue } from "./api";
import { Bounce } from "./Motion";

export function Status({ error, loading }: { error?: Error | null; loading?: boolean }) {
  if (error) return <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{error.message}</p>;
  if (loading) return <Bounce label="Loading..." />;
  return null;
}

const ICONS: Record<Sport, string> = {
  BADMINTON: "M8 15l-3-11 7 4 7-4-3 11M8 15a4 4 0 1 0 8 0zM12 8v7",
  PICKLEBALL: "M12 3a7 7 0 0 1 7 7c0 3-3 6-5 6h-4c-2 0-5-3-5-6a7 7 0 0 1 7-7zM10.5 16v5h3v-5",
  FOOTBALL: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8l4 3-1.5 4.5h-5L8 11zM12 3v5M16 11l4.5-1.5M14.5 15.500l2.500 4M9.500 15.500l-2.500 4M8 11L3.500 9.500",
  BOX_CRICKET: "M14 4l6 6-9 9-6-6zM8 16l-4 4M18 17a2 2 0 1 0 .01 0",
};

export function SportIcon({ sport }: { sport: Sport }) {
  return (
    <svg viewBox="0 0 24 24" className="size-4 text-emerald-700" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[sport]} />
    </svg>
  );
}

/** Court markings drawn per sport, used when a venue has no photo of its own. */
function CourtArt({ sport }: { sport: Sport }) {
  const colour = { BADMINTON: "#0f6b4f", PICKLEBALL: "#1d4f7c", FOOTBALL: "#2f6b2a", BOX_CRICKET: "#3f6212" }[sport];
  return (
    <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" className="size-full" aria-hidden="true">
      <rect width="320" height="180" fill={colour} />
      <g fill="none" stroke="#fff" strokeOpacity="0.75" strokeWidth="2">
        <rect x="30" y="25" width="260" height="130" />
        {sport === "FOOTBALL" && <path d="M160 25v130M30 60h35v60H30M290 60h-35v60h35M160 90m-26 0a26 26 0 1 0 52 0a26 26 0 1 0-52 0" />}
        {sport === "BADMINTON" && <path d="M160 25v130M30 40h260M30 140h260M112 40v100M208 40v100M30 90h82M208 90h82" />}
        {sport === "PICKLEBALL" && <path d="M160 25v130M118 25v130M202 25v130M30 90h88M202 90h88" />}
        {sport === "BOX_CRICKET" && <path d="M135 40h50v100h-50zM125 58h70M125 122h70M160 90m-62 0a62 62 0 1 0 124 0a62 62 0 1 0-124 0" />}
      </g>
    </svg>
  );
}

export function VenueImage({ venue, sport, className }: { venue: Venue; sport: Sport; className: string }) {
  return (
    <div className={`overflow-hidden ${className}`}>
      {venue.imageUrl ? <img src={venue.imageUrl} alt="" className="size-full object-cover" /> : <CourtArt sport={sport} />}
    </div>
  );
}
