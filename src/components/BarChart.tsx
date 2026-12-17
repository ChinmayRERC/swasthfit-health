// Simple accessible SVG bar chart for the Progress page (no chart library needed).
interface Props {
  title: string
  unit: string
  labels: string[]
  values: (number | undefined)[]
  goal?: number
  /** Healthy range shaded behind the bars (e.g. 7–9 h sleep). */
  band?: [number, number]
  color?: string
  /** Draw a line instead of bars (e.g. body weight). */
  line?: boolean
}

export default function BarChart({ title, unit, labels, values, goal, band, color = '#16a34a', line }: Props) {
  const W = 320, H = 140, pad = 22
  const nums = values.filter((v): v is number => v !== undefined)
  const lo = line && nums.length ? Math.min(...nums) * 0.97 : 0
  const max = Math.max(goal ?? 0, band?.[1] ?? 0, ...nums, 1) * (line ? 1.03 : 1.1)
  const y = (v: number) => H - pad - ((v - lo) / (max - lo || 1)) * (H - 2 * pad)
  const step = (W - pad) / labels.length
  const x = (i: number) => pad + i * step + step / 2
  const every = Math.ceil(labels.length / 8) // keep axis labels readable at 30 days
  const avg = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : undefined
  const fmt = (v: number) => (v >= 100 ? Math.round(v).toLocaleString('en-IN') : Math.round(v * 10) / 10)
  const points = values.map((v, i) => (v === undefined ? null : `${x(i)},${y(v)}`)).filter(Boolean).join(' ')

  return (
    <figure style={{ margin: 0, border: '1px solid rgba(127,127,127,.25)', borderRadius: 12, padding: 10 }}>
      <figcaption style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
        <b>{title}</b>
        <span style={{ opacity: 0.7 }}>{avg === undefined ? 'No data yet' : `${line ? 'latest' : 'avg'} ${fmt(line ? nums.at(-1)! : avg)} ${unit}`}</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img"
        aria-label={`${title}: ${values.map((v, i) => `${labels[i]} ${v === undefined ? 'no data' : `${fmt(v)} ${unit}`}`).join(', ')}`}>
        {band && <rect x={pad} width={W - pad} y={y(band[1])} height={y(band[0]) - y(band[1])} fill={color} opacity={0.1} />}
        <line x1={pad} x2={W} y1={H - pad} y2={H - pad} stroke="currentColor" opacity={0.3} />
        {line ? (
          <>
            <polyline points={points} fill="none" stroke={color} strokeWidth={2} />
            {values.map((v, i) => v !== undefined && <circle key={i} cx={x(i)} cy={y(v)} r={3} fill={color} />)}
          </>
        ) : (
          values.map((v, i) => v !== undefined && v > 0 && (
            <rect key={i} x={x(i) - step * 0.35} width={step * 0.7} y={y(v)} height={H - pad - y(v)} rx={2} fill={color} />
          ))
        )}
        {goal !== undefined && (
          <>
            <line x1={pad} x2={W} y1={y(goal)} y2={y(goal)} stroke="#f59e0b" strokeDasharray="4 3" />
            <text x={W - 2} y={y(goal) - 3} fontSize={9} textAnchor="end" fill="#b45309">goal {fmt(goal)}</text>
          </>
        )}
        {labels.map((l, i) => i % every === 0 && (
          <text key={i} x={x(i)} y={H - 6} fontSize={9} textAnchor="middle" fill="currentColor" opacity={0.7}>{l}</text>
        ))}
      </svg>
    </figure>
  )
}
