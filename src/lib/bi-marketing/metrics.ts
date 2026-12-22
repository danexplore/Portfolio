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
    // Sem ações no período anterior é zero de verdade; null só quando a base não cobre o período.
    previous: range.previous.length ? totals(previous) : null,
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
    return {
      month,
      previousMonth: before ?? null,
      current: totals(current.filter(row => row.month === month)),
      previous: before ? totals(previous.filter(row => row.month === before)) : null,
    }
  })
}

/** Compara todos os canais no período e na regional; o filtro de canal só destaca, não recorta. */
export function byChannel(facts: Fact[], filters: Filters) {
  const { range, current, previous } = slices(facts, { ...filters, channel: "todos" })
  return CHANNELS.map(channel => {
    return {
      channel,
      label: CHANNEL_LABELS[channel],
      ...totals(current.filter(row => row.channel === channel)),
      previous: range.previous.length ? totals(previous.filter(row => row.channel === channel)) : null,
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

const MIN_SALES = 5 // para citar um canal como referência
const MIN_COMPARE_SALES = 15 // de cada lado, para comparar taxas
const MIN_COMPARE_LEADS = 30
const MIN_GAP = 0.1 // diferença relativa que separa sinal de ruído
const times = (value: number) => `${fixed(value, 1)}×`
const percentAbs = (value: number) => formatPercent(Math.abs(value))

const BY_CHANNEL: Record<Channel, string> = {
  google: "pelo Google Ads",
  linkedin: "pelo LinkedIn Ads",
  meta: "pelo Meta Ads",
  eventos: "por Eventos",
  email: "por E-mail",
}
const OF_CHANNEL: Record<Channel, string> = {
  google: "do Google Ads",
  linkedin: "do LinkedIn Ads",
  meta: "do Meta Ads",
  eventos: "de Eventos",
  email: "do E-mail",
}

/** Gasto que, no custo por venda geral, já teria rendido ao menos 2 vendas: dá para julgar mesmo com poucas. */
const spentEnough = (spend: number, overallCostPerSale: number) => spend >= overallCostPerSale * 2.5

/** 1. Custo por venda entre canais (ou do canal filtrado contra o geral). */
function efficiencyInsight(facts: Fact[], filters: Filters): Insight | null {
  const channels = byChannel(facts, filters)
  const all = summarize(facts, { ...filters, channel: "todos" }).current
  const overall = all.costPerSale
  if (overall === null) return null
  const score = (item: Totals) => item.costPerSale ?? Number.POSITIVE_INFINITY

  if (filters.channel === "todos") {
    // E-mail atua sobre a base que já existe: não dá para escalar com verba.
    const best = channels
      .filter(item => item.channel !== "email" && item.sales >= MIN_SALES)
      .sort((a, b) => score(a) - score(b))[0]
    if (!best) return null
    const worst = channels
      .filter(item => item.channel !== best.channel && spentEnough(item.spend, overall))
      .sort((a, b) => score(b) - score(a))[0]
    if (!worst || score(worst) < score(best) * (1 + MIN_GAP)) return null
    const move = `Teste mover 10% da verba ${OF_CHANNEL[worst.channel]} para ${best.channel === "eventos" ? "" : "o "}${best.label} e acompanhe o custo por venda.`
    return {
      id: "eficiencia",
      tone: "oportunidade",
      title:
        worst.costPerSale === null
          ? `Nenhuma venda ${BY_CHANNEL[worst.channel]} no período`
          : `Uma venda ${BY_CHANNEL[worst.channel]} custa ${times(worst.costPerSale / best.costPerSale!)} a ${OF_CHANNEL[best.channel]}`,
      detail:
        worst.costPerSale === null
          ? `Foram ${formatCompactBRL(worst.spend)} investidos sem venda. ${move}`
          : `${formatCompactBRL(worst.costPerSale)} contra ${formatCompactBRL(best.costPerSale)} por venda. ${move}`,
    }
  }

  const own = channels.find(item => item.channel === filters.channel)!
  if (own.costPerSale === null || (own.sales < MIN_SALES && !spentEnough(own.spend, overall))) return null
  const gap = own.costPerSale / overall - 1
  const numbers = `${formatCompactBRL(own.costPerSale)} contra ${formatCompactBRL(overall)} no geral.`
  if (Math.abs(gap) < MIN_GAP) {
    return { id: "eficiencia", tone: "neutro", title: `${own.label}: custo por venda em linha com o geral`, detail: numbers }
  }
  const good = gap < 0
  const action =
    own.channel === "email"
      ? good
        ? "O E-mail fala com a base que já existe e não escala com verba: cuide de segmentação e frequência."
        : "Revise segmentação, assunto e frequência antes dos próximos envios."
      : good
        ? "Há espaço para testar mais verba, acompanhando a saturação."
        : "Revise segmentação e oferta antes de aumentar a verba."
  return {
    id: "eficiencia",
    tone: good ? "positivo" : "atencao",
    title: `${own.label}: ${percentAbs(gap)} ${good ? "abaixo" : "acima"} do custo por venda geral`,
    detail: `${numbers} ${action}`,
  }
}

const COST_ACTIONS = {
  ads: "Revise lances, públicos e criativos das campanhas de anúncios mais caras.",
  email: "Revise segmentação, assunto e frequência dos envios.",
}

/**
 * 2. Variação do custo por lead (a partir de 5%) e quem puxou.
 * Eventos fica de fora: cada período tem uma agenda diferente e a variação seria efeito de calendário.
 */
function costInsight(facts: Fact[], filters: Filters): Insight | null {
  if (filters.channel === "eventos") return null
  const continuous = facts.filter(fact => fact.channel !== "eventos")
  const { current, previous } = summarize(continuous, filters)
  const change = delta(current.cpl, previous?.cpl)
  if (change === null || current.leads < MIN_COMPARE_LEADS || previous!.leads < MIN_COMPARE_LEADS) return null
  const scope = filters.channel === "todos" ? " (sem Eventos)" : ""
  const rising = byChannel(continuous, filters)
    .filter(item => item.leads >= MIN_COMPARE_LEADS && (item.previous?.leads ?? 0) >= MIN_COMPARE_LEADS)
    .map(item => ({ channel: item.channel, label: item.label, change: delta(item.cpl, item.previous?.cpl)! }))
    .sort((a, b) => b.change - a.change)[0]
  // Um canal disparando importa mesmo quando a média está estável ou caindo.
  if (filters.channel === "todos" && rising && rising.change >= 0.15) {
    return {
      id: "custo",
      tone: "atencao",
      title: `Custo por lead de ${rising.label} subiu ${percentAbs(rising.change)}`,
      detail: `No conjunto dos canais${scope} a variação foi de ${change > 0 ? "+" : "−"}${percentAbs(change)}. ${rising.channel === "email" ? COST_ACTIONS.email : `Renove criativos e públicos de ${rising.label} antes de investir mais.`}`,
    }
  }
  if (Math.abs(change) < 0.05) return null
  const down = change < 0
  const action = down
    ? "Documente o que mudou e replique nas demais campanhas."
    : filters.channel === "email" ? COST_ACTIONS.email : COST_ACTIONS.ads
  return {
    id: "custo",
    tone: down ? "positivo" : "atencao",
    title: `Custo por lead${scope} ${down ? "caiu" : "subiu"} ${percentAbs(change)}`,
    detail: `De ${formatBRL(previous!.cpl)} para ${formatBRL(current.cpl)} contra o período anterior. ${action}`,
  }
}

const STEP_NAMES = ["lead → qualificado", "qualificado → oportunidade", "oportunidade → venda"]
const STEP_ACTIONS = [
  "Ajuste a qualificação com o comercial e revise a segmentação das campanhas.",
  "Revise o tempo de resposta e o roteiro do primeiro contato comercial.",
  "Analise as propostas perdidas e reforce material de apoio ao fechamento.",
]

/** 3a. Etapa do funil que mais piorou contra o período anterior. */
function funnelDropInsight(facts: Fact[], filters: Filters): Insight | null {
  const { current, previous } = summarize(facts, filters)
  if (current.sales < MIN_COMPARE_SALES || !previous || previous.sales < MIN_COMPARE_SALES) return null
  const worse = funnel(facts, filters)
    .slice(1)
    .map((stage, index) => ({ index, stage, change: delta(stage.fromPrevious, stage.fromPreviousBefore) }))
    .filter(item => item.change !== null && item.change <= -MIN_GAP)
    .sort((a, b) => a.change! - b.change!)[0]
  if (!worse) return null
  return {
    id: "funil",
    tone: "atencao",
    title: `Conversão ${STEP_NAMES[worse.index]} caiu para ${formatPercent(worse.stage.fromPrevious)}`,
    detail: `Era ${formatPercent(worse.stage.fromPreviousBefore)} no período anterior. ${STEP_ACTIONS[worse.index]}`,
  }
}

/** 3b. Sem piora relevante: a etapa de menor conversão. */
function funnelNarrowInsight(facts: Fact[], filters: Filters): Insight | null {
  if (summarize(facts, filters).current.sales < MIN_COMPARE_SALES) return null
  const narrow = funnel(facts, filters)
    .slice(1)
    .map((stage, index) => ({ index, rate: stage.fromPrevious ?? 0 }))
    .sort((a, b) => a.rate - b.rate)[0]
  return {
    id: "funil",
    tone: "oportunidade",
    title: `Maior perda do funil: só ${formatPercent(narrow.rate)} avançam de ${STEP_NAMES[narrow.index]}`,
    detail: STEP_ACTIONS[narrow.index],
  }
}

/** 4. Regional com conversão mais distante das outras. Todas as regionais levam artigo masculino. */
function regionInsight(facts: Fact[], filters: Filters): Insight | null {
  const regions = REGIONS.map(region => ({ region, ...summarize(facts, { ...filters, region }).current }))
  if (filters.region === "todas") {
    const ranked = regions.filter(item => item.sales >= MIN_COMPARE_SALES).sort((a, b) => b.conversion! - a.conversion!)
    if (ranked.length < 2) return null
    const best = ranked[0]
    const worst = ranked[ranked.length - 1]
    if (best.conversion! < worst.conversion! * (1 + MIN_GAP)) return null
    return {
      id: "regional",
      tone: "oportunidade",
      title: `O ${worst.region} converte ${formatPercent(worst.conversion)} dos leads; o ${best.region}, ${formatPercent(best.conversion)}`,
      detail: `Compare a abordagem comercial das duas regionais e leve as práticas do ${best.region} para o ${worst.region}.`,
    }
  }
  const own = regions.find(item => item.region === filters.region)!
  const all = summarize(facts, { ...filters, region: "todas" }).current
  const gap = delta(own.conversion, all.conversion)
  if (gap === null || Math.abs(gap) < MIN_GAP) return null
  if (own.sales < MIN_COMPARE_SALES || all.sales - own.sales < MIN_COMPARE_SALES) return null
  return {
    id: "regional",
    tone: gap > 0 ? "positivo" : "atencao",
    title: `O ${own.region} converte ${percentAbs(gap)} ${gap > 0 ? "acima" : "abaixo"} da taxa nacional`,
    detail: `Lead → venda de ${formatPercent(own.conversion)} contra ${formatPercent(all.conversion)}. ${gap > 0 ? "Use a regional como referência de abordagem." : "Priorize a qualificação antes de ampliar a captação."}`,
  }
}

/** 5. Campanha com custo por venda muito acima do recorte. */
function campaignInsight(facts: Fact[], filters: Filters): Insight | null {
  const overall = summarize(facts, filters).current.costPerSale
  if (overall === null) return null
  const worst = byCampaign(facts, filters)
    .filter(item => spentEnough(item.spend, overall))
    .map(item => ({ ...item, score: item.costPerSale ?? Number.POSITIVE_INFINITY }))
    .sort((a, b) => b.score - a.score)[0]
  if (!worst || worst.score < overall * 1.4) return null
  const action =
    worst.channel === "eventos"
      ? "Revise formato e público antes da próxima edição."
      : worst.channel === "email"
        ? "Revise segmentação e conteúdo dos envios."
        : "Reduza a verba ou troque público e oferta."
  return {
    id: "campanha",
    tone: "atencao",
    title: `Revisar “${worst.campaign}”: ${worst.costPerSale === null ? "nenhuma venda no período" : `${times(worst.costPerSale / overall)} o custo por venda geral`}`,
    detail: `Consumiu ${formatCompactBRL(worst.spend)} e gerou ${formatInt(worst.sales)} ${worst.sales === 1 ? "venda" : "vendas"}. ${action}`,
  }
}

/** Leituras descritivas, para recortes sem evidência suficiente para recomendar algo. */
function fallbackInsights(facts: Fact[], filters: Filters): Insight[] {
  const { current } = summarize(facts, filters)
  const top = byCampaign(facts, filters).sort((a, b) => b.sales - a.sales || b.leads - a.leads)[0]
  return [
    {
      id: "lider",
      tone: "neutro",
      title: `“${top.campaign}” concentra o maior resultado do recorte`,
      detail: `${formatInt(top.sales)} ${top.sales === 1 ? "venda" : "vendas"} e ${formatInt(top.leads)} leads com ${formatCompactBRL(top.spend)} investidos.`,
    },
    {
      id: "volume",
      tone: "neutro",
      title: `${formatInt(current.leads)} leads e ${formatInt(current.sales)} ${current.sales === 1 ? "venda" : "vendas"} no recorte`,
      detail: current.sales < MIN_COMPARE_SALES ? "Volume baixo para comparar taxas: amplie o período antes de decidir." : `Custo por lead de ${formatBRL(current.cpl)}.`,
    },
  ]
}

/** De 2 a 4 leituras quando há dados; nenhuma quando o recorte está vazio. */
export function insights(facts: Fact[], filters: Filters): Insight[] {
  if (summarize(facts, filters).isEmpty) return []
  const found: Insight[] = []
  // A ordem é a prioridade; a leitura genérica do funil vem depois da regional.
  for (const rule of [efficiencyInsight, costInsight, funnelDropInsight, campaignInsight, regionInsight, funnelNarrowInsight]) {
    const item = rule(facts, filters)
    if (item && found.length < 4 && !found.some(other => other.id === item.id)) found.push(item)
  }
  for (const extra of fallbackInsights(facts, filters)) {
    if (found.length >= 2) break
    found.push(extra)
  }
  return found
}
