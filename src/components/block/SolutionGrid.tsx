const SIDE = 32;

type Props = { bits: string; label: string };

// 1024 biti 32x32 ızgara olarak çizer; bit 0 sol üstte, satır satır. 1 olan her bit tek bir path parçası.
export default function SolutionGrid({ bits, label }: Props) {
  let path = "";
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] === "1") path += `M${i % SIDE} ${Math.floor(i / SIDE)}h1v1h-1z`;
  }
  return (
    <svg
      viewBox={`0 0 ${SIDE} ${SIDE}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
      className="aspect-square w-full max-w-sm rounded-md border border-slate-700 bg-slate-950"
    >
      <path d={path} className="fill-cyan-400" />
    </svg>
  );
}
