// Page background, adapted from Magic UI's Grid Pattern (MIT, https://magicui.design/docs/components/grid-pattern).
// The twinkling squares use CSS in place of the motion library.
const CELL = 44;
const LEFT: [number, number][] = [[1, 3], [3, 7], [0, 11], [2, 15], [5, 1], [4, 13]];
const RIGHT: [number, number][] = [[-2, 2], [-4, 6], [-1, 9], [-3, 14], [-6, 1], [-2, 17]];

function Squares({ cells, delay }: { cells: [number, number][]; delay: number }) {
  return cells.map(([x, y], i) => (
    <rect key={`${x}-${y}`} className="twinkle" style={{ animationDelay: `${delay + i * 1.3}s` }} x={x * CELL} y={y * CELL} width={CELL - 1} height={CELL - 1} />
  ));
}

export function Backdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
      <div className="backdrop-glow absolute inset-0" />
      <svg className="size-full fill-emerald-600/10 stroke-ink/[0.07]">
        <defs>
          <pattern id="grid" width={CELL} height={CELL} patternUnits="userSpaceOnUse">
            <path d={`M.5 ${CELL}V.5H${CELL}`} fill="none" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" stroke="none" />
        <g stroke="none">
          <Squares cells={LEFT} delay={0} />
          <svg x="100%" className="overflow-visible">
            <Squares cells={RIGHT} delay={0.6} />
          </svg>
        </g>
      </svg>
    </div>
  );
}
