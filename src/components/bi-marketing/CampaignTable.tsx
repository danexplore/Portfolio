"use client"

import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react"
import { useState } from "react"
import { CHANNEL_LABELS, type byCampaign, formatBRL, formatInt, formatPercent } from "@/lib/bi-marketing/metrics"
import styles from "./dashboard.module.css"

type Row = ReturnType<typeof byCampaign>[number]
type Key = "campaign" | "channel" | "spend" | "leads" | "cpl" | "attendees" | "sales" | "costPerSale" | "conversion"

const COLUMNS: { key: Key; label: string; format: (row: Row) => string }[] = [
  { key: "campaign", label: "Campanha ou evento", format: row => row.campaign },
  { key: "channel", label: "Canal", format: row => CHANNEL_LABELS[row.channel] },
  { key: "spend", label: "Investimento", format: row => formatBRL(row.spend) },
  { key: "leads", label: "Leads", format: row => formatInt(row.leads) },
  { key: "cpl", label: "Custo por lead", format: row => formatBRL(row.cpl) },
  { key: "attendees", label: "Participantes", format: row => (row.channel === "eventos" ? formatInt(row.attendees) : "–") },
  { key: "sales", label: "Vendas", format: row => formatInt(row.sales) },
  { key: "costPerSale", label: "Custo por venda", format: row => formatBRL(row.costPerSale) },
  { key: "conversion", label: "Lead → venda", format: row => formatPercent(row.conversion) },
]

const TEXT: Key[] = ["campaign", "channel"]

export function CampaignTable({ rows }: { rows: Row[] }) {
  const [sort, setSort] = useState<{ key: Key; ascending: boolean }>({ key: "spend", ascending: false })
  const sortValue = (row: Row) => (sort.key === "channel" ? CHANNEL_LABELS[row.channel] : row[sort.key])
  const sorted = [...rows].sort((a, b) => {
    const left = sortValue(a)
    const right = sortValue(b)
    // Sem valor vai para o fim nas duas direções.
    if (left === null) return right === null ? 0 : 1
    if (right === null) return -1
    const order = typeof left === "string" ? left.localeCompare(String(right), "pt-BR") : left - Number(right)
    return sort.ascending ? order : -order
  })

  return (
    <section className={styles.panel} aria-labelledby="campanhas">
      <div className={styles.panelHeader}>
        <h2 id="campanhas">Campanhas e eventos</h2>
        <p>Toque no título de uma coluna para ordenar.</p>
      </div>
      <div className={styles.scroll} tabIndex={0} role="region" aria-label="Tabela de campanhas e eventos">
        <table className={`${styles.table} ${styles.campaigns}`}>
          <thead>
            <tr>
              {COLUMNS.map(column => {
                const current = sort.key === column.key
                const Icon = current ? (sort.ascending ? ArrowUp : ArrowDown) : ArrowUpDown
                return (
                  <th key={column.key} scope="col" aria-sort={current ? (sort.ascending ? "ascending" : "descending") : undefined}>
                    <button
                      type="button"
                      onClick={() => setSort({ key: column.key, ascending: current ? !sort.ascending : TEXT.includes(column.key) })}
                    >
                      {column.label}
                      <Icon size={12} aria-hidden="true" />
                    </button>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {sorted.map(row => (
              <tr key={row.campaign}>
                {COLUMNS.map((column, index) =>
                  index === 0
                    ? <th key={column.key} scope="row">{column.format(row)}</th>
                    : <td key={column.key}>{column.format(row)}</td>,
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
