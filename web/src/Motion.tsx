// Hand-drawn animated scenes. The motion lives in index.css and stops for reduced-motion users.

function Ball({ r = 9 }: { r?: number }) {
  return (
    <>
      <circle r={r} fill="#d9f24b" />
      <path d={`M${-r * 0.7} ${-r * 0.7}Q0 0 ${-r * 0.7} ${r * 0.7}M${r * 0.7} ${-r * 0.7}Q0 0 ${r * 0.7} ${r * 0.7}`} fill="none" stroke="#12213f" strokeOpacity="0.45" strokeWidth="1.5" />
    </>
  );
}

function Paddle({ x, className }: { x: number; className: string }) {
  return (
    <g transform={`translate(${x} 118)`}>
      <g className={className}>
        <rect x="-4" y="14" width="8" height="26" rx="4" fill="#fff" />
        <ellipse rx="15" ry="20" fill="#f97350" stroke="#fff" strokeWidth="3" />
      </g>
    </g>
  );
}

export function Rally({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 200" className={className} aria-hidden="true">
      <path d="M62 168h236l38 26H24z" fill="#fff" fillOpacity="0.07" stroke="#fff" strokeOpacity="0.5" strokeWidth="2" />
      <path d="M180 168v26" stroke="#fff" strokeOpacity="0.5" strokeWidth="2" />
      <path d="M173 112v50M180 112v50M187 112v50M173 124h14M173 136h14M173 148h14M173 162h14" fill="none" stroke="#fff" strokeOpacity="0.45" />
      <path d="M173 112h14" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <path d="M180 162v10" stroke="#fff" strokeWidth="3" />
      <Paddle x={50} className="swing-left" />
      <Paddle x={310} className="swing-right" />
      {/* Across and up-down are separate transforms, which together make the arc */}
      <g transform="translate(70 112)">
        <g className="rally-x">
          <g className="rally-y">
            <Ball />
          </g>
        </g>
      </g>
    </svg>
  );
}

export function Bounce({ label }: { label?: string }) {
  return (
    <div className="grid justify-items-center gap-2 py-6 text-muted">
      <svg viewBox="-20 -52 40 66" className="h-16 w-10" aria-hidden="true">
        <ellipse className="shadow-pulse" cy="10" rx="11" ry="3" fill="#12213f" fillOpacity="0.18" />
        <g className="bounce">
          <Ball />
        </g>
      </svg>
      {label && <p>{label}</p>}
    </div>
  );
}

const CONFETTI = ["#047857", "#f97350", "#d9f24b", "#1d4f7c"];

export function Celebrate() {
  return (
    <svg viewBox="-80 -55 160 110" className="mx-auto h-28 w-40" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <g key={i} transform={`rotate(${i * 30})`}>
          <rect className="confetti" x="-2.5" y="-6" width="5" height="10" rx="2" fill={CONFETTI[i % CONFETTI.length]} />
        </g>
      ))}
      <circle className="pop" r="30" fill="#047857" />
      <path className="tick" d="M-13 1l9 9 18-19" pathLength="1" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
