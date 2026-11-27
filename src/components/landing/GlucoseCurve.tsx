const W = 500;
const H = 262;

const x = (hours: number) => 58 + (hours / 4) * 400;
const y = (glucose: number) => 216 - ((glucose - 60) / 180) * 180;

interface Point {
  x: number;
  y: number;
}

function smooth(points: Point[]): string {
  if (!points.length) return '';
  let path = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const p0 = points[index - 1] ?? points[index];
    const p1 = points[index];
    const p2 = points[index + 1];
    const p3 = points[index + 2] ?? p2;
    const tension = 0.18;
    const c1 = { x: p1.x + (p2.x - p0.x) * tension, y: p1.y + (p2.y - p0.y) * tension };
    const c2 = { x: p2.x - (p3.x - p1.x) * tension, y: p2.y - (p3.y - p1.y) * tension };
    path += ` C${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return path;
}

const expected = [
  { x: x(0), y: y(90) },
  { x: x(1), y: y(172) },
  { x: x(2), y: y(127) },
  { x: x(3), y: y(108) },
  { x: x(4), y: y(96) },
];

const actual = [
  { x: x(0), y: y(90) },
  { x: x(1), y: y(174) },
  { x: x(2), y: y(135) },
  { x: x(3), y: y(176) },
  { x: x(3.6), y: y(205) },
  { x: x(4), y: y(158) },
];

/** Four-hour meal curve: an early dip followed by the late "pizza" rise. */
export function GlucoseCurve({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={`glucose-curve ${className}`.trim()}
      role="img"
      aria-label="Sample 4-hour glucose curve: close to target for the first two hours, then a delayed rise at hour three"
    >
      <defs>
        <linearGradient id="lateRiseFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff8a64" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#ff8a64" stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id="curveActual" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#0e7a63" />
          <stop offset="70%" stopColor="#0e7a63" />
          <stop offset="100%" stopColor="#ff8a64" />
        </linearGradient>
      </defs>

      <rect x={x(2.5)} y="30" width={x(4) - x(2.5)} height={H - 74} fill="url(#lateRiseFill)" rx="10" />
      <text x={(x(2.5) + x(4)) / 2} y="24" textAnchor="middle" className="curve-window-label">
        delayed-rise window
      </text>

      {[0, 1, 2, 3, 4].map((hour) => (
        <line
          key={hour}
          x1={x(hour)}
          y1="34"
          x2={x(hour)}
          y2="216"
          className="curve-grid"
          strokeDasharray="2 6"
        />
      ))}
      {[70, 120, 180, 240].map((value) => (
        <g key={value}>
          <line x1="58" y1={y(value)} x2="458" y2={y(value)} className="curve-grid" strokeDasharray={value === 180 ? '6 6' : '2 6'} />
          <text x="470" y={y(value) + 3.5} className="curve-ylabel">
            {value}
          </text>
        </g>
      ))}

      <path d={smooth(expected)} className="curve-expected" pathLength={1} />
      <path d={smooth(actual)} className="curve-actual" pathLength={1} />

      <circle cx={x(2)} cy={y(135)} r="4.5" className="curve-dot mid" />
      <circle cx={x(3.6)} cy={y(205)} r="5.5" className="curve-dot late" />
      <text x={x(3.6) - 8} y={y(205) - 12} textAnchor="end" className="curve-annotation">
        delayed rise
      </text>
      <text x={x(2) + 10} y={y(135) + 18} className="curve-annotation muted">
        2-hour: good
      </text>

      {[0, 1, 2, 3, 4].map((hour) => (
        <text key={hour} x={x(hour)} y="238" textAnchor="middle" className="curve-xlabel">
          {hour}h
        </text>
      ))}
    </svg>
  );
}
