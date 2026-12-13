import type { CSSProperties } from 'react'

export function Slider({
  label,
  value,
  max,
  onChange,
}: {
  label: string
  value: number
  max: number
  onChange: (next: number) => void
}) {
  return (
    <input
      className="sprout-slider"
      type="range"
      min={0}
      max={max}
      aria-label={label}
      value={value}
      style={{ '--fill': (max ? (value / max) * 100 : 0) + '%' } as CSSProperties}
      onChange={(e) => onChange(e.target.valueAsNumber)}
    />
  )
}
