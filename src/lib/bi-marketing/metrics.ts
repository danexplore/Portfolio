// Só imports de tipo: o teste roda este arquivo direto no Node (type stripping).
import type { Channel, Fact, Filters, Insight, Region, Summary, Totals } from "./types"

export const REGIONS: Region[] = ["Sudeste", "Sul", "Centro-Oeste", "Nordeste"]
export const CHANNELS: Channel[] = ["google", "linkedin", "meta", "eventos", "email"]
export const CHANNEL_LABELS: Record<Channel, string> = {
  google: "Google Ads",
  linkedin: "LinkedIn Ads",
  meta: "Meta Ads",
  eventos: "Eventos",
  email: "E-mail",
}

/* ---------- Formatação pt-BR (manual, para servidor e navegador escreverem igual) ---------- */

const DASH = "–"
const MONTH_NAMES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]

function fixed(value: number, digits: number) {
  const [integer, decimal] = Math.abs(value).toFixed(digits).split(".")
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ".")
  const sign = value < 0 && Number(value.toFixed(digits)) !== 0 ? "-" : ""
  return `${sign}${grouped}${decimal ? `,${decimal}` : ""}`
}

export const formatInt = (value: number | null) => (value === null ? DASH : fixed(value, 0))

export const formatBRL = (value: number | null) => (value === null ? DASH : `R$\u00a0${fixed(value, 0)}`)

export function formatCompactBRL(value: number | null) {
  if (value === null) return DASH
  if (Math.abs(value) >= 999_500) return `R$\u00a0${fixed(value / 1_000_000, 1)}\u00a0mi`
  if (Math.abs(value) >= 10_000) return `R$\u00a0${fixed(value / 1000, 0)}\u00a0mil`
  return formatBRL(value)
}

/** Recebe fração: 0.034 → "3,4%". */
export const formatPercent = (value: number | null, digits = 1) => (value === null ? DASH : `${fixed(value * 100, digits)}%`)

export function formatMonth(month: string) {
  const [year, number] = month.split("-")
  return `${MONTH_NAMES[Number(number) - 1]}/${year.slice(2)}`
}

/* ---------- Recortes e somas ---------- */

const ratio = (a: number, b: number) => (b > 0 ? a / b : null)

export function totals(rows: Fact[]): Totals {
  const sum = { spend: 0, leads: 0, qualified: 0, opportunities: 0, sales: 0, attendees: 0 }
  for (const row of rows) {
    sum.spend += row.spend
    sum.leads += row.leads
    sum.qualified += row.qualified
    sum.opportunities += row.opportunities
    sum.sales += row.sales
    sum.attendees += row.attendees
  }
  return {
    ...sum,
    cpl: ratio(sum.spend, sum.leads),
    conversion: ratio(sum.sales, sum.leads),
    costPerSale: ratio(sum.spend, sum.sales),
  }
}

/** Período atual = últimos N meses da base; anterior = os N imediatamente antes (vazio se a base não cobre). */
export function periods(facts: Fact[], months: number) {
  const all = [...new Set(facts.map(fact => fact.month))].sort()
  const current = all.slice(-months)
  const previous = all.length >= months * 2 ? all.slice(-months * 2, -months) : []
  return { current, previous }
}

function select(facts: Fact[], months: string[], region: Filters["region"], channel: Filters["channel"]) {
  const wanted = new Set(months)
  return facts.filter(
    fact => wanted.has(fact.month) && (region === "todas" || fact.region === region) && (channel === "todos" || fact.channel === channel),
  )
}

function slices(facts: Fact[], filters: Filters) {
  const range = periods(facts, filters.months)
  return {
    range,
    current: select(facts, range.current, filters.region, filters.channel),
    previous: select(facts, range.previous, filters.region, filters.channel),
  }
}

export function summarize(facts: Fact[], filters: Filters): Summary {
  const { range, current, previous } = slices(facts, filters)
  return {
    current: totals(current),
    previous: previous.length ? totals(previous) : null,
    currentMonths: range.current,
    previousMonths: range.previous,
    isEmpty: current.length === 0,
  }
}

/** Variação relativa; null quando não há base de comparação. */
export function delta(current: number | null, previous: number | null | undefined) {
  if (current === null || previous === null || previous === undefined || previous === 0) return null
  return (current - previous) / previous
}

export type Better = "up" | "down" | "neutral"

export function deltaTone(change: number | null, better: Better): "good" | "bad" | "neutral" {
  if (change === null || better === "neutral" || Math.abs(change) < 0.0005) return "neutral"
  return change > 0 === (better === "up") ? "good" : "bad"
}

export function byMonth(facts: Fact[], filters: Filters) {
  const { range, current, previous } = slices(facts, filters)
  return range.current.map((month, index) => {
    const before = range.previous[index]
    const beforeRows = previous.filter(row => row.month === before)
    return {
      month,
      previousMonth: before ?? null,
      current: totals(current.filter(row => row.month === month)),
      previous: beforeRows.length ? totals(beforeRows) : null,
    }
  })
}

/** Compara todos os canais no período e na regional; o filtro de canal só destaca, não recorta. */
export function byChannel(facts: Fact[], filters: Filters) {
  const { current, previous } = slices(facts, { ...filters, channel: "todos" })
  return CHANNELS.map(channel => {
    const before = previous.filter(row => row.channel === channel)
    return {
      channel,
      label: CHANNEL_LABELS[channel],
      ...totals(current.filter(row => row.channel === channel)),
      previous: before.length ? totals(before) : null,
    }
  })
}

export function byCampaign(facts: Fact[], filters: Filters) {
  const { current } = slices(facts, filters)
  const groups = new Map<string, Fact[]>()
  for (const row of current) {
    const group = groups.get(row.campaign)
    if (group) group.push(row)
    else groups.set(row.campaign, [row])
  }
  return [...groups].map(([campaign, rows]) => ({ campaign, channel: rows[0].channel, ...totals(rows) }))
}

const STAGES = [
  { key: "leads", label: "Leads" },
  { key: "qualified", label: "Qualificados" },
  { key: "opportunities", label: "Oportunidades" },
  { key: "sales", label: "Vendas" },
] as const

export function funnel(facts: Fact[], filters: Filters) {
  const { current, previous } = summarize(facts, filters)
  return STAGES.map((stage, index) => {
    const before = STAGES[index - 1]
    return {
      key: stage.key,
      label: stage.label,
      value: current[stage.key],
      fromPrevious: before ? ratio(current[stage.key], current[before.key]) : null,
      fromPreviousBefore: before && previous ? ratio(previous[stage.key], previous[before.key]) : null,
      share: ratio(current[stage.key], current.leads),
    }
  })
}

/* ---------- Leitura dos dados: regras explícitas sobre o recorte ---------- */

const MIN_SALES = 5
const times = (value: number) => `${fixed(value, 1)}×`
const percentAbs = (value: number) => formatPercent(Math.abs(value))

/** 1. Custo por venda entre canais (ou do canal filtrado contra a média). */
function efficiencyInsight(facts: Fact[], filters: Filters): Insight | null {
  const channels = byChannel(facts, filters).filter(item => item.sales >= MIN_SALES && item.costPerSale !== null)
  if (filters.channel === "todos") {
    if (channels.length < 2) return null
    const sorted = [...channels].sort((a, b) => a.costPerSale! - b.costPerSale!)
    // E-mail atua sobre a base que já existe: não dá para escalar com verba.
    const best = sorted.find(item => item.channel !== "email") ?? sorted[0]
    const worst = sorted[sorted.length - 1]
    if (best.channel === worst.channel) return null
    return {
      id: "eficiencia",
      tone: "oportunidade",
      title: `${best.label} fecha venda ${times(worst.costPerSale! / best.costPerSale!)} mais barato que ${worst.label}`,
      detail: `${formatCompactBRL(best.costPerSale)} contra ${formatCompactBRL(worst.costPerSale)} por venda. Teste mover 10% da verba de ${worst.label} para ${best.label} e acompanhe o custo por venda.`,
    }
  }
  const own = channels.find(item => item.channel === filters.channel)
  const all = summarize(facts, { ...filters, channel: "todos" }).current
  if (!own || all.costPerSale === null) return null
  const gap = own.costPerSale! / all.costPerSale - 1
  return {
    id: "eficiencia",
    tone: gap <= 0 ? "positivo" : "atencao",
    title: `${own.label}: custo por venda ${percentAbs(gap)} ${gap <= 0 ? "abaixo" : "acima"} da média dos canais`,
    detail: `${formatCompactBRL(own.costPerSale)} contra ${formatCompactBRL(all.costPerSale)}. ${gap <= 0 ? "Há espaço para testar mais verba, acompanhando a saturação." : "Revise segmentação e oferta antes de aumentar a verba."}`,
  }
}

/** 2. Variação do custo por lead (mostrada a partir de 5%) e quem puxou. */
function costInsight(facts: Fact[], filters: Filters): Insight | null {
  const { current, previous } = summarize(facts, filters)
  const change = delta(current.cpl, previous?.cpl)
  if (change === null) return null
  const movers = byChannel(facts, filters)
    .filter(item => filters.channel === "todos" || item.channel === filters.channel)
    .map(item => ({ label: item.label, change: delta(item.cpl, item.previous?.cpl) }))
    .filter((item): item is { label: string; change: number } => item.change !== null)
    .sort((a, b) => b.change - a.change)
  const rising = movers[0]
  // Um canal disparando importa mesmo quando a média está estável ou caindo.
  if (filters.channel === "todos" && rising && rising.change >= 0.15) {
    return {
      id: "custo",
      tone: "atencao",
      title: `Custo por lead de ${rising.label} subiu ${percentAbs(rising.change)}`,
      detail: `No total do recorte a variação foi de ${change > 0 ? "+" : "−"}${percentAbs(change)}. ${rising.label === CHANNEL_LABELS.eventos ? "Revise formato, local e divulgação antes do próximo evento." : `Renove criativos e públicos de ${rising.label} antes de investir mais.`}`,
    }
  }
  if (Math.abs(change) < 0.05) return null
  const down = change < 0
  return {
    id: "custo",
    tone: down ? "positivo" : "atencao",
    title: `Custo por lead ${down ? "caiu" : "subiu"} ${percentAbs(change)}`,
    detail: `De ${formatBRL(previous!.cpl)} para ${formatBRL(current.cpl)} contra o período anterior. ${down ? "Documente o que mudou e replique nas demais campanhas." : "Revise lances, públicos e criativos das campanhas mais caras."}`,
  }
}

/** 3. Etapa do funil que mais piorou; sem piora, a de menor conversão. */
function funnelInsight(facts: Fact[], filters: Filters): Insight | null {
  if (summarize(facts, filters).current.sales < MIN_SALES) return null
  const stages = funnel(facts, filters).slice(1)
  const names = ["lead → qualificado", "qualificado → oportunidade", "oportunidade → venda"]
  const actions = [
    "Ajuste a qualificação com o comercial e revise a segmentação das campanhas.",
    "Revise o tempo de resposta e o roteiro do primeiro contato comercial.",
    "Analise as propostas perdidas e reforce material de apoio ao fechamento.",
  ]
  const measured = stages.map((stage, index) => ({
    index,
    rate: stage.fromPrevious ?? 0,
    before: stage.fromPreviousBefore,
    change: delta(stage.fromPrevious, stage.fromPreviousBefore),
  }))
  const worse = [...measured].filter(item => item.change !== null && item.change <= -0.05).sort((a, b) => a.change! - b.change!)[0]
  if (worse) {
    return {
      id: "funil",
      tone: "atencao",
      title: `Conversão ${names[worse.index]} caiu para ${formatPercent(worse.rate)}`,
      detail: `Era ${formatPercent(worse.before)} no período anterior. ${actions[worse.index]}`,
    }
  }
  const narrow = [...measured].sort((a, b) => a.rate - b.rate)[0]
  return {
    id: "funil",
    tone: "oportunidade",
    title: `Maior perda do funil: ${names[narrow.index]} (${formatPercent(narrow.rate)})`,
    detail: actions[narrow.index],
  }
}

/** 4. Regional com conversão mais distante das outras. */
function regionInsight(facts: Fact[], filters: Filters): Insight | null {
  const regions = REGIONS.map(region => ({ region, ...summarize(facts, { ...filters, region }).current }))
  if (filters.region === "todas") {
    const ranked = regions.filter(item => item.sales >= MIN_SALES).sort((a, b) => b.conversion! - a.conversion!)
    if (ranked.length < 2) return null
    const best = ranked[0]
    const worst = ranked[ranked.length - 1]
    return {
      id: "regional",
      tone: "oportunidade",
      title: `${worst.region} converte ${formatPercent(worst.conversion)} dos leads; ${best.region}, ${formatPercent(best.conversion)}`,
      detail: `Compare a abordagem comercial das duas regionais e leve as práticas de ${best.region} para ${worst.region}.`,
    }
  }
  const own = regions.find(item => item.region === filters.region)!
  const all = summarize(facts, { ...filters, region: "todas" }).current
  const gap = delta(own.conversion, all.conversion)
  if (gap === null || own.sales < MIN_SALES) return null
  return {
    id: "regional",
    tone: gap >= 0 ? "positivo" : "atencao",
    title: `${own.region} converte ${percentAbs(gap)} ${gap >= 0 ? "acima" : "abaixo"} da média nacional`,
    detail: `Lead → venda de ${formatPercent(own.conversion)} contra ${formatPercent(all.conversion)}. ${gap >= 0 ? "Use a regional como referência de abordagem." : "Priorize a qualificação antes de ampliar a captação."}`,
  }
}

/** 5. Campanha com custo por venda muito acima do recorte. */
function campaignInsight(facts: Fact[], filters: Filters): Insight | null {
  const all = summarize(facts, filters).current
  if (all.costPerSale === null) return null
  const worst = byCampaign(facts, filters)
    // Sem venda só conta se já gastou o bastante para ter gerado MIN_SALES / 2 vendas na média.
    .filter(item => item.spend >= all.costPerSale! * 2.5)
    .map(item => ({ ...item, score: item.costPerSale ?? Number.POSITIVE_INFINITY }))
    .sort((a, b) => b.score - a.score)[0]
  if (!worst || worst.score < all.costPerSale * 1.4) return null
  return {
    id: "campanha",
    tone: "atencao",
    title: `Revisar “${worst.campaign}”: ${worst.costPerSale === null ? "nenhuma venda no período" : `${times(worst.costPerSale / all.costPerSale)} o custo médio por venda`}`,
    detail: `Consumiu ${formatCompactBRL(worst.spend)} e gerou ${formatInt(worst.sales)} ${worst.sales === 1 ? "venda" : "vendas"}. Reduza a verba ou troque público e oferta.`,
  }
}

/** Reservas, para recortes pequenos demais para as regras acima. */
function fallbackInsights(facts: Fact[], filters: Filters): Insight[] {
  const { current } = summarize(facts, filters)
  const top = byCampaign(facts, filters).sort((a, b) => b.sales - a.sales || b.leads - a.leads)[0]
  return [
    {
      id: "lider",
      tone: "positivo",
      title: `“${top.campaign}” lidera o recorte`,
      detail: `${formatInt(top.sales)} ${top.sales === 1 ? "venda" : "vendas"} e ${formatInt(top.leads)} leads com ${formatCompactBRL(top.spend)} investidos.`,
    },
    {
      id: "volume",
      tone: "oportunidade",
      title: `${formatInt(current.leads)} leads e ${formatInt(current.sales)} ${current.sales === 1 ? "venda" : "vendas"} no recorte`,
      detail: current.sales < MIN_SALES ? "Volume baixo para comparar taxas: amplie o período antes de decidir." : `Custo por lead de ${formatBRL(current.cpl)}.`,
    },
  ]
}

/** De 2 a 4 leituras quando há dados; nenhuma quando o recorte está vazio. */
export function insights(facts: Fact[], filters: Filters): Insight[] {
  if (summarize(facts, filters).isEmpty) return []
  const found = [efficiencyInsight, costInsight, funnelInsight, campaignInsight, regionInsight]
    .map(rule => rule(facts, filters))
    .filter((item): item is Insight => item !== null)
    .slice(0, 4)
  for (const extra of fallbackInsights(facts, filters)) {
    if (found.length >= 2) break
    found.push(extra)
  }
  return found
}
