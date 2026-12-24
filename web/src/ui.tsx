import type { Sport, Venue } from "./api";

export function Status({ error, loading }: { error?: Error | null; loading?: boolean }) {
  if (error) return <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{error.message}</p>;
  if (loading) return <p className="py-8 text-muted">Loading...</p>;
  return null;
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
