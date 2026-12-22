"use client"

import { ArrowLeft, Info } from "lucide-react"
import Link from "next/link"
import { useMemo, useRef, useState } from "react"
import { facts } from "@/lib/bi-marketing/data"
import {
  CHANNELS, CHANNEL_LABELS, REGIONS, byCampaign, byChannel, byMonth, formatMonth, funnel, insights, summarize,
} from "@/lib/bi-marketing/metrics"
import type { Filters } from "@/lib/bi-marketing/types"
import { CampaignTable } from "./CampaignTable"
import { ChannelComparison } from "./ChannelComparison"
import { Funnel } from "./Funnel"
import { Insights } from "./Insights"
import { KpiCards } from "./KpiCards"
import { TrendChart } from "./TrendChart"
import styles from "./dashboard.module.css"

const INITIAL: Filters = { months: 12, region: "todas", channel: "todos" }
const PERIODS: Filters["months"][] = [12, 6, 3]

const range = (months: string[]) => (months.length ? `${formatMonth(months[0])} a ${formatMonth(months[months.length - 1])}` : "")

export function Dashboard() {
  const [filters, setFilters] = useState<Filters>(INITIAL)
  const firstFilter = useRef<HTMLInputElement>(null)
  const view = useMemo(
    () => ({
      summary: summarize(facts, filters),
      months: byMonth(facts, filters),
      channels: byChannel(facts, filters),
      campaigns: byCampaign(facts, filters),
      stages: funnel(facts, filters),
      insights: insights(facts, filters),
    }),
    [filters],
  )
  const { summary } = view
  const changed = filters.months !== INITIAL.months || filters.region !== INITIAL.region || filters.channel !== INITIAL.channel
  // O botão some ao limpar; o foco vai para o primeiro filtro em vez de se perder.
  const reset = () => {
    setFilters(INITIAL)
    firstFilter.current?.focus()
  }
  const update = (patch: Partial<Filters>) => setFilters(current => ({ ...current, ...patch }))
  const scope = [
    filters.region === "todas" ? "todas as regionais" : filters.region,
    filters.channel === "todos" ? "todos os canais" : CHANNEL_LABELS[filters.channel],
  ].join(", ")

  return (
    <div className={styles.root}>
      <p className={styles.notice}>
        <span className="site-container">
          <Info size={15} aria-hidden="true" />
          <strong>Dados fictícios</strong>
          <span>Empresa B2B imaginária, criada para demonstração.</span>
        </span>
      </p>

      <div className={`site-container ${styles.page}`}>
        <header className={styles.heading}>
          <Link href="/#destaques" className={styles.back}>
            <ArrowLeft size={14} aria-hidden="true" /> voltar aos destaques
          </Link>
          <h1>Marketing e vendas: visão executiva</h1>
          <p>Onde a verba gera venda, onde o funil perde gente e o que fazer em seguida.</p>
        </header>

        <div className={styles.filters} role="group" aria-label="Filtros do painel">
          <fieldset className={styles.segmented}>
            <legend>Período</legend>
            <div>
              {PERIODS.map(months => (
                <label key={months}>
                  <input ref={months === PERIODS[0] ? firstFilter : undefined} type="radio" name="periodo" checked={filters.months === months} onChange={() => update({ months })} />
                  <span>{months} meses</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className={styles.field}>
            <span>Regional</span>
            <select value={filters.region} onChange={event => update({ region: event.target.value as Filters["region"] })}>
              <option value="todas">Todas</option>
              {REGIONS.map(region => <option key={region} value={region}>{region}</option>)}
            </select>
          </label>
          <label className={styles.field}>
            <span>Canal</span>
            <select value={filters.channel} onChange={event => update({ channel: event.target.value as Filters["channel"] })}>
              <option value="todos">Todos</option>
              {CHANNELS.map(channel => <option key={channel} value={channel}>{CHANNEL_LABELS[channel]}</option>)}
            </select>
          </label>
          {changed ? <button type="button" className={styles.reset} onClick={reset}>Limpar filtros</button> : null}
        </div>

        <p className={styles.scope} role="status">
          {range(summary.currentMonths)} · {scope}
          {summary.previous ? ` · comparado com ${range(summary.previousMonths)}` : ""}
        </p>

        {summary.isEmpty ? (
          <section className={`${styles.panel} ${styles.empty}`}>
            <h2>Sem dados neste recorte</h2>
            <p>Não há ações registradas de {range(summary.currentMonths)} neste filtro ({scope}). Amplie o período ou troque a regional e o canal.</p>
            <button type="button" className={styles.reset} onClick={reset}>Limpar filtros</button>
          </section>
        ) : (
          <>
            <KpiCards summary={summary} months={view.months} channel={filters.channel} />
            <Insights items={view.insights} />
            <div className={styles.split}>
              <TrendChart months={view.months} />
              <Funnel stages={view.stages} />
            </div>
            <ChannelComparison rows={view.channels} selected={filters.channel} />
            <CampaignTable rows={view.campaigns} />
          </>
        )}
      </div>
    </div>
  )
}
