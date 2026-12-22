import { type byChannel, formatBRL, formatCompactBRL, formatInt, formatPercent } from "@/lib/bi-marketing/metrics"
import type { Filters } from "@/lib/bi-marketing/types"
import styles from "./dashboard.module.css"

type Row = ReturnType<typeof byChannel>[number]

const COLUMNS: { key: "spend" | "leads" | "cpl" | "conversion" | "costPerSale"; label: string; format: (value: number | null) => string }[] = [
  { key: "spend", label: "Investimento", format: formatCompactBRL },
  { key: "leads", label: "Leads", format: formatInt },
  { key: "cpl", label: "Custo por lead", format: formatBRL },
  { key: "conversion", label: "Lead → venda", format: value => formatPercent(value) },
  { key: "costPerSale", label: "Custo por venda", format: formatBRL },
]

export function ChannelComparison({ rows, selected }: { rows: Row[]; selected: Filters["channel"] }) {
  return (
    <section className={styles.panel} aria-labelledby="canais">
      <div className={styles.panelHeader}>
        <h2 id="canais">Comparação por canal</h2>
        <p>
          {selected === "todos" ? "Barras proporcionais ao maior valor de cada coluna." : "Todos os canais, para referência; o filtrado aparece em destaque."}
          {" "}Em custos, barra menor é melhor.
        </p>
      </div>
      <div className={styles.scroll} tabIndex={0} role="region" aria-label="Tabela de comparação por canal">
        <table className={`${styles.table} ${styles.channels}`}>
          <thead>
            <tr>
              <th scope="col">Canal</th>
              {COLUMNS.map(column => <th key={column.key} scope="col">{column.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.channel} data-muted={selected !== "todos" && selected !== row.channel}>
                <th scope="row">
                  {row.label}
                  {selected === row.channel ? <span className="sr-only"> (filtrado)</span> : null}
                </th>
                {COLUMNS.map(column => {
                  const max = Math.max(...rows.map(item => item[column.key] ?? 0))
                  const value = row[column.key]
                  return (
                    <td key={column.key}>
                      {column.format(value)}
                      <span className={styles.meter} aria-hidden="true">
                        <span style={{ width: `${value !== null && max > 0 ? (value / max) * 100 : 0}%` }} />
                      </span>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
