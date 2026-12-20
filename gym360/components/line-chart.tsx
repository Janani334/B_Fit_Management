import { fmtNum } from "@/lib/fitness";

type Point = { label: string; value: number };

export function LineChart({ title, points, unit, color = "#FFC107" }: {
  title: string; points: Point[]; unit: string; color?: string;
}) {
  if (points.length < 2) return null;

  const w = 320;
  const h = 130;
  const padX = 30;
  const padY = 18;
  const values = points.map((p) => p.value);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) { min -= 1; max += 1; }

  const x = (i: number) => padX + (i * (w - padX - 10)) / (points.length - 1);
  const y = (v: number) => h - padY - ((v - min) / (max - min)) * (h - 2 * padY);
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const last = points[points.length - 1];

  return (
    <figure className="rounded-lg bg-black/40 p-3">
      <figcaption className="mb-1 flex justify-between text-xs text-neutral-400">
        <span>{title}</span>
        <span className="font-semibold text-white">{fmtNum(last.value)} {unit}</span>
      </figcaption>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label={`${title} chart`}>
        <line x1={padX} x2={w - 10} y1={y(max)} y2={y(max)} stroke="#262626" />
        <line x1={padX} x2={w - 10} y1={y(min)} y2={y(min)} stroke="#262626" />
        <text x={2} y={y(max) + 3} fontSize="9" fill="#737373">{fmtNum(max)}</text>
        <text x={2} y={y(min) + 3} fontSize="9" fill="#737373">{fmtNum(min)}</text>
        <path d={path} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <circle key={i} cx={x(i)} cy={y(p.value)} r={3.5} fill={color}>
            <title>{`${p.label}: ${fmtNum(p.value)} ${unit}`}</title>
          </circle>
        ))}
        <text x={padX} y={h - 2} fontSize="9" fill="#737373">{points[0].label}</text>
        <text x={w - 10} y={h - 2} fontSize="9" fill="#737373" textAnchor="end">{last.label}</text>
      </svg>
    </figure>
  );
}