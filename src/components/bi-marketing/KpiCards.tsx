import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react"
import {
  type Better, type byMonth, delta, deltaTone, formatBRL, formatCompactBRL, formatInt, formatPercent,
} from "@/lib/bi-marketing/metrics"
import type { Filters, Summary, Totals } from "@/lib/bi-marketing/types"
import styles from "./dashboard.module.css"

type Kpi = {
  key: keyof Totals
  label: string
  better: Better
  format: (value: number | null) => string
  points?: boolean // variação em pontos percentuais
}

const KPIS: Kpi[] = [
  { key: "spend", label: "Investimento", better: "neutral", format: formatCompactBRL },
  { key: "leads", label: "Leads", better: "up", format: formatInt },
  { key: "cpl", label: "Custo por lead", better: "down", format: formatBRL },
  { key: "attendees", label: "Participantes em eventos", better: "up", format: formatInt },
  { key: "sales", label: "Vendas", better: "up", format: formatInt },
  { key: "conversion", label: "Taxa lead → venda", better: "up", format: value => formatPercent(value) },
]

function Sparkline({ values }: { values: (number | null)[] }) {
  const known = values.filter((value): value is number => value !== null)
  if (known.length < 2) return null
  const min = Math.min(...known)
  const spread = Math.max(...known) - min || 1
  const points = values
    .map((value, index) => (value === null ? null : `${(index / (values.length - 1)) * 100},${22 - ((value - min) / spread) * 20}`))
    .filter(Boolean)
    .join(" ")
  return (
    <svg className={styles.spark} viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={points} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

function Change({ kpi, current, previous }: { kpi: Kpi; current: number | null; previous: number | null }) {
  const relative = delta(current, previous)
  if (relative === null || current === null || previous === null) return null
    // "Estável" é decidido pelo que seria escrito: nada de "+0,0 p.p. · melhor".
  const change = kpi.points ? current - previous : relative
  const flat = formatPercent(Math.abs(change)) === "0,0%"
  const tone = flat ? "neutral" : deltaTone(relative, kpi.better)
  const Icon = flat ? Minus : relative > 0 ? ArrowUpRight : ArrowDownRight
  const sign = relative > 0 ? "+" : "−"
  const magnitude = formatPercent(Math.abs(change))
  const amount = flat ? "estável" : `${sign}${kpi.points ? magnitude.replace("%", " p.p.") : magnitude}`
  const verdict = tone === "good" ? "melhor" : tone === "bad" ? "pior" : null
  return (
    <p className={styles.change} data-tone={tone}>
      <Icon size={14} aria-hidden="true" />
      <b>{amount}</b>
      {verdict ? <span>· {verdict}</span> : null}
      <small>antes {kpi.format(previous)}</small>
    </p>
  )
}

export function KpiCards({ summary, months, channel }: { summary: Summary; months: ReturnType<typeof byMonth>; channel: Filters["channel"] }) {
  const noEvents = channel !== "todos" && channel !== "eventos"
  return (
    <ul className={styles.kpis} aria-label="Indicadores do período">
      {KPIS.map(kpi => {
        const hidden = noEvents && kpi.key === "attendees"
        const current = hidden ? null : summary.current[kpi.key]
        const previous = hidden ? null : (summary.previous?.[kpi.key] ?? null)
        return (
          <li key={kpi.key} className={styles.kpi}>
            <p className={styles.kpiLabel}>{kpi.label}</p>
            <p className={styles.kpiValue}>{kpi.format(current)}</p>
            {hidden ? <p className={styles.change}><small>Só se aplica a Eventos</small></p> : <Change kpi={{ ...kpi, points: kpi.key === "conversion" }} current={current} previous={previous} />}
            {hidden ? null : <Sparkline values={months.map(item => item.current[kpi.key])} />}
          </li>
        )
      })}
    </ul>
  )
}
