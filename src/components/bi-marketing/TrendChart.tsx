"use client"

import { type KeyboardEvent, type PointerEvent, type RefObject, useEffect, useRef, useState } from "react"
import { type byMonth, formatBRL, formatCompactBRL, formatInt, formatMonth } from "@/lib/bi-marketing/metrics"
import styles from "./dashboard.module.css"

type Month = ReturnType<typeof byMonth>[number]
type Key = "spend" | "leads"

const HEIGHT = 190
const PAD = { left: 62, right: 8, top: 10, bottom: 24 }

/** Teto "redondo" para o eixo. */
function niceMax(value: number) {
  if (value <= 0) return 4
  let step = 1
  while (step * 10 <= value / 4) step *= 10
  const factor = [1, 2, 2.5, 5, 10].find(option => option * step * 4 >= value)!
  return factor * step * 4
}

function useWidth(ref: RefObject<HTMLDivElement | null>) {
  const [width, setWidth] = useState(640) // mesmo valor no servidor; o efeito ajusta depois
  useEffect(() => {
    if (!ref.current) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setWidth(Math.round(entry.contentRect.width))
    })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [ref])
  return width
}

function Plot({ months, field, width, active, format }: {
  months: Month[]
  field: Key
  width: number
  active: number | null
  format: (value: number) => string
}) {
  const inner = width - PAD.left - PAD.right
  const plot = HEIGHT - PAD.top - PAD.bottom
  const band = inner / months.length
  const max = niceMax(Math.max(...months.flatMap(item => [item.current[field], item.previous?.[field] ?? 0])))
  const x = (index: number) => PAD.left + band * (index + 0.5)
  const y = (value: number) => PAD.top + plot - (value / max) * plot
  const every = Math.max(1, Math.ceil(44 / band))
  const bar = Math.min(22, band * 0.56)
  const hasPrevious = months.every(item => item.previous)
  const line = (pick: (item: Month) => number) => months.map((item, index) => `${x(index)},${y(pick(item))}`).join(" ")

  return (
    <svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} aria-hidden="true">
      {[0, 0.25, 0.5, 0.75, 1].map(fraction => (
        <g key={fraction}>
          <line className={styles.grid} x1={PAD.left} x2={width - PAD.right} y1={y(max * fraction)} y2={y(max * fraction)} />
          <text className={styles.tick} x={PAD.left - 8} y={y(max * fraction) + 3.5} textAnchor="end">{format(max * fraction)}</text>
        </g>
      ))}
      {active !== null ? <line className={styles.crosshair} x1={x(active)} x2={x(active)} y1={PAD.top} y2={PAD.top + plot} /> : null}
      {field === "spend"
        ? months.map((item, index) => {
            const top = y(item.current.spend)
            const height = PAD.top + plot - top
            const radius = Math.min(4, height, bar / 2)
            const left = x(index) - bar / 2
            return (
              <path
                key={item.month}
                className={styles.bar}
                data-active={active === index}
                d={`M${left},${top + height}V${top + radius}Q${left},${top} ${left + radius},${top}H${left + bar - radius}Q${left + bar},${top} ${left + bar},${top + radius}V${top + height}Z`}
              />
            )
          })
        : <polyline className={styles.line} points={line(item => item.current.leads)} />}
      {hasPrevious ? <polyline className={styles.previousLine} points={line(item => item.previous![field])} /> : null}
      {field === "leads"
        ? months.map((item, index) => (
            <circle key={item.month} className={styles.dot} cx={x(index)} cy={y(item.current.leads)} r={active === index ? 6 : months.length > 6 && width < 480 ? 0 : 4} />
          ))
        : null}
      {months.map((item, index) =>
        (months.length - 1 - index) % every === 0 ? (
          <text key={item.month} className={styles.tick} x={x(index)} y={HEIGHT - 6} textAnchor="middle">{formatMonth(item.month)}</text>
        ) : null,
      )}
    </svg>
  )
}

export function TrendChart({ months }: { months: Month[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const width = useWidth(ref)
  const [selected, setSelected] = useState<number | null>(null)
  const active = selected !== null && selected < months.length ? selected : null
  const item = active === null ? null : months[active]

  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const index = Math.floor(((event.clientX - box.left - PAD.left) / (box.width - PAD.left - PAD.right)) * months.length)
    setSelected(Math.max(0, Math.min(months.length - 1, index)))
  }
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const last = months.length - 1
    const targets: Record<string, number> = { ArrowLeft: (active ?? last + 1) - 1, ArrowRight: (active ?? -1) + 1, Home: 0, End: last }
    const next: number | undefined = targets[event.key]
    if (event.key === "Escape") setSelected(null)
    if (next === undefined) return
    event.preventDefault()
    setSelected(Math.max(0, Math.min(last, next)))
  }

  return (
    <section className={styles.panel} aria-labelledby="evolucao">
      <div className={styles.panelHeader}>
        <h2 id="evolucao">Evolução mensal</h2>
        <ul className={styles.legend}>
          <li><i data-key="spend" />Investimento</li>
          <li><i data-key="leads" />Leads</li>
          <li><i data-key="previous" />Período anterior</li>
        </ul>
      </div>
      <div
        ref={ref}
        className={styles.chart}
        tabIndex={0}
        role="group"
        aria-label="Gráficos mensais de investimento e de leads, com o período anterior. Use as setas para percorrer os meses; os valores também estão na tabela abaixo."
        onPointerMove={onPointer}
        onPointerDown={onPointer}
        // No toque o ponteiro "sai" ao levantar o dedo; o tooltip fica até o foco sair.
        onPointerCancel={() => setSelected(null)} onPointerLeave={event => { if (event.pointerType === "mouse") setSelected(null) }}
        onKeyDown={onKey}
        onBlur={() => setSelected(null)}
      >
        <h3>Investimento (R$)</h3>
        <Plot months={months} field="spend" width={width} active={active} format={value => formatCompactBRL(value).replace("R$\u00a0", "")} />
        <h3>Leads</h3>
        <Plot months={months} field="leads" width={width} active={active} format={formatInt} />
        {item && active !== null ? (
          <div
            className={styles.tooltip}
            style={active < months.length / 2 ? { right: PAD.right } : { left: PAD.left }}
          >
            <strong>{formatMonth(item.month)}</strong>
            <dl>
              <dt><i data-key="spend" />Investimento</dt>
              <dd>{formatCompactBRL(item.current.spend)}</dd>
              <dt><i data-key="leads" />Leads</dt>
              <dd>{formatInt(item.current.leads)}</dd>
              <dt>Custo por lead</dt>
              <dd>{formatBRL(item.current.cpl)}</dd>
              {item.previous && item.previousMonth ? (
                <>
                  <dt><i data-key="previous" />{formatMonth(item.previousMonth)}</dt>
                  <dd>{formatCompactBRL(item.previous.spend)} · {formatInt(item.previous.leads)} leads</dd>
                </>
              ) : null}
            </dl>
          </div>
        ) : null}
      </div>
      <p className="sr-only" aria-live="polite">
        {item ? `${formatMonth(item.month)}: investimento ${formatBRL(item.current.spend)}, ${formatInt(item.current.leads)} leads.` : ""}
      </p>
      <details className={styles.details}>
        <summary>Ver dados em tabela</summary>
        <div className={styles.scroll} tabIndex={0} role="region" aria-label="Tabela da evolução mensal">
          <table className={styles.table}>
            <thead>
              <tr><th scope="col">Mês</th><th scope="col">Investimento</th><th scope="col">Leads</th><th scope="col">Invest. anterior</th><th scope="col">Leads anterior</th></tr>
            </thead>
            <tbody>
              {months.map(row => (
                <tr key={row.month}>
                  <th scope="row">{formatMonth(row.month)}</th>
                  <td>{formatBRL(row.current.spend)}</td>
                  <td>{formatInt(row.current.leads)}</td>
                  <td>{formatBRL(row.previous?.spend ?? null)}</td>
                  <td>{formatInt(row.previous?.leads ?? null)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  )
}
